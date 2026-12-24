# ClimaSul OS — login + banco reais (Supabase)

SaaS de orçamento + ordem de serviço pra microempresa de climatização do Sul.
Desktop primeiro, claro/escuro, mobile em cards. **Login real (Supabase
Auth), empresa e dados no banco Postgres com RLS por `empresa_id`**;
`localStorage` é só cache offline/fallback, separado por empresa.
Sessão em `sessionStorage`. No navegador só a chave pública
(anon/publishable) — chave secreta (`service_role`) nunca vai pro front.

## Empresa nova nasce vazia

Conta nova começa **100% vazia**: nenhum cliente/orçamento fictício é
criado sozinho. Hoje/Orçamentos/Ordens/Agenda/Clientes/Financeiro têm
estado vazio com botão pra criar o primeiro. Dados de exemplo só pelo
botão em **Configurações → Carregar dados de exemplo**, apenas em empresa
vazia, com nomes marcados “(exemplo)” e aviso na tela — vão pro banco da
empresa, então é pra empresa de teste (apagar depois é manual).
Conta antiga que só tinha o seed fictício intocado (Padaria Trigo Bom,
ORC-1042 etc.) é **limpa pra vazio** ao entrar, com aviso na tela; se o
usuário já criou/editou algo, o dele é preservado (e sobe pro banco se o
banco estiver vazio) e só o seed intocado sem referência é removido.

## Como os dados sincronizam

Ao logar, o app carrega os dados da empresa via REST (`/rest/v1/`, token
da sessão, **toda query filtrada por `empresa_id` além do RLS**) pro
formato das telas. Cada mutação passa por `save()`: cache local imediato
+ sincronização com debounce de ~800 ms por **diff contra o snapshot
sincronizado**, em ordem de dependência (clientes → equipamentos →
orçamentos → versões/itens → decisões → OS → visitas/execuções/checklist
→ pagamentos → eventos → anexos), deletes na ordem inversa. Indicador
discreto na barra superior: **Salvando… / Salvo / Erro ao salvar** (toque
pra tentar de novo). Erros em PT-BR, sem detalhe técnico. Sem internet,
as alterações ficam no cache e sobem no próximo login/salvamento
(diff contra o snapshot persistido). IDs são uuid do banco
(`crypto.randomUUID()` pros novos; IDs antigos locais são remapeados).
Número ORC-/OS- é do **trigger + `empresa_contadores`**: o app não manda
número no insert, adota o número retornado (conflito de número tem retry)
e deriva a sequência do contador/maior número.

## Mapa tabela a tabela

| Tabela | O que migrou |
|---|---|
| `empresas` | Config: nome, cidade, WhatsApp, Pix, garantia padrão (update; criar é via RPC `criar_empresa`) |
| `usuarios_empresa` | Login/empresa/papel (já existia; sem tela de convites ainda) |
| `empresa_contadores` | Leitura pra sequência; escrita só pelo trigger |
| `clientes` | nome, WhatsApp, endereço (+ email/observações guardados, ainda sem campo na tela) |
| `equipamentos` | descrição, local (+ marca/modelo/série/BTUs/próxima limpeza guardados, sem tela) |
| `orcamentos` | número (trigger), cliente/equipamento, serviço, descrição, status (`alteracao` ↔ `alteracao_solicitada`), versão atual, validade/garantia, enviado/visualizado/decidido/expira, `token_hash` = SHA-256 do token (cru só neste aparelho) |
| `orcamento_versoes` | snapshot por versão (subtotal/desconto/total); `fechada_em` ao marcar enviado — versão fechada é imutável e o sync insere itens antes de fechar |
| `orcamento_itens` | itens da versão, com ordem |
| `orcamento_decisoes` | aprovado/recusado/alteração + mensagem (append-only) |
| `ordens_servico` | número (trigger), orçamento/versão, cliente/equipamento, retorno de garantia, snapshot de itens/desconto, valor, status, garantia, vencimento, nota de peça, concluída/cancelada + motivo |
| `visitas` | agendamento (data + janela → início/fim); nome do técnico vai em `observacoes` com prefixo `tecnico:` porque técnico da tela ainda é nome, não usuário |
| `execucoes` | execução por tentativa (reabrir arquiva), observações, cliente ausente + motivo, aceite (assinatura/digitado/ausente) |
| `checklist_execucao` | itens com estado feito/não se aplica/pendente e rótulo preservado |
| `pagamentos` | valor, forma, data, estorno com motivo (lançamento nunca apaga) |
| `anexos` + Storage `os-anexos` | foto antes/depois e assinatura sobem pro bucket privado (`<empresa>/<os>/<tipo>-<uuid>.<ext>`); exibição por URL assinada de 1 h. Se não subir, o indicador mostra erro e tenta de novo — foto nunca some calada |
| `eventos` | histórico de orçamento/OS (texto + data; hora registrada é meio-dia do dia) |
| `convites_empresa` | não usado ainda (sem tela de convite) |

