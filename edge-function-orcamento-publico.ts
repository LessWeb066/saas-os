// Edge Function: orcamento-publico
// Link público do orçamento (#/o/<token>) funcionando em qualquer aparelho,
// sem login do cliente final. A segurança é o token (64 hex, só o SHA-256
// fica no banco) + rate limit aqui + funções do banco executáveis só por
// service_role. Por isso o deploy é com "Verify JWT" DESLIGADO: quem abre
// o link não tem conta nem JWT.
//
// Deploy: painel Supabase > Edge Functions > Create function >
// nome "orcamento-publico" > colar este arquivo > Deploy >
// nas configurações da função, desligar "Verify JWT".
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são injetadas automaticamente
// pelo Supabase em toda Edge Function — nunca hardcode a chave secreta.

const ORIGENS_PERMITIDAS = new Set([
  "https://lessweb066.github.io",
  "http://localhost",
  "http://127.0.0.1",
]);

function origemPermitida(origin: string | null): boolean {
  if (!origin) return true; // sem Origin (não é navegador): rate limit segura
  try {
    const u = new URL(origin);
    if (ORIGENS_PERMITIDAS.has(u.origin)) return true;
    // localhost/127.0.0.1 em qualquer porta, só pra teste local
    return (u.hostname === "localhost" || u.hostname === "127.0.0.1") &&
      (u.protocol === "http:" || u.protocol === "https:");
  } catch {
    return false;
  }
}

function cabecalhos(origin: string | null): HeadersInit {
  const h: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Vary": "Origin",
  };
  if (origin && origemPermitida(origin)) {
    h["Access-Control-Allow-Origin"] = origin;
    h["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    h["Access-Control-Allow-Headers"] = "content-type";
    h["Access-Control-Max-Age"] = "86400";
  }
  return h;
}

const responder = (origin: string | null, status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status, headers: cabecalhos(origin) });

const erroGenerico = (origin: string | null, status = 400) =>
  responder(origin, status, { erro: "requisicao_invalida" });

async function sha256Hex(texto: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(texto),
  );
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Rate limit simples em memória (por instância da função): janela de
// 5 minutos. Não é perfeito entre instâncias, mas barra força bruta de
// token e abuso óbvio; o token tem 256 bits, adivinhar é inviável.
const JANELA_MS = 5 * 60 * 1000;
const LIMITE_IP = 120; // qualquer ação, por IP
const LIMITE_OBTER = 30; // por IP + token
const LIMITE_DECIDIR = 10; // por IP + token
const contadores = new Map<string, { n: number; expira: number }>();

function dentroDoLimite(chave: string, limite: number): boolean {
  const agora = Date.now();
  if (contadores.size > 5000) {
    for (const [k, v] of contadores) {
      if (v.expira <= agora) contadores.delete(k);
    }
  }
  const atual = contadores.get(chave);
  if (!atual || atual.expira <= agora) {
    contadores.set(chave, { n: 1, expira: agora + JANELA_MS });
    return true;
  }
  atual.n++;
  return atual.n <= limite;
}

function ipDoPedido(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-real-ip") ?? "desconhecido";
}