## O que ficou fora (e por quê)

- **Link público entre aparelhos**: `#/o/<token>` abre em qualquer
  aparelho, sem login. Se o token está neste aparelho, usa o cache
  (dono/prévia); senão chama a **Edge Function `orcamento-publico`**
  (`banco/edge-function-orcamento-publico.ts`), que no servidor usa
  service_role pra chamar `obter_orcamento_publico`/
  `decidir_orcamento_publico` — nunca expostas no navegador. Deploy
  pelo painel Supabase (Edge Functions > Create function > nome
  `orcamento-publico` > colar o arquivo > Deploy) com **Verify JWT
  desligado** (cliente final não tem login; segurança = token +
  rate limit). Token gerado em outro aparelho não pode ser recuperado
  pra reenviar (banco guarda só o hash): revogar gera um novo.
- **Dono e técnicos (nomes)**: `empresas` não tem esses campos; ficam
  neste aparelho (`localStorage` por empresa), avisado em Configurações.
  Técnico como usuário de verdade (`tecnico_user_id`) espera convites.
- **Rascunho do formulário e tema**: locais, de propósito.
- **PDF do orçamento/comprovante**: gerado na hora no aparelho, não sobe
  pro Storage (`pdf_orcamento`/`pdf_comprovante` sem uso ainda).
- **Append-only de verdade**: desfazer local não apaga decisão/evento/
  pagamento do banco (sem policy de delete) — no próximo carregamento
  eles voltam. Apagar orçamento já enviado ou OS com pagamento também é
  negado pelo banco e aparece como erro ao salvar.
- **Papel técnico**: por RLS não vê orçamentos nem pagamentos — essas
  telas aparecem vazias pra ele. Atendente não salva Configurações da
  empresa (update é dono/admin) e vê o erro.
- **Foto offline depois de recarregar**: a URL assinada dura 1 h; sem
  internet e com URL vencida, a foto só volta ao reconectar (continua
  guardada no Storage).

## Comportamentos que continuam

Orçamento ≠ OS; rascunho não aprovável; copiar link/PDF não marca
enviado (botão explícito); versão anterior guardada; expiração derivada
em tudo; busca com `OS-`/`ORC-`; conflito de agenda por intervalo;
comprovante só de OS concluída; reabrir arquiva a execução anterior;
estorno preserva o lançamento; export JSON sem tokens; CSV neutraliza
fórmula; CSP no HTML. PDF A4 gerado no aparelho, compartilhável no
WhatsApp pelo menu do celular. Preço R$ 49,90 é hipótese de piloto,
ainda não vendido/cobrado.

## Teste reproduzível

`node testes.mjs` — Chromium headless via CDP, sem dependências e **sem
tocar no Supabase real**: fetch stubado com banco falso em memória
(REST + Storage + trigger de número + versão fechada imutável). Cobre
conta nova vazia, seed antigo limpo, seed + dado real preservado e
subindo pro banco, exemplo marcado sincronizando, queries filtradas por
`empresa_id`, foto subindo e voltando com URL assinada, fluxos
(rascunho → enviado → preview → aprovar → OS; expirado; conflito;
comprovante bloqueado; campo travado; reabrir; estorno) e overflow em
1440/1024/800/700/640/360 × claro/escuro × 7 rotas.
Resultado: **146 checks, 0 falhas**. Prints em `screenshots/`.
O teste real contra o Supabase (conta nova, segundo aparelho, papéis)
é manual, depois do deploy.