// DTO mínimo: só os campos que a página pública mostra, mesmo se a
// função do banco um dia devolver mais coisa.
function dtoObter(d: Record<string, unknown>) {
  const empresa = (d.empresa ?? {}) as Record<string, unknown>;
  const cliente = (d.cliente ?? {}) as Record<string, unknown>;
  const itens = Array.isArray(d.itens) ? d.itens : [];
  return {
    numero: d.numero,
    versao: d.versao,
    status: d.status,
    servico_tipo: d.servico_tipo,
    descricao: d.descricao,
    validade_dias: d.validade_dias,
    garantia_dias: d.garantia_dias,
    expira_em: d.expira_em,
    empresa: {
      nome: empresa.nome,
      cidade: empresa.cidade,
      whatsapp: empresa.whatsapp,
      pix_chave: empresa.pix_chave ?? null, // banco só libera após aprovado
    },
    cliente: { nome: cliente.nome },
    equipamento: d.equipamento ?? null,
    itens: itens.map((i) => {
      const item = i as Record<string, unknown>;
      return {
        descricao: item.descricao,
        quantidade: item.quantidade,
        valor_unitario_centavos: item.valor_unitario_centavos,
        total_centavos: item.total_centavos,
      };
    }),
    subtotal_centavos: d.subtotal_centavos,
    desconto_centavos: d.desconto_centavos,
    total_centavos: d.total_centavos,
  };
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");

  if (req.method === "OPTIONS") {
    if (!origemPermitida(origin)) return erroGenerico(origin, 403);
    return new Response(null, { status: 204, headers: cabecalhos(origin) });
  }
  if (req.method !== "POST") return erroGenerico(origin, 405);
  if (!origemPermitida(origin)) return erroGenerico(origin, 403);
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) {
    return erroGenerico(origin);
  }

  const texto = await req.text();
  if (texto.length > 4096) return erroGenerico(origin, 413);
  let corpo: Record<string, unknown>;
  try {
    corpo = JSON.parse(texto);
  } catch {
    return erroGenerico(origin);
  }

  const acao = corpo.acao;
  const token = corpo.token;
  if (acao !== "obter" && acao !== "decidir") return erroGenerico(origin);
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{32,128}$/.test(token)) {
    return erroGenerico(origin);
  }

  let decisao: string | null = null;
  let mensagem: string | null = null;
  if (acao === "decidir") {
    if (
      corpo.decisao !== "aprovado" && corpo.decisao !== "recusado" &&
      corpo.decisao !== "alteracao"
    ) return erroGenerico(origin);
    decisao = corpo.decisao;
    if (corpo.mensagem != null) {
      if (typeof corpo.mensagem !== "string" || corpo.mensagem.length > 1000) {
        return erroGenerico(origin);
      }
      mensagem = corpo.mensagem.trim() || null;
    }
    if (decisao === "alteracao" && (mensagem?.length ?? 0) < 3) {
      return erroGenerico(origin);
    }
  }

  const ip = ipDoPedido(req);
  const ipHash = await sha256Hex(ip);
  const tokenHash = (await sha256Hex(token)).slice(0, 32);
  if (!dentroDoLimite(`ip:${ipHash}`, LIMITE_IP)) {
    return responder(origin, 429, { erro: "muitas_tentativas" });
  }
  const limiteAcao = acao === "obter" ? LIMITE_OBTER : LIMITE_DECIDIR;
  if (!dentroDoLimite(`${acao}:${ipHash}:${tokenHash}`, limiteAcao)) {
    return responder(origin, 429, { erro: "muitas_tentativas" });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("env vars do Supabase ausentes na Edge Function");
    return responder(origin, 500, { erro: "erro_interno" });
  }

  const rpc = acao === "obter"
    ? "obter_orcamento_publico"
    : "decidir_orcamento_publico";
  const parametros = acao === "obter"
    ? { p_token: token }
    : {
      p_token: token,
      p_decisao: decisao,
      p_mensagem: mensagem,
      p_ip_hash: ipHash,
    };

  let dados: unknown;
  try {
    const r = await fetch(`${supabaseUrl}/rest/v1/rpc/${rpc}`, {
      method: "POST",
      headers: {
        "apikey": serviceRoleKey,
        "Authorization": `Bearer ${serviceRoleKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(parametros),
    });
    if (!r.ok) {
      console.error(`rpc ${rpc} falhou com status ${r.status}`);
      return responder(origin, 500, { erro: "erro_interno" });
    }
    dados = await r.json();
  } catch {
    console.error(`rpc ${rpc} sem resposta`);
    return responder(origin, 500, { erro: "erro_interno" });
  }

  // null do banco = token inválido/revogado/expirado ou já decidido.
  // Não diferenciamos pra não dar pista pra quem está sondando links.
  if (dados === null || typeof dados !== "object") {
    return acao === "obter"
      ? responder(origin, 404, { erro: "link_invalido" })
      : responder(origin, 409, { erro: "nao_pode_decidir" });
  }

  if (acao === "obter") {
    return responder(origin, 200, dtoObter(dados as Record<string, unknown>));
  }
  const d = dados as Record<string, unknown>;
  return responder(origin, 200, {
    status: d.status,
    os_numero: d.os_numero ?? null,
  });
});
