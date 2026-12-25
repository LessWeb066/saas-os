"use strict";
/* ClimaSul OS — orçamento ≠ OS, dinheiro em centavos, datas ISO.
   Login Supabase Auth (fetch direto) e dados no banco com RLS por
   empresa; localStorage é só cache offline. Empresa nova nasce vazia.
   Página do cliente (#/o/<token>): token local usa os dados deste
   aparelho (dono/prévia); token de outro aparelho busca na Edge
   Function orcamento-publico, sem login. */
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const brl=cent=>(cent/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const uid=()=>crypto.randomUUID?crypto.randomUUID():"xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==="x"?r:(r&0x3|0x8)).toString(16)});
const token=()=>{const a=new Uint8Array(32);crypto.getRandomValues(a);return [...a].map(b=>b.toString(16).padStart(2,"0")).join("")};
const hojeISO=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const addDias=(iso,n)=>{const[a,m,d]=iso.split("-").map(Number);const dt=new Date(a,m-1,d+n);return dt.getFullYear()+"-"+String(dt.getMonth()+1).padStart(2,"0")+"-"+String(dt.getDate()).padStart(2,"0")};
const fmtData=iso=>iso?new Date(iso+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit",year:"numeric"}):"—";
const fmtDataCurta=iso=>iso?new Date(iso+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"short",day:"2-digit",month:"2-digit"}):"—";
const diasEntre=(a,b)=>Math.round((new Date(b+"T12:00:00")-new Date(a+"T12:00:00"))/86400000);
const soDigitos=s=>String(s??"").replace(/\D/g,"");
const fmtFone=s=>{const d=soDigitos(s);if(d.length===11)return `(${d.slice(0,2)}) ${d.slice(2,7)}-${d.slice(7)}`;
  if(d.length===10)return `(${d.slice(0,2)}) ${d.slice(2,6)}-${d.slice(6)}`;return s||"—"};
const waLink=(fone,texto)=>{let d=soDigitos(fone);if(d.length===10||d.length===11)d="55"+d;
  return "https://wa.me/"+d+"?text="+encodeURIComponent(texto)};
/* Parser de moeda em centavos: aceita 289,90 · 289.90 · 1.190,00 · 1190 · R$ 49,90 */
function parseMoney(s){
  if(s==null)return null;let t=String(s).trim().replace(/R\$\s?/g,"").replace(/\s/g,"");
  if(!t||t.startsWith("-"))return null;
  if(/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t))t=t.replace(/\./g,"").replace(",",".");
  else if(/^\d+,\d{1,2}$/.test(t))t=t.replace(",",".");
  else if(/^\d+\.\d{1,2}$/.test(t))t=t;
  else if(/^\d+$/.test(t))t=t;
  else return null;
  const v=Math.round(parseFloat(t)*100);
  return Number.isFinite(v)&&v>=0&&v<=1000000000?v:null; /* teto R$ 10 milhões: acima é erro de digitação */
}
const icons={
  hoje:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg>',
  orc:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h6M9 17h6"/></svg>',
  os:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3 18v3h3l5.7-5.7a4.5 4.5 0 0 0 6-6L14 13l-3-3 3.7-3.7z"/></svg>',
  agenda:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  clientes:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.4 3.4-5 6.5-5s5.7 1.6 6.5 5M16 5.2a3.5 3.5 0 0 1 0 6.1M17.8 15.3c2 .6 3.3 2.1 3.7 4.7"/></svg>',
  fin:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/></svg>',
  config:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/></svg>',
  busca:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>',
  sol:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M19.4 4.6l-1.8 1.8M6.4 17.6l-1.8 1.8"/></svg>',
  lua:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/></svg>',
  floco:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/></svg>'
};
const STATUS_ORC={rascunho:["Rascunho","neutral"],enviado:["Aguardando aprovação","warn"],
  visualizado:["Visualizado pelo cliente","warn"],aprovado:["Aprovado","ok"],
  recusado:["Recusado","bad"],alteracao:["Alteração pedida","violet"],expirado:["Expirado","bad"],
  cancelado:["Cancelado","bad"]};
const STATUS_OS={aberta:["Aberta · agendar","info"],agendada:["Agendada","info"],
  em_execucao:["Em execução","violet"],aguardando_peca:["Aguardando peça","warn"],
  concluida:["Concluída","ok"],cancelada:["Cancelada","bad"]};
const chip=(map,st)=>{const[s,c]=map[st]||[st,"neutral"];return `<span class="chip ${c}">${esc(s)}</span>`};
const CHECKLISTS={
  "Higienização":["Desligar e proteger o ambiente","Foto do antes registrada","Limpeza de filtros e serpentina","Desobstrução do dreno","Foto do depois registrada","Testar funcionamento com o cliente"],
  "Instalação":["Conferir local e suporte","Foto do antes registrada","Fixação e nivelamento","Vácuo e teste de vazamento","Foto do depois registrada","Testar e explicar o controle ao cliente"],
  "Manutenção preventiva":["Foto do antes registrada","Limpeza de filtros","Medição de corrente e temperatura","Verificação do dreno","Foto do depois registrada","Testar funcionamento com o cliente"],
  "Reparo / troca de peça":["Diagnóstico confirmado com o cliente","Foto do antes registrada","Troca da peça","Teste completo do equipamento","Foto do depois registrada","Explicar garantia da peça ao cliente"],
  "Recarga de gás":["Procurar vazamento antes de recarregar","Foto do antes registrada","Recarga na quantidade do fabricante","Medição de pressão e temperatura","Foto do depois registrada","Testar funcionamento com o cliente"]
};
const SERVICOS=Object.keys(CHECKLISTS);

/* ---------------- estado + camada de dados (Supabase REST) ----------------
   Fonte da verdade: banco (RLS por empresa_id). localStorage é só cache
   offline/fallback, separado por empresa. Empresa nova nasce VAZIA —
   nenhum dado fictício é criado sozinho; exemplo só pelo botão em
   Configurações, em empresa vazia, marcado "(exemplo)".
   Mutações passam por save(): cache imediato + sync com debounce de
   800ms por diff contra o snapshot sincronizado, em ordem de
   dependência (clientes→equipamentos→orçamentos→versões/itens→
   decisões→OS→visitas/execuções/checklist→pagamentos→eventos→anexos),
   deletes na ordem inversa. Toda query filtra empresa_id além do RLS.
   Página pública #/o/<token>: se o token está neste aparelho, usa o
   cache (dono/prévia, fallback offline); senão chama a Edge Function
   orcamento-publico, que no servidor usa service_role pra chamar
   obter_orcamento_publico/decidir_orcamento_publico — essas funções
   NUNCA são expostas no navegador. No banco fica só o SHA-256 do
   token (token_hash); o token cru vive só no link e neste cache. */
const LS_BASE="climasul-os-v3";
let lsChave=null; /* null = sem empresa ativa: nada é salvo */
let usuario=null,sessao=null,authPronto=false,authModo="entrar",authAviso=null;
let recuperacaoToken=null; /* token do link "esqueci minha senha": só em memória, nunca salvo */
let stateEmpresaId=null,syncEmpresaId=null,limpouSeed=false,avisoDados=null;
let syncSnapshot=new Map(),syncTimer=null,syncRodando=false,syncPendente=false;
let syncEstado="",syncErroMsg="",avisouSyncErro=false;
const ehUuid=v=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v||""));
const novoId=()=>crypto.randomUUID?crypto.randomUUID():
  "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,c=>{
    const r=Math.random()*16|0;return(c==="x"?r:(r&0x3|0x8)).toString(16)});
const execVazia=tentativa=>({id:novoId(),tentativa:tentativa||1,checklist:{},checklistNA:{},
  checklistIds:[],checklistMarcadoEm:{},fotoAntes:null,fotoDepois:null,assinatura:null,
  fotoAntesAnexo:null,fotoDepoisAnexo:null,assinaturaAnexo:null,aceiteDigitado:null,
  clienteAusente:false,ausenteMotivo:"",observacoes:"",iniciadaEm:null,concluidaEm:null,aceiteEm:null});
function estadoVazio(empresaNome){
  return{versao:5,clientes:[],equipamentos:[],orcamentos:[],ordens:[],seqOrc:1,seqOs:1,
    config:{empresa:empresaNome||"",cidade:"",dono:"",whatsEmpresa:"",pix:"",
      garantiaPadrao:90,tecnicos:["Você"],exemplo:false}};
}
const empresaVazia=()=>!state.clientes.length&&!state.orcamentos.length&&!state.ordens.length;
/* Dados de exemplo: SÓ pelo botão em Configurações, em empresa vazia.
   Nomes marcados "(exemplo)" pra nunca misturar com cliente de verdade. */
function dadosExemplo(){
  const h=hojeISO();
  const cli=[
    {id:novoId(),nome:"Padaria Trigo Bom (exemplo)",fone:"47991234567",endereco:"Rua das Flores, 120 — Centro, Camboriú/SC",email:"",observacoes:""},
    {id:novoId(),nome:"Condomínio Atlântico (exemplo)",fone:"47992345678",endereco:"Av. Atlântica, 900 — Tabuleiro, Camboriú/SC",email:"",observacoes:""},
    {id:novoId(),nome:"João Pereira (exemplo)",fone:"47993456789",endereco:"Rua Ipê, 45 — Areias, Camboriú/SC",email:"",observacoes:""},
    {id:novoId(),nome:"Mercado Boa Praça (exemplo)",fone:"47994567890",endereco:"Praça Central, 10 — Centro, Camboriú/SC",email:"",observacoes:""},
    {id:novoId(),nome:"Clínica Sorriso (exemplo)",fone:"47995678901",endereco:"Rua XV de Novembro, 300 — Centro, Camboriú/SC",email:"",observacoes:""},
    {id:novoId(),nome:"Residencial Atlântico (exemplo)",fone:"47996789012",endereco:"Rua Beira Rio, 77 — Centro, Camboriú/SC",email:"",observacoes:""}
  ];
  const eq=cli.map((c,i)=>({id:novoId(),clienteId:c.id,local:["Salão","Portaria","Quarto","Estoque","Recepção","Salão de festas"][i],
    descricao:["Split 18.000 BTUs · Daikin","Split 12.000 BTUs · LG Dual","Split 9.000 BTUs · Samsung",
      "Split 24.000 BTUs · Midea","Split 18.000 BTUs · Fujitsu","Split 12.000 BTUs · Gree"][i],
    marca:"",modelo:"",numeroSerie:"",btus:null,proximaLimpezaEm:null}));
  const hist=(...ev)=>ev.map(([data,texto])=>({id:novoId(),data,texto}));
  const item=(desc,qtd,valorCent)=>({id:novoId(),desc,qtd,valorCent});
  const mkOrc=(numero,ci,servico,descricao,itens,status,diasAtras)=>({
    id:novoId(),numero,clienteId:cli[ci].id,equipamentoId:eq[ci].id,servico,descricao,itens,
    descontoCent:0,status,token:token(),_tokenHash:null,tokenRevogadoEm:null,versao:1,
    validadeDias:7,garantiaDias:90,criadoEm:addDias(h,-diasAtras),enviadoEm:addDias(h,-diasAtras),
    visualizadoEm:null,decididoEm:status==="aprovado"?addDias(h,-diasAtras):null,
    alteracaoTexto:null,recusaMotivo:null,
    decisoes:status==="aprovado"?[{id:novoId(),decisao:"aprovado",mensagem:null,versao:1,data:addDias(h,-diasAtras)}]:[],
    historico:hist([addDias(h,-diasAtras),"Orçamento criado"],
      [addDias(h,-diasAtras),status==="aprovado"?"Aprovado pelo cliente":"Enviado ao cliente no WhatsApp"])});
  const orc=[
    mkOrc(6,0,"Higienização","Ar com cheiro forte e pingando no salão.",
      [item("Higienização completa",1,28990),item("Deslocamento",1,10000)],"enviado",1),
    mkOrc(5,1,"Reparo / troca de peça","Dreno pingando na portaria.",
      [item("Desobstrução e reparo do dreno",1,24990)],"aprovado",2),
    mkOrc(4,2,"Higienização","Higienização + verificação de gás.",
      [item("Higienização completa",1,24990),item("Verificação e complemento de gás",1,20000)],"aprovado",3),
    mkOrc(3,3,"Reparo / troca de peça","Placa inverter queimada.",
      [item("Placa inverter Midea",1,89000),item("Mão de obra",1,30000)],"aprovado",6),
    mkOrc(2,4,"Manutenção preventiva","Preventiva semestral.",
      [item("Manutenção preventiva completa",1,64000)],"aprovado",11),
    mkOrc(1,5,"Reparo / troca de peça","Retorno de garantia: voltou a pingar.",
      [item("Retorno de garantia (sem custo)",1,0)],"aprovado",1)
  ];
  orc.forEach(o=>{o.versoes=[{id:novoId(),versao:1,itens:JSON.parse(JSON.stringify(o.itens)),
    descontoCent:0,totalCent:Math.max(0,o.itens.reduce((x,i)=>x+i.qtd*i.valorCent,0)),
    criadoEm:o.criadoEm,fechadaEm:o.enviadoEm}]});
  const mkOs=(numero,orcRef,status,agendamento,pagamentos,vencimento,concluidaEm,extra={})=>{
    const o=orc.find(x=>x.numero===orcRef);
    return{id:novoId(),numero,orcamentoId:o.id,clienteId:o.clienteId,equipamentoId:o.equipamentoId,
      servico:o.servico,descricao:o.descricao,valorCent:Math.max(0,o.itens.reduce((x,i)=>x+i.qtd*i.valorCent,0)-o.descontoCent),
      status,agendamento:agendamento?{...agendamento,visitaId:novoId()}:null,pagamentos,vencimento,
      garantiaDias:90,execucao:execVazia(1),execucoesAnteriores:[],concluidaEm,
      canceladaEm:null,cancelamentoMotivo:null,pecaNota:null,retornoGarantia:false,retornoDeOsId:null,
      itensSnapshot:JSON.parse(JSON.stringify(o.itens)),descontoSnapshotCent:o.descontoCent,
      historico:hist([o.criadoEm,"OS aberta a partir do orçamento aprovado"]),...extra}};
  const ord=[
    mkOs(5,5,"agendada",{data:h,janela:"15h–17h",tecnico:"Rafael"},[],null,null),
    mkOs(4,4,"em_execucao",{data:h,janela:"13h–15h",tecnico:"Marcos"},[],null,null),
    mkOs(3,3,"aguardando_peca",{data:addDias(h,2),janela:"09h–11h",tecnico:"Marcos"},
      [{id:novoId(),valorCent:40000,forma:"Pix (sinal)",data:addDias(h,-5),estornado:false,estornadoEm:null,estornoMotivo:null}],
      null,null,{pecaNota:"Placa inverter — chega em 2 dias"}),
    mkOs(2,2,"concluida",{data:addDias(h,-9),janela:"09h–11h",tecnico:"Marcos"},[],addDias(h,-2),addDias(h,-9)),
    mkOs(1,1,"agendada",{data:addDias(h,1),janela:"09h–11h",tecnico:"Marcos"},[],null,null,{retornoGarantia:true})
  ];
  ord[1].execucao.iniciadaEm=h;
  ord[3].execucao.iniciadaEm=addDias(h,-9);ord[3].execucao.concluidaEm=addDias(h,-9);
  return{versao:5,clientes:cli,equipamentos:eq,orcamentos:orc,ordens:ord,seqOrc:7,seqOs:6,
    config:{empresa:"",cidade:"Camboriú/SC",dono:"Marcos Almeida (exemplo)",whatsEmpresa:"",
      pix:"",garantiaPadrao:90,tecnicos:["Marcos","Rafael"],exemplo:true}};
}
/* Seed fictício antigo (pré-banco): conta que só tem o seed intocado é
   zerada; registro criado/editado pelo usuário é preservado e só o seed
   intocado sem referência do usuário é removido. */
const SEED_CLIENTES={"Padaria Trigo Bom":"47991234567","Condomínio Atlântico":"47992345678",
  "João Pereira":"47993456789","Mercado Boa Praça":"47994567890","Clínica Sorriso":"47995678901",
  "Residencial Atlântico":"47996789012"};
const SEED_ORC={1042:["Higienização","enviado",38990],1041:["Reparo / troca de peça","aprovado",24990],
  1040:["Higienização","aprovado",44990],1038:["Reparo / troca de peça","aprovado",119000],
  1035:["Manutenção preventiva","aprovado",64000],1031:["Reparo / troca de peça","aprovado",0]};
const SEED_OS={1041:["agendada",24990],1040:["em_execucao",44990],1038:["aguardando_peca",119000],
  1035:["concluida",64000],1031:["agendada",0]};
function limparSeedAntigo(st){
  const totalO=o=>(o.itens||[]).reduce((s,i)=>s+i.qtd*i.valorCent,0)-(o.descontoCent||0);
  const cliSeed=c=>SEED_CLIENTES[c.nome]===soDigitos(c.fone);
  const orcSeed=o=>{const s=SEED_ORC[o.numero];return!!s&&o.servico===s[0]&&o.status===s[1]&&totalO(o)===s[2]};
  const osSeed=o=>{const s=SEED_OS[o.numero];return!!s&&o.status===s[0]&&o.valorCent===s[1]
    &&!(o.execucao&&(o.execucao.assinatura||o.execucao.fotoAntes||o.execucao.fotoDepois))};
  if(!st.clientes.some(cliSeed)&&!st.orcamentos.some(orcSeed)&&!st.ordens.some(osSeed))return false;
  const orcPreservados=new Set(st.orcamentos.filter(o=>!orcSeed(o)).map(o=>o.id));
  const osPreservadas=st.ordens.filter(o=>!osSeed(o));
  osPreservadas.forEach(o=>{if(o.orcamentoId)orcPreservados.add(o.orcamentoId)});
  const cliPreservados=new Set(),eqPreservados=new Set();
  st.orcamentos.filter(o=>orcPreservados.has(o.id)).forEach(o=>{
    cliPreservados.add(o.clienteId);if(o.equipamentoId)eqPreservados.add(o.equipamentoId)});
  osPreservadas.forEach(o=>{cliPreservados.add(o.clienteId);
    if(o.equipamentoId)eqPreservados.add(o.equipamentoId)});
  const antes=st.clientes.length+st.equipamentos.length+st.orcamentos.length+st.ordens.length;
  st.clientes=st.clientes.filter(c=>!cliSeed(c)||cliPreservados.has(c.id));
  /* equipamento do seed: descrição padrão ligada a cliente do seed */
  const eqSeedDesc=["Split 18.000 BTUs · Daikin","Split 12.000 BTUs · LG Dual","Split 9.000 BTUs · Samsung",
    "Split 24.000 BTUs · Midea","Split 18.000 BTUs · Fujitsu","Split 12.000 BTUs · Gree"];
  const cliSeedIds=new Set(st.clientes.filter(cliSeed).map(c=>c.id));
  st.equipamentos=st.equipamentos.filter(e=>eqPreservados.has(e.id)
    ||!(eqSeedDesc.includes(e.descricao)&&(cliSeedIds.has(e.clienteId)
      ||["eq_padaria","eq_cond","eq_joao","eq_mercado","eq_clinica","eq_resid"].includes(e.id)
      ||!st.clientes.some(c=>c.id===e.clienteId))));
  st.orcamentos=st.orcamentos.filter(o=>orcPreservados.has(o.id));
  st.ordens=osPreservadas;
  const depois=st.clientes.length+st.equipamentos.length+st.orcamentos.length+st.ordens.length;
  if(depois===antes)return false;
  const cfg=st.config||{};
  if(cfg.dono==="Marcos Almeida")cfg.dono="";
  if(soDigitos(cfg.whatsEmpresa)==="47999887766")cfg.whatsEmpresa="";
  if(cfg.pix==="financeiro@climasul.example")cfg.pix="";
  if(JSON.stringify(cfg.tecnicos)===JSON.stringify(["Marcos","Rafael"])
    &&!st.ordens.some(o=>["Marcos","Rafael"].includes(o.agendamento?.tecnico)))cfg.tecnicos=["Você"];
  st.seqOrc=st.orcamentos.length?Math.max(...st.orcamentos.map(o=>o.numero||0))+1:1;
  st.seqOs=st.ordens.length?Math.max(...st.ordens.map(o=>o.numero||0))+1:1;
  return true;
}
function normalizarExecucao(ex,tentativa){
  ex=ex||execVazia(tentativa);
  if(!ex.id)ex.id=novoId();
  ex.tentativa=ex.tentativa||tentativa||1;
  ex.checklist=ex.checklist||{};ex.checklistNA=ex.checklistNA||{};
  ex.checklistIds=ex.checklistIds||[];ex.checklistMarcadoEm=ex.checklistMarcadoEm||{};
  for(let i=0;i<12;i++)if(!ex.checklistIds[i])ex.checklistIds[i]=novoId();
  ex.fotoAntes=ex.fotoAntes||null;ex.fotoDepois=ex.fotoDepois||null;ex.assinatura=ex.assinatura||null;
  ex.fotoAntesAnexo=ex.fotoAntesAnexo||null;ex.fotoDepoisAnexo=ex.fotoDepoisAnexo||null;
  ex.assinaturaAnexo=ex.assinaturaAnexo||null;
  ex.aceiteDigitado=ex.aceiteDigitado||null;ex.clienteAusente=!!ex.clienteAusente;
  ex.ausenteMotivo=ex.ausenteMotivo||"";ex.observacoes=ex.observacoes||"";
  return ex;
}
function normalizarEstado(st){
  if(!st||!Array.isArray(st.clientes)||!Array.isArray(st.orcamentos)||!Array.isArray(st.ordens))return null;
  st.equipamentos=st.equipamentos||[];
  st.config=Object.assign(estadoVazio().config,st.config||{});
  if(!Array.isArray(st.config.tecnicos)||!st.config.tecnicos.length)st.config.tecnicos=["Você"];
  st.seqOrc=st.seqOrc||1;st.seqOs=st.seqOs||1;
  st.clientes.forEach(c=>{c.email=c.email||"";c.observacoes=c.observacoes||"";c.endereco=c.endereco||""});
  st.equipamentos.forEach(e=>{e.local=e.local||"";e.marca=e.marca||"";e.modelo=e.modelo||"";
    e.numeroSerie=e.numeroSerie||"";e.btus=e.btus??null;e.proximaLimpezaEm=e.proximaLimpezaEm||null});
  st.orcamentos.forEach(o=>{
    o.itens=o.itens||[];o.itens.forEach(i=>{if(!i.id)i.id=novoId()});
    if(!Array.isArray(o.versoes)||!o.versoes.length)
      o.versoes=[{id:novoId(),versao:o.versao||1,itens:JSON.parse(JSON.stringify(o.itens)),
        descontoCent:o.descontoCent||0,criadoEm:o.criadoEm||hojeISO(),
        fechadaEm:o.enviadoEm||null}];
    o.versoes.forEach(v=>{if(!v.id)v.id=novoId();v.itens=v.itens||[];
      v.itens.forEach(i=>{if(!i.id)i.id=novoId()});
      v.totalCent=Math.max(0,v.itens.reduce((x,i)=>x+i.qtd*i.valorCent,0)-(v.descontoCent||0));
      if(v.fechadaEm===undefined)v.fechadaEm=null});
    o.decisoes=o.decisoes||[];o.decisoes.forEach(d=>{if(!d.id)d.id=novoId()});
    o.historico=o.historico||[];o.historico.forEach(hx=>{if(!hx.id)hx.id=novoId()});
    o.token=o.token||null;o._tokenHash=o._tokenHash||null;o.tokenRevogadoEm=o.tokenRevogadoEm||null;
    o.visualizadoEm=o.visualizadoEm||null;o.decididoEm=o.decididoEm||null;
    o.alteracaoTexto=o.alteracaoTexto||null;o.recusaMotivo=o.recusaMotivo||null;
  });
  st.ordens.forEach(o=>{
    o.pagamentos=o.pagamentos||[];o.historico=o.historico||[];
    o.historico.forEach(hx=>{if(!hx.id)hx.id=novoId()});
    o.pagamentos.forEach(p=>{if(!p.id)p.id=novoId();p.estornado=!!p.estornado;
      p.estornadoEm=p.estornadoEm||null;p.estornoMotivo=p.estornoMotivo||null});
    o.execucoesAnteriores=o.execucoesAnteriores||[];
    o.execucoesAnteriores.forEach((a,i)=>{a.execucao=normalizarExecucao(a.execucao,i+1)});
    o.execucao=normalizarExecucao(o.execucao,o.execucoesAnteriores.length+1);
    if(o.agendamento&&!o.agendamento.visitaId)o.agendamento.visitaId=novoId();
    if(o.retornoGarantia===undefined)o.retornoGarantia=false;
    o.retornoDeOsId=o.retornoDeOsId||null;o.descricao=o.descricao||"";
    o.canceladaEm=o.canceladaEm||null;o.cancelamentoMotivo=o.cancelamentoMotivo||null;
    o.pecaNota=o.pecaNota||null;
    if(!o.itensSnapshot){const oo=st.orcamentos.find(x=>x.id===o.orcamentoId);
      o.itensSnapshot=oo?JSON.parse(JSON.stringify(oo.itens)):[];o.descontoSnapshotCent=oo?oo.descontoCent:0}
  });
  st.versao=5;return st;
}
/* IDs antigos (cli_x/orc_1042) viram uuid antes de subir pro banco. */
function remapearIds(st){
  const mapa=new Map();
  const reg=id=>{if(id&&!ehUuid(id)&&!mapa.has(id))mapa.set(id,novoId())};
  st.clientes.forEach(c=>reg(c.id));st.equipamentos.forEach(e=>{reg(e.id);reg(e.clienteId)});
  st.orcamentos.forEach(o=>{reg(o.id);reg(o.clienteId);reg(o.equipamentoId);
    o.itens.forEach(i=>reg(i.id));o.versoes.forEach(v=>{reg(v.id);v.itens.forEach(i=>reg(i.id))});
    o.decisoes.forEach(d=>reg(d.id));o.historico.forEach(hx=>reg(hx.id))});
  st.ordens.forEach(o=>{reg(o.id);reg(o.orcamentoId);reg(o.clienteId);reg(o.equipamentoId);
    reg(o.retornoDeOsId);o.pagamentos.forEach(p=>reg(p.id));o.historico.forEach(hx=>reg(hx.id));
    if(o.agendamento)reg(o.agendamento.visitaId);
    [o.execucao,...o.execucoesAnteriores.map(a=>a.execucao)].forEach(ex=>{
      reg(ex.id);(ex.checklistIds||[]).forEach(reg)})});
  const tr=id=>id?(mapa.get(id)||id):id;
  st.clientes.forEach(c=>c.id=tr(c.id));
  st.equipamentos.forEach(e=>{e.id=tr(e.id);e.clienteId=tr(e.clienteId)});
  st.orcamentos.forEach(o=>{o.id=tr(o.id);o.clienteId=tr(o.clienteId);
    o.equipamentoId=tr(o.equipamentoId);o.itens.forEach(i=>i.id=tr(i.id));
    o.versoes.forEach(v=>{v.id=tr(v.id);v.itens.forEach(i=>i.id=tr(i.id))});
    o.decisoes.forEach(d=>d.id=tr(d.id));o.historico.forEach(hx=>hx.id=tr(hx.id))});
  st.ordens.forEach(o=>{o.id=tr(o.id);o.orcamentoId=tr(o.orcamentoId);
    o.clienteId=tr(o.clienteId);o.equipamentoId=tr(o.equipamentoId);
    o.retornoDeOsId=tr(o.retornoDeOsId);o.pagamentos.forEach(p=>p.id=tr(p.id));
    o.historico.forEach(hx=>hx.id=tr(hx.id));
    if(o.agendamento)o.agendamento.visitaId=tr(o.agendamento.visitaId);
    [o.execucao,...o.execucoesAnteriores.map(a=>a.execucao)].forEach(ex=>{
      ex.id=tr(ex.id);ex.checklistIds=(ex.checklistIds||[]).map(tr)})});
  return st;
}
let state=estadoVazio(),persistErro=null,recuperouBackup=false;
const chaveCache=empresaId=>LS_BASE+"-empresa-"+empresaId;
const chaveSnapshot=empresaId=>LS_BASE+"-sync-"+empresaId;
const chaveConfigLocal=empresaId=>LS_BASE+"-config-local-"+empresaId;
function lerConfigLocal(empresaId){
  try{return JSON.parse(localStorage.getItem(chaveConfigLocal(empresaId))||"{}")}catch(_){return{}}
}
function salvarConfigLocal(){
  if(!syncEmpresaId)return;
  try{localStorage.setItem(chaveConfigLocal(syncEmpresaId),JSON.stringify({
    dono:state.config.dono,tecnicos:state.config.tecnicos,exemplo:!!state.config.exemplo}))}catch(_){ }
}
function lerCache(empresaId,userId){
  const tentativas=[chaveCache(empresaId)];
  if(userId)tentativas.push(LS_BASE+"-"+userId); /* legado por usuário */
  for(const chave of tentativas){
    try{const raw=localStorage.getItem(chave);if(!raw)continue;
      const st=normalizarEstado(JSON.parse(raw));if(!st)throw new Error("formato");
      if(limparSeedAntigo(st))limpouSeed=true;
      return{st,chaveLegada:chave!==chaveCache(empresaId)?chave:null};
    }catch(e){
      try{const raw=localStorage.getItem(chave);
        if(raw)localStorage.setItem(chave+"-backup-corrompido",raw)}catch(_){ }
      recuperouBackup=true;
    }
  }
  return{st:null,chaveLegada:null};
}
function salvarCache(){
  if(!lsChave)return true;
  try{localStorage.setItem(lsChave,JSON.stringify(state));persistErro=null;return true}
  catch(e){persistErro="Não consegui salvar neste aparelho (espaço cheio?). Exporte em Configurações antes de fechar.";
    return false}
}
function persistirSnapshot(){
  if(!syncEmpresaId)return;
  try{localStorage.setItem(chaveSnapshot(syncEmpresaId),
    JSON.stringify([...syncSnapshot.entries()]))}catch(_){ }
}
function lerSnapshotPersistido(empresaId){
  try{const raw=localStorage.getItem(chaveSnapshot(empresaId));
    return raw?new Map(JSON.parse(raw)):null}catch(_){return null}
}
/* Página pública sem login: procura o token nos dados já salvos neste
   aparelho sem expor o resto do app; se não achar, busca na Edge
   Function (outro aparelho). */
function estadoParaTokenPublico(tok){
  if(state.orcamentos.some(o=>o.token&&o.token===tok))return true;
  try{for(let i=0;i<localStorage.length;i++){
    const chave=localStorage.key(i);
    if(!chave||!chave.startsWith(LS_BASE)||chave.includes("backup")
      ||chave.includes("-sync-")||chave.includes("-config-local-")
      ||chave.includes("rascunho")||chave.includes("pendente"))continue;
    if(chave===lsChave)continue;
    try{const st=normalizarEstado(JSON.parse(localStorage.getItem(chave)));
      if(st&&st.orcamentos.some(o=>o.token&&o.token===tok)){
        state=st;lsChave=chave;stateEmpresaId=null;syncEmpresaId=null;
        syncSnapshot=new Map();return true}}
    catch(_){ }
  }}catch(_){ }
  return false;
}
let avisouPersist=false;
function save(){
  const ok=salvarCache();
  if(!ok&&!avisouPersist){avisouPersist=true;setTimeout(()=>toast(persistErro),50)}
  agendarSync();
  return ok;
}
window.addEventListener("storage",e=>{
  if(!lsChave||e.key!==lsChave||!e.newValue)return;
  try{const novo=normalizarEstado(JSON.parse(e.newValue));
    if(novo){state=novo;
      if(syncEmpresaId){const snap=lerSnapshotPersistido(syncEmpresaId);
        if(snap)syncSnapshot=snap}
      render();toast("Dados atualizados em outra aba foram carregados.")}}catch(_){ }
});
window.addEventListener("beforeunload",()=>{
  if(syncTimer){clearTimeout(syncTimer);sincronizarAgora().catch(()=>{})}
});
/* ---------- conversão state <-> linhas do banco ---------- */
const dataDeTs=ts=>{if(!ts)return null;const d=new Date(ts);if(isNaN(d))return null;
  return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const tsDeData=(iso,fimDoDia)=>{if(!iso)return null;const[a,m,d]=iso.split("-").map(Number);
  return new Date(a,m-1,d,fimDoDia?23:12,fimDoDia?59:0,fimDoDia?59:0).toISOString()};
const hashCache=new Map();
async function sha256Hex(texto){
  if(hashCache.has(texto))return hashCache.get(texto);
  const buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(texto));
  const hex=[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");
  hashCache.set(texto,hex);return hex;
}
const hashCurto=s=>{let h1=0xdeadbeef,h2=0x41c6ce57;
  for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);
    h1=Math.imul(h1^c,2654435761);h2=Math.imul(h2^c,1597334677)}
  return(h2>>>0).toString(16)+(h1>>>0).toString(16)+":"+s.length};
const STATUS_ORC_BANCO={alteracao:"alteracao_solicitada"};
const STATUS_ORC_APP={alteracao_solicitada:"alteracao",expirado:"enviado"};
function achatarEstado(st,hashes){
  const linhas=new Map();const emp=syncEmpresaId;
  const por=(tabela,row)=>linhas.set(tabela+":"+row.id,{tabela,row});
  const cfg=st.config,whats=soDigitos(cfg.whatsEmpresa);
  por("empresas",{id:emp,nome:(cfg.empresa||"Minha empresa").trim(),cidade:cfg.cidade||null,
    whatsapp:whats.length>=10&&whats.length<=15?whats:null,pix_chave:cfg.pix||null,
    garantia_padrao_dias:Math.min(730,Math.max(0,cfg.garantiaPadrao||0))});
  st.clientes.forEach(c=>{const fone=soDigitos(c.fone);
    por("clientes",{id:c.id,empresa_id:emp,nome:c.nome.trim(),
      telefone_whatsapp:fone.length>=10&&fone.length<=15?fone:null,
      email:c.email||null,endereco:c.endereco||null,observacoes:c.observacoes||null})});
  st.equipamentos.forEach(e=>por("equipamentos",{id:e.id,empresa_id:emp,cliente_id:e.clienteId,
    descricao:e.descricao.trim(),marca:e.marca||null,modelo:e.modelo||null,
    numero_serie:e.numeroSerie||null,btus:e.btus||null,local_instalacao:e.local||null,
    proxima_limpeza_em:e.proximaLimpezaEm||null}));
  st.orcamentos.forEach(o=>{
    const expira=o.enviadoEm?addDias(o.enviadoEm,o.validadeDias):null;
    por("orcamentos",{id:o.id,empresa_id:emp,numero:o.numero||null,cliente_id:o.clienteId,
      equipamento_id:o.equipamentoId||null,servico_tipo:o.servico,descricao:o.descricao||null,
      status:STATUS_ORC_BANCO[o.status]||o.status,versao_atual:o.versao,
      validade_dias:Math.min(90,Math.max(1,o.validadeDias||7)),
      garantia_dias:Math.min(730,Math.max(0,o.garantiaDias||0)),
      enviado_em:tsDeData(o.enviadoEm),visualizado_em:tsDeData(o.visualizadoEm),
      decidido_em:tsDeData(o.decididoEm),expira_em:expira?tsDeData(expira,true):null,
      token_hash:hashes.get(o.id)||o._tokenHash||null,
      token_expira_em:expira?tsDeData(expira,true):null,
      token_revogado_em:tsDeData(o.tokenRevogadoEm)});
    o.versoes.forEach(v=>{
      const subtotal=v.itens.reduce((s,i)=>s+i.qtd*i.valorCent,0);
      por("orcamento_versoes",{id:v.id,empresa_id:emp,orcamento_id:o.id,versao:v.versao,
        subtotal_centavos:subtotal,desconto_centavos:Math.min(v.descontoCent||0,subtotal),
        total_centavos:Math.max(0,subtotal-(v.descontoCent||0)),
        fechada_em:tsDeData(v.fechadaEm)});
      v.itens.forEach((i,idx)=>por("orcamento_itens",{id:i.id,empresa_id:emp,versao_id:v.id,
        ordem:idx+1,descricao:i.desc.trim(),quantidade:Math.max(1,i.qtd||1),
        valor_unitario_centavos:Math.max(0,i.valorCent||0)}));
    });
    o.decisoes.forEach(d=>{const v=o.versoes.find(x=>x.versao===d.versao)
        ||o.versoes[o.versoes.length-1];if(!v)return;
      por("orcamento_decisoes",{id:d.id,empresa_id:emp,orcamento_id:o.id,versao_id:v.id,
        decisao:d.decisao,mensagem:d.mensagem||null})});
    o.historico.forEach(hx=>por("eventos",{id:hx.id,empresa_id:emp,
      entidade_tipo:"orcamento",entidade_id:o.id,acao:hx.texto,
      detalhes:{texto:hx.texto},ator_user_id:usuario?usuario.id:null,
      created_at:tsDeData(hx.data)}));
  });
  st.ordens.forEach(os=>{
    por("ordens_servico",{id:os.id,empresa_id:emp,numero:os.numero||null,
      orcamento_id:os.orcamentoId||null,
      orcamento_versao_id:(()=>{const oo=st.orcamentos.find(x=>x.id===os.orcamentoId);
        const v=oo&&(oo.versoes.find(x=>x.versao===oo.versao)||oo.versoes[oo.versoes.length-1]);
        return v?v.id:null})(),
      cliente_id:os.clienteId,equipamento_id:os.equipamentoId||null,
      retorno_de_os_id:os.retornoDeOsId||null,retorno_garantia:!!os.retornoGarantia,
      servico_tipo:os.servico,descricao:os.descricao||null,
      itens_snapshot:(os.itensSnapshot||[]).map(i=>({descricao:i.desc,quantidade:i.qtd,
        valor_unitario_centavos:i.valorCent,total_centavos:i.qtd*i.valorCent})),
      desconto_snapshot_centavos:os.descontoSnapshotCent||0,valor_centavos:os.valorCent||0,
      status:os.status,garantia_dias:Math.min(730,Math.max(0,os.garantiaDias||0)),
      garantia_ate:os.concluidaEm?addDias(os.concluidaEm,os.garantiaDias||0):null,
      vencimento:os.vencimento||null,peca_nota:os.pecaNota||null,
      concluida_em:tsDeData(os.concluidaEm),cancelada_em:tsDeData(os.canceladaEm),
      cancelamento_motivo:os.cancelamentoMotivo||null});
    if(os.agendamento){
      const[a,m,d]=os.agendamento.data.split("-").map(Number);
      const[ini,fim]=janelaMin(os.agendamento.janela)||[9*60,11*60];
      por("visitas",{id:os.agendamento.visitaId,empresa_id:emp,os_id:os.id,
        tecnico_user_id:null,
        inicio:new Date(a,m-1,d,Math.floor(ini/60),ini%60).toISOString(),
        fim:new Date(a,m-1,d,Math.floor(fim/60),fim%60).toISOString(),
        status:os.status==="concluida"?"realizada":os.status==="cancelada"?"cancelada":"agendada",
        observacoes:"tecnico:"+(os.agendamento.tecnico||"")});
    }
    const execucoes=[...os.execucoesAnteriores.map(a=>({ex:a.execucao,arquivada:true,concluidaEm:a.concluidaEm})),
      {ex:os.execucao,arquivada:false,concluidaEm:os.concluidaEm}];
    execucoes.forEach(({ex,arquivada,concluidaEm})=>{
      const temConteudo=Object.values(ex.checklist||{}).some(Boolean)
        ||Object.values(ex.checklistNA||{}).some(Boolean)||ex.fotoAntes||ex.fotoDepois
        ||ex.assinatura||ex.aceiteDigitado||ex.clienteAusente||(ex.observacoes||"").trim();
      if(!arquivada&&!temConteudo&&!["em_execucao","concluida"].includes(os.status))return;
      const motivo=(ex.ausenteMotivo||"").trim();
      por("execucoes",{id:ex.id,empresa_id:emp,os_id:os.id,tentativa:ex.tentativa||1,
        status:arquivada?"arquivada":os.status==="concluida"?"concluida":"em_andamento",
        iniciada_em:tsDeData(ex.iniciadaEm||os.agendamento?.data||hojeISO()),
        concluida_em:tsDeData(ex.concluidaEm||concluidaEm),
        observacoes:ex.observacoes||null,
        cliente_ausente:!!ex.clienteAusente&&motivo.length>=3,
        ausente_motivo:ex.clienteAusente?(motivo||null):null,
        aceite_tipo:ex.assinatura?"assinatura":ex.aceiteDigitado?"aceite_digitado"
          :ex.clienteAusente&&motivo.length>=3?"cliente_ausente":null,
        aceite_nome:ex.aceiteDigitado||null,
        aceite_em:tsDeData(ex.aceiteEm||ex.concluidaEm||concluidaEm),
        tecnico_user_id:ex._tecnicoUserId||null});
      const rotulos=ex.checklistRotulos||CHECKLISTS[os.servico]||CHECKLISTS["Manutenção preventiva"];
      rotulos.forEach((rotulo,i)=>{
        const estado=ex.checklistNA&&ex.checklistNA[i]?"nao_aplica"
          :ex.checklist&&ex.checklist[i]?"feito":"pendente";
        por("checklist_execucao",{id:ex.checklistIds[i],empresa_id:emp,execucao_id:ex.id,
          ordem:i+1,rotulo,estado,
          marcado_em:estado!=="pendente"?tsDeData((ex.checklistMarcadoEm||{})[i]||hojeISO()):null,
          marcado_por:estado!=="pendente"&&usuario?usuario.id:null});
      });
    });
    os.pagamentos.forEach(p=>por("pagamentos",{id:p.id,empresa_id:emp,os_id:os.id,
      valor_centavos:p.valorCent,forma:p.forma||"Pix",recebido_em:p.data||hojeISO(),
      estornado_em:p.estornado?tsDeData(p.estornadoEm||hojeISO()):null,
      estorno_motivo:p.estornado?(p.estornoMotivo||"Estornado pelo usuário"):null}));
    os.historico.forEach(hx=>por("eventos",{id:hx.id,empresa_id:emp,
      entidade_tipo:"os",entidade_id:os.id,acao:hx.texto,detalhes:{texto:hx.texto},
      ator_user_id:usuario?usuario.id:null,created_at:tsDeData(hx.data)}));
  });
  return linhas;
}
function montarEstado(dados,cache){
  const st=estadoVazio(dados.empresa?.nome||"");
  const local=lerConfigLocal(syncEmpresaId);
  st.config={empresa:dados.empresa?.nome||"",cidade:dados.empresa?.cidade||"",
    dono:local.dono||cache?.config?.dono||"",
    whatsEmpresa:dados.empresa?.whatsapp||"",pix:dados.empresa?.pix_chave||"",
    garantiaPadrao:dados.empresa?.garantia_padrao_dias??90,
    tecnicos:local.tecnicos?.length?local.tecnicos:(cache?.config?.tecnicos?.length?cache.config.tecnicos:["Você"]),
    exemplo:!!local.exemplo};
  st.clientes=dados.clientes.map(c=>({id:c.id,nome:c.nome,fone:c.telefone_whatsapp||"",
    endereco:c.endereco||"",email:c.email||"",observacoes:c.observacoes||""}));
  st.equipamentos=dados.equipamentos.map(e=>({id:e.id,clienteId:e.cliente_id,
    descricao:e.descricao,local:e.local_instalacao||"",marca:e.marca||"",modelo:e.modelo||"",
    numeroSerie:e.numero_serie||"",btus:e.btus??null,proximaLimpezaEm:e.proxima_limpeza_em||null}));
  const itensPorVersao=new Map(),versoesPorOrc=new Map(),decisoesPorOrc=new Map();
  dados.itens.slice().sort((a,b)=>a.ordem-b.ordem).forEach(i=>{
    if(!itensPorVersao.has(i.versao_id))itensPorVersao.set(i.versao_id,[]);
    itensPorVersao.get(i.versao_id).push({id:i.id,desc:i.descricao,qtd:i.quantidade,
      valorCent:Number(i.valor_unitario_centavos)})});
  dados.versoes.slice().sort((a,b)=>a.versao-b.versao).forEach(v=>{
    if(!versoesPorOrc.has(v.orcamento_id))versoesPorOrc.set(v.orcamento_id,[]);
    versoesPorOrc.get(v.orcamento_id).push({id:v.id,versao:v.versao,
      itens:itensPorVersao.get(v.id)||[],descontoCent:Number(v.desconto_centavos),
      totalCent:Number(v.total_centavos),criadoEm:dataDeTs(v.created_at)||hojeISO(),
      fechadaEm:dataDeTs(v.fechada_em)})});
  dados.decisoes.forEach(d=>{if(!decisoesPorOrc.has(d.orcamento_id))decisoesPorOrc.set(d.orcamento_id,[]);
    const versao=(versoesPorOrc.get(d.orcamento_id)||[]).find(v=>v.id===d.versao_id);
    decisoesPorOrc.get(d.orcamento_id).push({id:d.id,decisao:d.decisao,mensagem:d.mensagem,
      versao:versao?versao.versao:1,data:dataDeTs(d.created_at)})});
  const histPorEntidade=new Map();
  dados.eventos.slice().sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at)))
    .forEach(ev=>{const chave=ev.entidade_tipo+":"+ev.entidade_id;
      if(!histPorEntidade.has(chave))histPorEntidade.set(chave,[]);
      histPorEntidade.get(chave).push({id:ev.id,data:dataDeTs(ev.created_at)||hojeISO(),
        texto:ev.detalhes?.texto||ev.acao})});
  st.orcamentos=dados.orcamentos.map(o=>{
    const versoes=versoesPorOrc.get(o.id)||[];
    const atual=versoes.find(v=>v.versao===o.versao_atual)||versoes[versoes.length-1]
      ||{versao:o.versao_atual,itens:[],descontoCent:0};
    const decisoes=decisoesPorOrc.get(o.id)||[];
    const ultimaDecisao=decisoes[decisoes.length-1];
    return{id:o.id,numero:Number(o.numero),clienteId:o.cliente_id,
      equipamentoId:o.equipamento_id,servico:o.servico_tipo,descricao:o.descricao||"",
      itens:JSON.parse(JSON.stringify(atual.itens)),descontoCent:atual.descontoCent||0,
      status:STATUS_ORC_APP[o.status]||o.status,token:null,_tokenHash:o.token_hash||null,
      tokenRevogadoEm:dataDeTs(o.token_revogado_em),versao:o.versao_atual,versoes,
      validadeDias:o.validade_dias,garantiaDias:o.garantia_dias,
      criadoEm:dataDeTs(o.created_at)||hojeISO(),enviadoEm:dataDeTs(o.enviado_em),
      visualizadoEm:dataDeTs(o.visualizado_em),decididoEm:dataDeTs(o.decidido_em),
      alteracaoTexto:o.status==="alteracao_solicitada"?ultimaDecisao?.mensagem||null:null,
      recusaMotivo:o.status==="recusado"?ultimaDecisao?.mensagem||null:null,
      decisoes,historico:histPorEntidade.get("orcamento:"+o.id)||[]}});
  const visitasPorOs=new Map(),execPorOs=new Map(),checkPorExec=new Map(),
    pagPorOs=new Map(),anexosPorExec=new Map();
  dados.visitas.forEach(v=>{const atual=visitasPorOs.get(v.os_id);
    if(!atual||String(v.inicio)>String(atual.inicio))visitasPorOs.set(v.os_id,v)});
  dados.execucoes.slice().sort((a,b)=>a.tentativa-b.tentativa).forEach(ex=>{
    if(!execPorOs.has(ex.os_id))execPorOs.set(ex.os_id,[]);
    execPorOs.get(ex.os_id).push(ex)});
  dados.checklist.slice().sort((a,b)=>a.ordem-b.ordem).forEach(c=>{
    if(!checkPorExec.has(c.execucao_id))checkPorExec.set(c.execucao_id,[]);
    checkPorExec.get(c.execucao_id).push(c)});
  dados.pagamentos.forEach(p=>{if(!pagPorOs.has(p.os_id))pagPorOs.set(p.os_id,[]);
    pagPorOs.get(p.os_id).push({id:p.id,valorCent:Number(p.valor_centavos),forma:p.forma,
      data:p.recebido_em,estornado:!!p.estornado_em,estornadoEm:dataDeTs(p.estornado_em),
      estornoMotivo:p.estorno_motivo})});
  dados.anexos.forEach(a=>{if(!a.execucao_id)return;
    if(!anexosPorExec.has(a.execucao_id))anexosPorExec.set(a.execucao_id,[]);
    anexosPorExec.get(a.execucao_id).push(a)});
  const montarExecucao=row=>{
    const ex=execVazia(row.tentativa);ex.id=row.id;
    ex.observacoes=row.observacoes||"";
    ex.clienteAusente=!!row.cliente_ausente||!!row.ausente_motivo;
    ex.ausenteMotivo=row.ausente_motivo||"";
    ex.aceiteDigitado=row.aceite_tipo==="aceite_digitado"?row.aceite_nome||null:null;
    ex.iniciadaEm=dataDeTs(row.iniciada_em);ex.concluidaEm=dataDeTs(row.concluida_em);
    ex.aceiteEm=dataDeTs(row.aceite_em);ex._tecnicoUserId=row.tecnico_user_id||null;
    const checks=checkPorExec.get(row.id)||[];
    if(checks.length){ex.checklistRotulos=checks.map(c=>c.rotulo);
      checks.forEach((c,i)=>{ex.checklistIds[i]=c.id;
        ex.checklist[i]=c.estado==="feito";ex.checklistNA[i]=c.estado==="nao_aplica";
        if(c.marcado_em)ex.checklistMarcadoEm[i]=dataDeTs(c.marcado_em)})}
    (anexosPorExec.get(row.id)||[]).forEach(a=>{
      const campo=a.tipo==="foto_antes"?"fotoAntes":a.tipo==="foto_depois"?"fotoDepois"
        :a.tipo==="assinatura"?"assinatura":null;
      if(campo)ex[campo+"Anexo"]={id:a.id,path:a.storage_path,mime:a.mime_type,
        tamanho:Number(a.tamanho_bytes),hash:null}});
    return ex;
  };
  st.ordens=dados.ordens.map(os=>{
    const visita=visitasPorOs.get(os.id);
    let agendamento=null;
    if(visita){const ini=new Date(visita.inicio),fim=new Date(visita.fim);
      const fmtH=d=>String(d.getHours()).padStart(2,"0")+"h"
        +(d.getMinutes()?String(d.getMinutes()).padStart(2,"0"):"");
      agendamento={data:dataDeTs(visita.inicio),janela:fmtH(ini)+"–"+fmtH(fim),
        tecnico:String(visita.observacoes||"").startsWith("tecnico:")
          ?String(visita.observacoes).slice(8):"Você",visitaId:visita.id}}
    const execs=execPorOs.get(os.id)||[];
    const arquivadas=execs.filter(e=>e.status==="arquivada");
    const atualRow=execs.filter(e=>e.status!=="arquivada").pop()||execs[execs.length-1];
    return{id:os.id,numero:Number(os.numero),orcamentoId:os.orcamento_id,
      clienteId:os.cliente_id,equipamentoId:os.equipamento_id,servico:os.servico_tipo,
      descricao:os.descricao||"",valorCent:Number(os.valor_centavos),status:os.status,
      agendamento,pagamentos:pagPorOs.get(os.id)||[],vencimento:os.vencimento,
      garantiaDias:os.garantia_dias,concluidaEm:dataDeTs(os.concluida_em),
      canceladaEm:dataDeTs(os.cancelada_em),cancelamentoMotivo:os.cancelamento_motivo,
      pecaNota:os.peca_nota,retornoGarantia:!!os.retorno_garantia,
      retornoDeOsId:os.retorno_de_os_id,
      itensSnapshot:(os.itens_snapshot||[]).map(i=>({id:novoId(),
        desc:i.descricao??i.desc,qtd:i.quantidade??i.qtd,
        valorCent:Number(i.valor_unitario_centavos??i.valorCent)})),
      descontoSnapshotCent:Number(os.desconto_snapshot_centavos||0),
      execucao:atualRow&&atualRow.status!=="arquivada"?montarExecucao(atualRow)
        :execVazia(arquivadas.length+1),
      execucoesAnteriores:arquivadas.map(row=>({arquivadaEm:dataDeTs(row.updated_at),
        concluidaEm:dataDeTs(row.concluida_em),execucao:montarExecucao(row)})),
      historico:histPorEntidade.get("os:"+os.id)||[]}});
  const maxOrc=st.orcamentos.reduce((m,o)=>Math.max(m,o.numero||0),0);
  const maxOs=st.ordens.reduce((m,o)=>Math.max(m,o.numero||0),0);
  st.seqOrc=Math.max(Number(dados.contador?.proximo_orcamento||1),maxOrc+1);
  st.seqOs=Math.max(Number(dados.contador?.proximo_os||1),maxOs+1);
  return normalizarEstado(st);
}
/* ---------- REST + sync ---------- */
function erroSync(status,dados){
  const codigo=String(dados?.code||"");
  let msg="Não consegui salvar no banco agora. Suas alterações estão neste aparelho e vou tentar de novo.";
  if(status===401)msg="Sua sessão expirou. Entre de novo pra salvar no banco.";
  else if(status===403||codigo==="42501")msg="Seu papel nesta empresa não permite salvar isso. Fale com o dono da empresa.";
  else if(codigo==="23P01")msg="Conflito de agenda no banco: esse técnico já tem visita nesse horário.";
  else if(codigo==="23505")msg="Já existe um registro igual no banco (número ou dado duplicado). Atualize a página e confira.";
  else if(codigo==="23503")msg="Um registro ligado a outro foi removido. Atualize a página e confira.";
  else if(codigo==="23514"||status===400||status===422)msg="Algum dado não passou na conferência do banco. Confira os campos e tente de novo.";
  const e=new Error(msg);e.status=status;e.codigo=codigo;return e;
}
async function rest(tabela,metodo,query,body,prefer){
  const r=await sbFetch("/rest/v1/"+tabela+(query||""),{method:metodo,body,
    headers:prefer?{Prefer:prefer}:undefined});
  if(!r.ok)throw erroSync(r.status,r.dados);
  return r.dados;
}
async function buscarTabela(tabela){
  const linhas=[];let offset=0;
  while(true){
    const r=await sbFetch("/rest/v1/"+tabela+"?empresa_id=eq."+encodeURIComponent(syncEmpresaId)
      +"&select=*&order=created_at.asc&limit=1000&offset="+offset);
    if(!r.ok)throw erroSync(r.status,r.dados);
    const pagina=Array.isArray(r.dados)?r.dados:[];
    linhas.push(...pagina);
    if(pagina.length<1000)break;
    offset+=1000;
  }
  return linhas;
}
async function buscarTudo(){
  const[empresa,contador,clientes,equipamentos,orcamentos,versoes,itens,decisoes,
    ordens,visitas,execucoes,checklist,pagamentos,anexos,eventos]=await Promise.all([
    sbFetch("/rest/v1/empresas?id=eq."+encodeURIComponent(syncEmpresaId)+"&select=*")
      .then(r=>{if(!r.ok)throw erroSync(r.status,r.dados);return r.dados?.[0]||null}),
    sbFetch("/rest/v1/empresa_contadores?empresa_id=eq."+encodeURIComponent(syncEmpresaId)+"&select=*")
      .then(r=>{if(!r.ok)throw erroSync(r.status,r.dados);return r.dados?.[0]||null}),
    buscarTabela("clientes"),buscarTabela("equipamentos"),buscarTabela("orcamentos"),
    buscarTabela("orcamento_versoes"),buscarTabela("orcamento_itens"),
    buscarTabela("orcamento_decisoes"),buscarTabela("ordens_servico"),
    buscarTabela("visitas"),buscarTabela("execucoes"),buscarTabela("checklist_execucao"),
    buscarTabela("pagamentos"),buscarTabela("anexos"),buscarTabela("eventos")]);
  return{empresa,contador,clientes,equipamentos,orcamentos,versoes,itens,decisoes,
    ordens,visitas,execucoes,checklist,pagamentos,anexos,eventos};
}
function setSyncEstado(estado,msg){
  syncEstado=estado;syncErroMsg=msg||"";
  const el=document.querySelector("#sync-status");
  if(el){el.textContent=estado==="salvando"?"Salvando…":estado==="salvo"?"Salvo"
      :estado==="erro"?"Erro ao salvar — tocar pra tentar de novo":"";
    el.className="sync-status "+estado;el.hidden=!estado}
}
function agendarSync(){
  if(!syncEmpresaId||stateEmpresaId!==syncEmpresaId||!sessao||!usuario)return;
  if(syncTimer)clearTimeout(syncTimer);
  setSyncEstado("salvando");
  syncTimer=setTimeout(()=>{syncTimer=null;sincronizarAgora().catch(()=>{})},800);
}
const ORDEM_TABELAS=["empresas","clientes","equipamentos","orcamentos","orcamento_versoes",
  "orcamento_itens","orcamento_decisoes","ordens_servico","visitas","execucoes",
  "checklist_execucao","pagamentos","eventos"];
const SEM_DELETE=new Set(["orcamento_decisoes","eventos","pagamentos","empresas"]);
const igualRow=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function payloadRow(tabela,row,insert){
  const p={...row};
  if(insert&&(tabela==="orcamentos"||tabela==="ordens_servico"))delete p.numero;
  if(!insert)delete p.numero;
  if(tabela==="orcamento_versoes"&&insert)p.fechada_em=null;
  return p;
}
async function sincronizarAgora(){
  if(!syncEmpresaId||stateEmpresaId!==syncEmpresaId||!sessao||!usuario)return false;
  if(syncRodando){syncPendente=true;return false}
  syncRodando=true;setSyncEstado("salvando");
  try{
    normalizarEstado(state);
    const hashes=new Map();
    await Promise.all(state.orcamentos.filter(o=>o.token)
      .map(async o=>hashes.set(o.id,await sha256Hex(o.token))));
    const atual=achatarEstado(state,hashes);
    const versaoFechadaSnapshot=new Set();
    syncSnapshot.forEach(({tabela,row})=>{
      if(tabela==="orcamento_versoes"&&row.fechada_em)versaoFechadaSnapshot.add(row.id)});
    /* inserts em lote por tabela, na ordem de dependência */
    for(const tabela of ORDEM_TABELAS){
      const novos=[...atual.values()].filter(({tabela:t,row})=>t===tabela
        &&!syncSnapshot.has(tabela+":"+row.id));
      const inseriveis=novos.filter(({row})=>!(tabela==="orcamento_itens"
        &&versaoFechadaSnapshot.has(row.versao_id)));
      if(tabela==="empresas"||!inseriveis.length)continue;
      inseriveis.sort((a,b)=>(a.row.numero||0)-(b.row.numero||0));
      let retorno;
      try{
        retorno=await rest(tabela,"POST","",inseriveis.map(({row})=>payloadRow(tabela,row,true)),
          "return=representation");
      }catch(e){
        if(e.status!==409||!["orcamentos","ordens_servico"].includes(tabela))throw e;
        /* conflito de número: número é do trigger; tenta de novo sem número */
        retorno=await rest(tabela,"POST","",inseriveis.map(({row})=>payloadRow(tabela,row,true)),
          "return=representation");
      }
      const porId=new Map((Array.isArray(retorno)?retorno:[]).map(r=>[r.id,r]));
      inseriveis.forEach(({row})=>{
        const salvo=porId.get(row.id);
        const final={...row};
        if(salvo&&salvo.numero!=null){
          final.numero=Number(salvo.numero);
          const alvo=tabela==="orcamentos"?state.orcamentos.find(o=>o.id===row.id)
            :tabela==="ordens_servico"?state.ordens.find(o=>o.id===row.id):null;
          if(alvo){alvo.numero=final.numero;
            if(tabela==="orcamentos")state.seqOrc=Math.max(state.seqOrc,final.numero+1);
            else state.seqOs=Math.max(state.seqOs,final.numero+1)}
        }
        if(tabela==="orcamento_versoes")final.fechada_em=null;
        syncSnapshot.set(tabela+":"+row.id,{tabela,row:final});
      });
    }
    /* updates (versão fechada é imutável: não tenta alterar) */
    for(const tabela of ORDEM_TABELAS){
      for(const{tabela:t,row}of atual.values()){
        if(t!==tabela)continue;
        const antes=syncSnapshot.get(tabela+":"+row.id);
        if(!antes||igualRow(antes.row,row))continue;
        if(tabela==="eventos"||tabela==="orcamento_decisoes")continue; /* append-only */
        if(tabela==="orcamento_versoes"&&antes.row.fechada_em)continue;
        if(tabela==="orcamento_itens"&&versaoFechadaSnapshot.has(row.versao_id))continue;
        const filtro=tabela==="empresas"
          ?"?id=eq."+encodeURIComponent(row.id)
          :"?id=eq."+encodeURIComponent(row.id)+"&empresa_id=eq."+encodeURIComponent(syncEmpresaId);
        const retorno=await rest(tabela,"PATCH",filtro,payloadRow(tabela,row,false),
          "return=representation");
        if(Array.isArray(retorno)&&!retorno.length)
          throw erroSync(403,{code:"42501"});
        syncSnapshot.set(tabela+":"+row.id,{tabela,row:{...row}});
      }
    }
    /* deletes na ordem inversa; append-only não apaga (decisões/eventos/
       pagamentos: desfazer local não apaga do banco, volta no próximo load) */
    for(const tabela of[...ORDEM_TABELAS].reverse()){
      if(SEM_DELETE.has(tabela))continue;
      for(const[chave,{tabela:t,row}]of[...syncSnapshot.entries()]){
        if(t!==tabela||atual.has(chave))continue;
        if(tabela==="orcamento_versoes"&&row.fechada_em)continue;
        if(tabela==="orcamento_itens"&&versaoFechadaSnapshot.has(row.versao_id))continue;
        const retornoDel=await rest(tabela,"DELETE","?id=eq."+encodeURIComponent(row.id)
          +"&empresa_id=eq."+encodeURIComponent(syncEmpresaId),undefined,"return=representation");
        if(Array.isArray(retornoDel)&&!retornoDel.length)throw erroSync(403,{code:"42501"});
        syncSnapshot.delete(chave);
      }
    }
    await sincronizarAnexos();
    persistirSnapshot();salvarCache();
    setSyncEstado("salvo");avisouSyncErro=false;
    if(syncPendente){syncPendente=false;syncRodando=false;return sincronizarAgora()}
    return true;
  }catch(e){
    persistirSnapshot();salvarCache();
    const msg=e instanceof TypeError
      ?"Sem conexão: alterações salvas neste aparelho, sobem quando a internet voltar."
      :(e.message||"Não consegui salvar no banco agora.");
    setSyncEstado("erro",msg);
    if(!avisouSyncErro){avisouSyncErro=true;toast(msg)}
    return false;
  }finally{syncRodando=false}
}
/* Fotos/assinatura: Storage privado os-anexos + linha em anexos.
   Se não subir, indicador mostra erro e tenta de novo — nunca some calado. */
function anexosDesejados(){
  const lista=[];
  state.ordens.forEach(os=>{
    const execs=[...os.execucoesAnteriores.map(a=>a.execucao),os.execucao];
    execs.forEach(ex=>{
      [["fotoAntes","foto_antes"],["fotoDepois","foto_depois"],["assinatura","assinatura"]]
        .forEach(([campo,tipo])=>{
          const valor=ex[campo],meta=ex[campo+"Anexo"];
          if(!valor)return;
          if(typeof valor==="string"&&valor.startsWith("data:")){
            const hash=hashCurto(valor);
            if(meta&&meta.hash===hash){lista.push({ex,campo,tipo,osId:os.id,meta,valor:null});return}
            const mime=valor.slice(5,valor.indexOf(";"))||"image/jpeg";
            const ext=mime==="image/png"?"png":mime==="image/webp"?"webp":"jpg";
            const id=novoId();
            const novoMeta={id,path:syncEmpresaId+"/"+os.id+"/"+tipo+"-"+id+"."+ext,
              mime,tamanho:Math.floor(valor.length*3/4),hash,pendente:true};
            lista.push({ex,campo,tipo,osId:os.id,meta:novoMeta,valor,metaAnterior:meta});
          }else if(meta){
            lista.push({ex,campo,tipo,osId:os.id,meta,valor:null});
          }
        });
    });
  });
  return lista;
}
async function sincronizarAnexos(){
  const desejados=anexosDesejados();
  const idsDesejados=new Set(desejados.map(d=>d.meta.id));
  /* remove anexos que saíram do state (foto trocada/limpa/reabertura) */
  for(const[chave,{tabela,row}]of[...syncSnapshot.entries()]){
    if(tabela!=="anexos"||idsDesejados.has(row.id))continue;
    await rest("anexos","DELETE","?id=eq."+encodeURIComponent(row.id)
      +"&empresa_id=eq."+encodeURIComponent(syncEmpresaId),undefined,"return=representation");
    await sbFetch("/storage/v1/object/os-anexos",{method:"DELETE",
      body:{prefixes:[row.storage_path]}}).catch(()=>{});
    syncSnapshot.delete(chave);
  }
  for(const d of desejados){
    const chave="anexos:"+d.meta.id;
    if(syncSnapshot.has(chave)&&!d.valor)continue;
    if(d.valor){
      /* decodifica na mão: fetch(data:) é barrado pelo CSP connect-src */
      const base64=d.valor.slice(d.valor.indexOf(",")+1);
      const binario=atob(base64),bytes=new Uint8Array(binario.length);
      for(let i=0;i<binario.length;i++)bytes[i]=binario.charCodeAt(i);
      const blob=new Blob([bytes],{type:d.meta.mime});
      const up=await sbFetch("/storage/v1/object/os-anexos/"+d.meta.path,
        {method:"POST",bodyRaw:blob,contentType:d.meta.mime,
         headers:{"x-upsert":"true"}});
      if(!up.ok)throw new Error("Foto/assinatura ainda não subiu pro banco. Ela está neste aparelho — toque no aviso de erro pra tentar de novo.");
      d.meta.tamanho=blob.size;
    }
    if(!syncSnapshot.has(chave)){
      const row={id:d.meta.id,empresa_id:syncEmpresaId,os_id:d.osId,execucao_id:d.ex.id,
        orcamento_id:null,tipo:d.tipo,storage_bucket:"os-anexos",
        storage_path:d.meta.path,mime_type:d.meta.mime,tamanho_bytes:d.meta.tamanho};
      await rest("anexos","POST","",row,"return=representation");
      syncSnapshot.set(chave,{tabela:"anexos",row});
    }
    delete d.meta.pendente;
    d.ex[d.campo+"Anexo"]=d.meta;
  }
}
async function assinarAnexos(st){
  const metas=[];
  st.ordens.forEach(os=>[...os.execucoesAnteriores.map(a=>a.execucao),os.execucao]
    .forEach(ex=>["fotoAntes","fotoDepois","assinatura"].forEach(campo=>{
      if(ex[campo+"Anexo"]?.path)metas.push({ex,campo,path:ex[campo+"Anexo"].path})})));
  if(!metas.length)return;
  try{
    const r=await sbFetch("/storage/v1/object/sign/os-anexos",{method:"POST",
      body:{expiresIn:3600,paths:metas.map(m=>m.path)}});
    if(!r.ok||!Array.isArray(r.dados))throw new Error("sign");
    const porPath=new Map(r.dados.map(x=>[x.path,x.signedURL]));
    metas.forEach(m=>{const assinada=porPath.get(m.path);
      if(assinada)m.ex[m.campo]=SB.SUPABASE_URL+"/storage/v1"+assinada});
  }catch(_){
    avisoDados="Não consegui carregar as fotos do banco agora. Elas continuam guardadas lá — atualize a página.";
  }
}
async function carregarDadosEmpresa(empresaNome){
  syncEmpresaId=usuario.empresaId;stateEmpresaId=syncEmpresaId;
  lsChave=chaveCache(syncEmpresaId);
  recuperouBackup=false;avisoDados=null;
  const{st:cache,chaveLegada}=lerCache(syncEmpresaId,usuario.id);
  const snapshotPersistido=lerSnapshotPersistido(syncEmpresaId);
  const cacheTemDados=cache&&(cache.clientes.length||cache.orcamentos.length||cache.ordens.length);
  let dados;
  try{dados=await buscarTudo()}
  catch(e){
    state=cache||estadoVazio(empresaNome);
    if(!cache&&empresaNome)state.config.empresa=empresaNome;
    syncSnapshot=snapshotPersistido||new Map();
    salvarCache();
    setSyncEstado("erro",e instanceof TypeError
      ?"Sem conexão: mostrando os dados deste aparelho."
      :"Não consegui carregar os dados do banco agora. Mostrando o que está neste aparelho.");
    toast(syncErroMsg);
    return;
  }
  const bancoVazio=!dados.clientes.length&&!dados.orcamentos.length&&!dados.ordens.length;
  if(bancoVazio&&cacheTemDados){
    /* migração do aparelho: dados reais locais sobem pro banco vazio */
    state=remapearIds(cache);
    if(dados.empresa?.nome)state.config.empresa=dados.empresa.nome;
    syncSnapshot=new Map();
    salvarCache();salvarConfigLocal();
    await sincronizarAgora();
    if(chaveLegada)try{localStorage.removeItem(chaveLegada)}catch(_){ }
    return;
  }
  if(cacheTemDados&&snapshotPersistido){
    /* pendência offline: sincroniza o diff antes de recarregar do banco */
    state=cache;syncSnapshot=snapshotPersistido;
    const ok=await sincronizarAgora();
    if(!ok)return; /* preserva o local; indicador já avisou */
    try{dados=await buscarTudo()}catch(_){return}
  }else if(cacheTemDados&&!bancoVazio){
    try{localStorage.setItem(lsChave+"-backup-antes-banco",JSON.stringify(cache))}catch(_){ }
    avisoDados="Havia dados só neste aparelho e o banco já tinha dados da empresa: mostrei os do banco e guardei uma cópia local de backup.";
  }
  const cacheParaTokens=cache;
  state=montarEstado(dados,cache);
  /* token cru só existe neste aparelho: reaproveita se o hash bater */
  if(cacheParaTokens){
    const hashesCache=new Map();
    await Promise.all(cacheParaTokens.orcamentos.filter(o=>o.token)
      .map(async o=>hashesCache.set(await sha256Hex(o.token),o.token)));
    state.orcamentos.forEach(o=>{
      if(o._tokenHash&&hashesCache.has(o._tokenHash))o.token=hashesCache.get(o._tokenHash)});
  }
  await assinarAnexos(state);
  const hashes=new Map();
  await Promise.all(state.orcamentos.filter(o=>o.token)
    .map(async o=>hashes.set(o.id,await sha256Hex(o.token))));
  syncSnapshot=achatarEstado(state,hashes);
  /* anexos existentes entram no snapshot pra não re-subir nem apagar */
  dados.anexos.forEach(a=>syncSnapshot.set("anexos:"+a.id,{tabela:"anexos",row:{
    id:a.id,empresa_id:a.empresa_id,os_id:a.os_id,execucao_id:a.execucao_id,
    orcamento_id:a.orcamento_id,tipo:a.tipo,storage_bucket:a.storage_bucket,
    storage_path:a.storage_path,mime_type:a.mime_type,tamanho_bytes:Number(a.tamanho_bytes)}}));
  if(limparSeedAntigo(state)){
    limpouSeed=true;
    salvarCache();persistirSnapshot();
    agendarSync(); /* apaga o seed intocado do banco via diff */
  }else{
    persistirSnapshot();salvarCache();
    setSyncEstado("");
  }
  salvarConfigLocal();
  if(chaveLegada)try{localStorage.removeItem(chaveLegada)}catch(_){ }
}
function ativarCacheOffline(empresaId,empresaNome){
  syncEmpresaId=empresaId;stateEmpresaId=empresaId;
  lsChave=chaveCache(empresaId);
  const{st:cache}=lerCache(empresaId,usuario?.id);
  state=cache||estadoVazio(empresaNome);
  syncSnapshot=lerSnapshotPersistido(empresaId)||new Map();
  salvarCache();
  setSyncEstado("erro","Sem conexão: mostrando os dados deste aparelho.");
}
const cliente=id=>state.clientes.find(c=>c.id===id);
const equip=id=>state.equipamentos.find(e=>e.id===id);
const orcById=id=>state.orcamentos.find(o=>o.id===id);
const osById=id=>state.ordens.find(o=>o.id===id);
const totalOrc=o=>Math.max(0,o.itens.reduce((s,i)=>s+i.qtd*i.valorCent,0)-(o.descontoCent||0));
const pagoOs=os=>os.pagamentos.filter(p=>!p.estornado).reduce((s,p)=>s+p.valorCent,0);
const saldoOs=os=>Math.max(0,os.valorCent-pagoOs(os));
/* dívida real: só OS concluída (ou vencida) com saldo. Orçamento e serviço futuro não são dívida. */
const ehDivida=os=>os.status!=="cancelada"&&saldoOs(os)>0&&(os.status==="concluida"||(os.vencimento&&os.vencimento<hojeISO()));
const expiraEm=o=>o.enviadoEm?addDias(o.enviadoEm,o.validadeDias):null;
const orcExpirado=o=>["enviado","visualizado"].includes(o.status)&&expiraEm(o)&&expiraEm(o)<hojeISO();
const statusOrc=o=>orcExpirado(o)?"expirado":o.status;
const aguardandoOrc=o=>["enviado","visualizado"].includes(o.status)&&!orcExpirado(o);
const chipOrc=o=>chip(STATUS_ORC,statusOrc(o));
const janelaMin=j=>{const m=String(j||"").match(/(\d{1,2})h(?:(\d{2}))?\s*[–-]\s*(\d{1,2})h(?:(\d{2}))?/);
  return m?[+m[1]*60+(+m[2]||0),+m[3]*60+(+m[4]||0)]:null};
const initials=n=>n.split(/\s+/).filter(Boolean).slice(0,2).map(p=>p[0]).join("").toUpperCase();
function registrar(obj,texto){obj.historico.push({id:novoId(),data:hojeISO(),texto})}

/* ---------------- tema ---------------- */
function temaAtual(){
  const t=document.documentElement.dataset.theme;
  if(t==="light"||t==="dark")return t;
  return matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";
}
function alternarTema(){
  const novo=temaAtual()==="dark"?"light":"dark";
  document.documentElement.dataset.theme=novo;
  try{localStorage.setItem("climasul-tema",novo)}catch(e){}
  render();
}

/* ---------------- modal / toast com desfazer ---------------- */
let modalCleanup=null,modalOnClose=null;
function fecharModal(){if(modalCleanup)modalCleanup();modalCleanup=null;$("#modal-root").innerHTML="";if(modalOnClose){const f=modalOnClose;modalOnClose=null;f()}}
function abrirModal(html){
  fecharModal();
  const root=$("#modal-root");
  root.innerHTML=`<div class="modal-back"><div class="modal" role="dialog" aria-modal="true" aria-label="Janela de confirmação">${html}</div></div>`;
  const back=$(".modal-back",root),box=$(".modal",root);
  const antes=document.activeElement;
  const focaveis=()=>$$("button,input,select,textarea,a[href]",box).filter(el=>!el.disabled);
  const onKey=e=>{
    if(e.key==="Escape"){e.preventDefault();fecharModal()}
    if(e.key==="Tab"){const f=focaveis();if(!f.length)return;
      const first=f[0],last=f[f.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}
  };
  back.addEventListener("mousedown",e=>{if(e.target===back)fecharModal()});
  document.addEventListener("keydown",onKey);
  modalCleanup=()=>{document.removeEventListener("keydown",onKey);
    if(antes&&antes.focus)antes.focus()};
  const f=focaveis();(f.find(el=>el.tagName==="INPUT"||el.tagName==="TEXTAREA")||f[0])?.focus();
  return box;
}
function confirmar({titulo,texto,confirmarLabel="Confirmar",perigo=false,campo=null}){
  return new Promise(resolve=>{
    let resolvido=false;const fim=v=>{if(!resolvido){resolvido=true;resolve(v)}};
    const box=abrirModal(`
      <h2>${esc(titulo)}</h2>
      ${texto?`<p class="muted">${esc(texto)}</p>`:""}
      ${campo?`<div class="field"><label for="modal-campo">${esc(campo.label)}</label>
        ${campo.tipo==="textarea"
          ?`<textarea id="modal-campo" placeholder="${esc(campo.placeholder||"")}"></textarea>`
          :`<input id="modal-campo" inputmode="${esc(campo.inputmode||"text")}" placeholder="${esc(campo.placeholder||"")}" value="${esc(campo.valor||"")}">`}
        ${campo.hint?`<span class="hint">${esc(campo.hint)}</span>`:""}
        <span class="error" id="modal-erro" hidden></span></div>`:""}
      <div class="row" style="justify-content:flex-end">
        <button class="btn ghost" data-act="cancelar">Voltar</button>
        <button class="btn ${perigo?"danger-solid":""}" data-act="ok">${esc(confirmarLabel)}</button>
      </div>`);
    modalOnClose=()=>fim(null); /* depois de abrir: fecharModal da abertura não resolve */
    $("[data-act=cancelar]",box).onclick=()=>{fecharModal()};
    $("[data-act=ok]",box).onclick=()=>{
      let valor=true;
      if(campo){valor=$("#modal-campo",box).value.trim();
        if(campo.obrigatorio&&!valor){const e=$("#modal-erro",box);
          e.textContent=campo.erro||"Preencha este campo.";e.hidden=false;$("#modal-campo",box).focus();return}
        if(campo.validar){const erro=campo.validar(valor);
          if(erro){const e=$("#modal-erro",box);e.textContent=erro;e.hidden=false;return}}}
      modalOnClose=null;fecharModal();fim(valor);
    };
  });
}
function toast(msg,desfazer){
  const root=$("#toast-root");
  const el=document.createElement("div");el.className="toast";
  const span=document.createElement("span");span.textContent=msg;span.style.flex="1";
  el.appendChild(span);
  let timer=setTimeout(()=>el.remove(),desfazer?9000:4500);
  if(desfazer){const b=document.createElement("button");b.textContent="Desfazer";
    b.onclick=()=>{clearTimeout(timer);desfazer();el.remove()};el.appendChild(b)}
  while(root.children.length>=2)root.firstChild.remove();
  root.appendChild(el);
}
const snapshot=()=>JSON.stringify(state);
function restaurar(snap){state=JSON.parse(snap);save();render()}
/* desfazer pontual: só desfaz se nada mudou depois da ação (não apaga ação nova) */
function toastDesfazer(msg,antes){
  const depois=snapshot();
  toast(msg,()=>{if(snapshot()!==depois){toast("Outra alteração foi feita depois — desfazer cancelado pra não apagar nada.");return}
    restaurar(antes);toast("Desfeito.")});
}

/* ---------------- shell ---------------- */
const NAV=[
  ["hoje","Hoje","hoje"],["orcamentos","Orçamentos","orc"],["ordens","Ordens de serviço","os"],
  ["agenda","Agenda","agenda"],["clientes","Clientes","clientes"],
  ["financeiro","Financeiro","fin"],["config","Configurações","config"]
];
function shell(conteudo,rotaAtual){
  const aguardando=state.orcamentos.filter(aguardandoOrc).length;
  const cfg=state.config;
  return `<div class="shell">
  <aside class="sidebar">
    <div class="logo"><div class="logo-mark">${icons.floco}</div>
      <div><b>${esc(cfg.empresa)}</b><span>${esc(cfg.cidade)}</span></div></div>
    <nav aria-label="Principal">
    ${NAV.map(([rota,label,ic])=>`<a class="nav-item ${rotaAtual===rota?"active":""}" ${rotaAtual===rota?'aria-current="page"':""} href="#/${rota}">${icons[ic]}${label}
      ${rota==="orcamentos"&&aguardando?`<span class="nav-badge" aria-label="${aguardando} aguardando aprovação">${aguardando}</span>`:""}</a>`).join("")}
    </nav>
    <div class="sidebar-foot"><div class="user-chip"><div class="avatar">${esc(initials(usuario?usuario.empresaNome||cfg.empresa:cfg.dono))}</div>
      <div class="user-meta"><b class="small">${esc(usuario?usuario.empresaNome||cfg.empresa:cfg.empresa)}</b>
      <div class="faint small">${esc(usuario?usuario.email:"")}</div></div></div>
      <button class="btn ghost sm sair-btn" id="btn-sair" type="button">Sair</button></div>
  </aside>
  <div class="main">
    <header class="topbar">
      <form class="search" id="busca-form" role="search">${icons.busca}
        <input id="busca" type="search" placeholder="Buscar cliente, OS ou orçamento…" aria-label="Buscar" enterkeyhint="search"></form>
      <div class="spacer"></div>
      <button type="button" id="sync-status" class="sync-status ${syncEstado}" ${syncEstado?"":"hidden"}
        title="${esc(syncErroMsg)}" aria-live="polite">${syncEstado==="salvando"?"Salvando…":syncEstado==="salvo"?"Salvo":syncEstado==="erro"?"Erro ao salvar — tocar pra tentar de novo":""}</button>
      <button class="icon-btn" id="btn-tema" aria-label="Alternar tema claro/escuro" aria-pressed="${temaAtual()==="dark"}">${temaAtual()==="dark"?icons.sol:icons.lua}</button>
      <a class="btn" href="#/novo-orcamento">+ <span class="btn-label">Novo orçamento</span></a>
    </header>
    <main class="screen">${persistErro?`<div class="notice warn" role="alert">${esc(persistErro)}</div>`:""}${recuperouBackup?`<div class="notice warn" role="alert">Dados salvos neste aparelho estavam corrompidos: guardei uma cópia de backup neste navegador.</div>`:""}${limpouSeed?`<div class="notice info" role="status">Removi os dados fictícios de demonstração que estavam na sua conta. Sua empresa começa vazia, do seu jeito.</div>`:""}${avisoDados?`<div class="notice warn" role="alert">${esc(avisoDados)}</div>`:""}${cfg.exemplo?`<div class="notice info" role="status"><b>Dados de exemplo fictícios</b> (marcados “(exemplo)”) só pra conhecer o sistema — não são clientes de verdade.</div>`:""}${conteudo}</main>
  </div>
  <nav class="bottomnav" aria-label="Principal">
    ${[["hoje","Hoje","hoje"],["orcamentos","Orçamentos","orc"],["ordens","Ordens","os"],["agenda","Agenda","agenda"]]
      .map(([rota,label,ic])=>`<a href="#/${rota}" class="${rotaAtual===rota?"active":""}" ${rotaAtual===rota?'aria-current="page"':""}>${icons[ic]}${label}</a>`).join("")}
    <button type="button" id="btn-mais" class="${["clientes","financeiro","config"].includes(rotaAtual)?"active":""}" aria-haspopup="dialog">${icons.config}Mais</button>
  </nav></div>`;
}
function ligarShell(){
  $("#sync-status")?.addEventListener("click",()=>{if(syncEstado==="erro")sincronizarAgora()});
  $("#btn-tema")?.addEventListener("click",alternarTema);
  $("#btn-sair")?.addEventListener("click",sair);
  $("#btn-mais")?.addEventListener("click",()=>{
    const box=abrirModal(`<h2>Mais</h2><nav class="stack" aria-label="Mais telas">
      <a class="btn ghost" href="#/clientes">Clientes</a>
      <a class="btn ghost" href="#/financeiro">Financeiro</a>
      <a class="btn ghost" href="#/config">Configurações</a>
      <a class="btn" href="#/novo-orcamento">+ Novo orçamento</a>
      <button class="btn ghost" id="mais-sair" type="button">Sair (${esc(usuario?usuario.email:"")})</button></nav>`);
    $("#mais-sair",box)?.addEventListener("click",()=>{fecharModal();sair()});
    $$("a",box).forEach(a=>a.onclick=()=>fecharModal());
  });
  $("#busca-form")?.addEventListener("submit",e=>{
    e.preventDefault();
    const bruto=$("#busca").value.trim();const q=norm(bruto);if(!q)return;
    const dig=soDigitos(bruto);
    const num=bruto.replace(/^(os|orc)[-#\s]*/i,"").replace("#","");
    const querOs=/^os[-#\s]/i.test(bruto),querOrc=/^orc[-#\s]/i.test(bruto);
    const cli=state.clientes.find(c=>norm(c.nome).includes(q)||(dig.length>=4&&soDigitos(c.fone).includes(dig)));
    const os=!querOrc?state.ordens.find(o=>String(o.numero)===num):null;
    const orc=!querOs?state.orcamentos.find(o=>String(o.numero)===num):null;
    if(os)location.hash="#/os/"+os.id;
    else if(orc)location.hash="#/orcamento/"+orc.id;
    else if(cli)location.hash="#/cliente/"+cli.id;
    else toast("Nada encontrado para essa busca.");
  });
}
document.addEventListener("keydown",e=>{
  if(e.key==="/"&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||"")
     &&!document.activeElement?.isContentEditable){
    const b=$("#busca");if(b){e.preventDefault();b.focus()}}
});
const saudacao=()=>{const h=new Date().getHours();
  return h<12?"Bom dia":h<18?"Boa tarde":"Boa noite"};
const dataLonga=()=>new Date().toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long"});

/* ---------------- Hoje: fila de ações derivada dos dados ---------------- */
function screenHoje(){
  const h=hojeISO(),cfg=state.config;
  const visitasHoje=state.ordens.filter(o=>o.agendamento?.data===h&&["agendada","em_execucao"].includes(o.status));
  const aguardando=state.orcamentos.filter(aguardandoOrc);
  const expirados=state.orcamentos.filter(orcExpirado);
  const dividas=state.ordens.filter(ehDivida);
  const totalDivida=dividas.reduce((s,o)=>s+saldoOs(o),0);
  const aExecutar=state.ordens.filter(o=>["aberta","agendada","em_execucao","aguardando_peca"].includes(o.status));
  const retornos=state.ordens.filter(o=>o.status==="agendada"&&o.retornoGarantia);
  const atencao=[];
  expirados.forEach(o=>atencao.push({peso:1,titulo:`Orçamento ORC-${o.numero} expirou`,
      sub:`${cliente(o.clienteId)?.nome} · ${brl(totalOrc(o))} · reenvie ou edite`,href:"# /orcamento/"+o.id,acao:"Reenviar"}));
  aguardando.forEach(o=>{const dias=o.enviadoEm?diasEntre(o.enviadoEm,h):0;
    atencao.push({peso:dias>=1?1:4,titulo:`Orçamento ORC-${o.numero} ${dias>=1?`sem resposta há ${dias} dia${dias>1?"s":""}`:"aguardando resposta"}`,
      sub:`${cliente(o.clienteId)?.nome} · ${brl(totalOrc(o))}`,href:"# /orcamento/"+o.id,acao:"Ver e cobrar resposta"})});
  state.ordens.filter(o=>o.status==="aguardando_peca").forEach(o=>
    atencao.push({peso:2,titulo:`Aguardando peça — OS-${o.numero}`,sub:`${cliente(o.clienteId)?.nome} · ${o.pecaNota||"peça pendente"}`,
      href:"# /os/"+o.id,acao:"Abrir OS"}));
  dividas.filter(o=>o.vencimento&&o.vencimento<h).forEach(o=>
    atencao.push({peso:0,urgente:true,titulo:`Pagamento atrasado há ${diasEntre(o.vencimento,h)} dias — OS-${o.numero}`,
      sub:`${cliente(o.clienteId)?.nome} · saldo ${brl(saldoOs(o))}`,href:"# /financeiro",acao:"Cobrar"}));
  state.ordens.filter(o=>o.status==="aberta").forEach(o=>
    atencao.push({peso:3,titulo:`OS-${o.numero} aprovada, falta agendar`,sub:cliente(o.clienteId)?.nome||"",
      href:"# /os/"+o.id,acao:"Agendar"}));
  atencao.sort((a,b)=>a.peso-b.peso);
  const proximas=state.ordens.filter(o=>o.agendamento&&o.agendamento.data>=h&&["agendada","em_execucao"].includes(o.status))
    .sort((a,b)=>(a.agendamento.data+a.agendamento.janela).localeCompare(b.agendamento.data+b.agendamento.janela)).slice(0,5);
  const semana=[...Array(7)].map((_,i)=>{const d=addDias(h,i-6);
    return{dia:new Date(d+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"short"}).replace(".",""),
      n:state.ordens.filter(o=>o.agendamento?.data===d&&o.status!=="cancelada").length,hoje:i===6}});
  const maxBar=Math.max(1,...semana.map(s=>s.n));
  const porStatus=Object.keys(STATUS_OS).map(st=>({st,n:state.ordens.filter(o=>o.status===st).length})).filter(x=>x.n>0);
  const maxSt=Math.max(1,...porStatus.map(x=>x.n));
  return shell(`
  <div class="page-head"><div><h1>${saudacao()}${cfg.dono?", "+esc(cfg.dono.split(" ")[0]):""}</h1>
    <p class="sub">${esc(dataLonga().replace(/^./,c=>c.toUpperCase()))} · o que trava dinheiro primeiro.</p></div>
    <div class="spacer"></div><a class="btn ghost" href="#/agenda">Ver agenda</a></div>
  ${empresaVazia()?`<section class="card stack" style="text-align:center;align-items:center">
    <h2>Sua empresa está vazia — e é assim que começa</h2>
    <p class="muted">Nenhum dado fictício aqui. Crie o primeiro orçamento (o cliente entra junto)
    ou cadastre um cliente pra começar.</p>
    <div class="row" style="justify-content:center">
      <a class="btn" href="#/novo-orcamento">+ Criar primeiro orçamento</a>
      <a class="btn ghost" href="#/clientes">Cadastrar primeiro cliente</a>
    </div></section>`:""}
  <section class="metrics" aria-label="Resumo">
    <a class="metric" href="#/agenda"><div class="label">Visitas hoje</div><div class="value">${visitasHoje.length}</div>
      <div class="note">${visitasHoje.filter(o=>o.status==="em_execucao").length} em execução agora</div></a>
    <a class="metric" href="#/orcamentos"><div class="label">Orçamentos aguardando</div><div class="value">${aguardando.length}</div>
      <div class="note">${brl(aguardando.reduce((s,o)=>s+totalOrc(o),0))} em proposta, ainda não é venda</div></a>
    <a class="metric" href="#/financeiro"><div class="label">A receber (dívida real)</div><div class="value">${brl(totalDivida)}</div>
      <div class="note">${dividas.length} cliente${dividas.length===1?"":"s"} com saldo vencido/concluído</div></a>
    <a class="metric" href="#/ordens"><div class="label">A executar</div><div class="value">${aExecutar.length}</div>
      <div class="note">${retornos.length} retorno${retornos.length===1?"":"s"} de garantia agendado${retornos.length===1?"":"s"}</div></a>
  </section>
  <div class="grid-2">
    <section class="card attention"><div class="card-head"><h2>Precisa da sua atenção</h2></div>
      ${atencao.length?atencao.map(a=>`<div class="att-item ${a.urgente?"urgent":""}"><div class="att-main">
        <div class="cell-main">${esc(a.titulo)}</div><div class="cell-sub">${esc(a.sub)}</div></div>
        <a class="btn sm soft" href="${a.href.replace("# /","#/")}">${esc(a.acao)}</a></div>`).join("")
        :`<div class="empty">Nada travado. Crie um orçamento novo pra manter a agenda cheia.
          <a class="btn" href="#/novo-orcamento">+ Novo orçamento</a></div>`}
    </section>
    <section class="card"><div class="card-head"><h2>Próximas visitas</h2><div class="spacer"></div>
      <a href="#/agenda">Agenda completa</a></div>
      ${proximas.length?proximas.map(o=>`<div class="att-item">
        <span class="time-chip">${o.agendamento.data===h?"Hoje":fmtDataCurta(o.agendamento.data)} · ${esc(o.agendamento.janela)}</span>
        <div class="att-main"><a class="cell-main" href="#/os/${o.id}">${esc(cliente(o.clienteId)?.nome||"")}</a>
        <div class="cell-sub">${esc(o.servico)} · OS-${o.numero} · ${esc(o.agendamento.tecnico)}</div></div>
        ${chip(STATUS_OS,o.status)}</div>`).join("")
        :`<div class="empty">Nenhuma visita agendada.</div>`}
    </section>
  </div>
  <div class="grid-2">
    <section class="card"><div class="card-head"><h2>Visitas por dia</h2><span class="faint small">últimos 7 dias</span></div>
      <div class="bars" role="img" aria-label="Visitas por dia: ${semana.map(s=>s.dia+" "+s.n).join(", ")}">${semana.map(s=>`<div class="bar-col"><span class="bar-val">${s.n}</span>
        <div class="bar ${s.hoje?"today":""}" style="height:${s.n?Math.max(8,s.n/maxBar*104):2}px"></div></div>`).join("")}</div>
      <div class="bar-labels">${semana.map(s=>`<span>${s.hoje?"Hoje":esc(s.dia)}</span>`).join("")}</div>
    </section>
    <section class="card"><div class="card-head"><h2>Ordens por status</h2></div>
      <div class="status-lines">${porStatus.map(x=>`<div class="status-line">
        <span>${esc(STATUS_OS[x.st][0])}</span>
        <span class="status-track"><span class="status-fill st-${x.st}" style="display:block;width:${x.n/maxSt*100}%"></span></span>
        <b>${x.n}</b></div>`).join("")||`<div class="empty">Nenhuma ordem ainda.</div>`}</div>
    </section>
  </div>`,"hoje");
}

/* ---------------- Orçamentos ---------------- */
let filtroOrc="todos",filtroOs="todos";
function linhaOrc(o){
  const c=cliente(o.clienteId),e=equip(o.equipamentoId);
  const quando=orcExpirado(o)?`Expirou ${fmtData(expiraEm(o))}`:o.status==="aprovado"?"Aprovado":o.enviadoEm?`Enviado ${fmtData(o.enviadoEm)}`:"Não enviado";
  return `<a class="list-row cols-orc" href="#/orcamento/${o.id}">
    <span class="cell-id">ORC-${o.numero}</span>
    <span class="cell-main-wrap"><span class="cell-main">${esc(c?.nome||"Cliente removido")}</span>
      <span class="cell-sub" style="display:block">${esc(o.servico)}${e?" · "+esc(e.descricao):""}</span></span>
    <span class="cell-when hide-mid"><span class="cell-sub">${esc(quando)} · v${o.versao}</span></span>
    <span class="cell-status">${chipOrc(o)}</span>
    <span class="cell-value price">${brl(totalOrc(o))}</span></a>`;
}
function screenOrcamentos(){
  const lista=[...state.orcamentos].sort((a,b)=>b.numero-a.numero)
    .filter(o=>filtroOrc==="todos"||statusOrc(o)===filtroOrc
      ||(filtroOrc==="enviado"&&aguardandoOrc(o)));
  const cont=st=>state.orcamentos.filter(o=>statusOrc(o)===st).length;
  return shell(`
  <div class="page-head"><div><h1>Orçamentos</h1>
    <p class="sub">Proposta enviada não é venda. Só vira ordem de serviço depois que o cliente aprova.</p></div>
    <div class="spacer"></div><a class="btn" href="#/novo-orcamento">+ Novo orçamento</a></div>
  <div class="filters" role="group" aria-label="Filtrar por status">
    ${[["todos","Todos",state.orcamentos.length],["rascunho","Rascunhos",cont("rascunho")],
       ["enviado","Aguardando",state.orcamentos.filter(aguardandoOrc).length],["aprovado","Aprovados",cont("aprovado")],
       ["alteracao","Alteração pedida",cont("alteracao")],["expirado","Expirados",cont("expirado")],["recusado","Recusados",cont("recusado")]]
      .map(([v,l,n])=>`<button class="filter ${filtroOrc===v?"active":""}" aria-pressed="${filtroOrc===v}" data-filtro-orc="${v}">${l} <span class="count">${n}</span></button>`).join("")}
  </div>
  <section class="card"><div class="list">
    <div class="list-head cols-orc"><span>Nº</span><span>Cliente / serviço</span><span class="hide-mid">Envio</span><span>Status</span><span class="cell-right">Valor</span></div>
    ${lista.length?lista.map(linhaOrc).join(""):`<div class="empty">Nenhum orçamento neste filtro.
      <a class="btn" href="#/novo-orcamento">+ Novo orçamento</a></div>`}
  </div></section>`,"orcamentos");
}
function ligarOrcamentos(){
  $$("[data-filtro-orc]").forEach(b=>b.onclick=()=>{filtroOrc=b.dataset.filtroOrc;render()});
}

const draftKey=()=>"climasul-rascunho-orc-"+(usuario?usuario.id:"anon");
function screenNovoOrcamento(prefill={}){
  let draft={};
  try{draft=JSON.parse(localStorage.getItem(draftKey())||"{}")}catch(e){}
  const d={...draft,...prefill};
  if(d.clienteId&&!d.nome){const c0=cliente(d.clienteId);
    if(c0){d.nome=c0.nome;d.fone=fmtFone(c0.fone);d.endereco=c0.endereco||""}}
  const itens=d.itens?.length?d.itens:[{desc:"",qtd:1,valor:""}];
  return shell(`
  <div class="page-head"><div><h1>Novo orçamento</h1>
    <p class="sub">Preencha, gere o link e envie no WhatsApp do cliente. Rascunho salva sozinho neste aparelho.</p></div></div>
  <form id="form-orc" class="stack" novalidate>
  <section class="card stack"><h2>Cliente</h2>
    <div class="field"><label for="f-cliente">Cliente já cadastrado</label>
      <select id="f-cliente"><option value="">— Novo cliente abaixo —</option>
      ${state.clientes.map(c=>`<option value="${c.id}" ${d.clienteId===c.id?"selected":""}>${esc(c.nome)} · ${esc(fmtFone(c.fone))}</option>`).join("")}</select></div>
    <div class="grid-2">
      <div class="field"><label for="f-nome">Nome do novo cliente</label>
        <input id="f-nome" autocomplete="name" value="${esc(d.nome||"")}" placeholder="Ex.: Maria Silva">
        <span class="error" id="e-nome" hidden></span></div>
      <div class="field"><label for="f-fone">WhatsApp do cliente *</label>
        <input id="f-fone" inputmode="tel" autocomplete="tel" value="${esc(d.fone||"")}" placeholder="(47) 99999-9999">
        <span class="hint">Obrigatório: é pra esse número que o link de aprovação vai.</span>
        <span class="error" id="e-fone" hidden></span></div>
    </div>
    <div class="field"><label for="f-endereco">Endereço do atendimento</label>
      <input id="f-endereco" autocomplete="street-address" value="${esc(d.endereco||"")}" placeholder="Rua, número — bairro, cidade/UF"></div>
  </section>
  <section class="card stack"><h2>Serviço</h2>
    <div class="grid-2">
      <div class="field"><label for="f-servico">Tipo de serviço</label>
        <select id="f-servico">${SERVICOS.map(s=>`<option ${d.servico===s?"selected":""}>${esc(s)}</option>`).join("")}</select></div>
      <div class="field"><label for="f-equip">Equipamento</label>
        <input id="f-equip" value="${esc(d.equipamento||"")}" placeholder="Ex.: Split 12.000 BTUs · LG Dual — quarto">
        <span class="hint">Fica no histórico do cliente pra próxima visita.</span></div>
    </div>
    <div class="field"><label for="f-descricao">Problema relatado / o que será feito</label>
      <textarea id="f-descricao" placeholder="Ex.: ar pingando e com cheiro forte no salão">${esc(d.descricao||"")}</textarea></div>
  </section>
  <section class="card stack"><h2>Itens e valores</h2>
    <div id="itens" class="stack">
    ${itens.map((it,i)=>itemRow(it,i)).join("")}
    </div>
    <div><button type="button" class="btn ghost sm" id="add-item">+ Adicionar item</button></div>
    <span class="error" id="e-itens" hidden></span>
    <span class="error" id="e-desconto" hidden></span>
    <div class="grid-3">
      <div class="field"><label for="f-desconto">Desconto (R$)</label>
        <input id="f-desconto" inputmode="decimal" value="${esc(d.desconto||"")}" placeholder="0,00"></div>
      <div class="field"><label for="f-validade">Validade da proposta (dias)</label>
        <input id="f-validade" type="number" min="1" max="90" value="${esc(d.validade||7)}"></div>
      <div class="field"><label for="f-garantia">Garantia (dias)</label>
        <input id="f-garantia" type="number" min="0" max="730" value="${esc(d.garantia||state.config.garantiaPadrao)}"></div>
    </div>
    <div class="total-bar"><span class="muted">Total pro cliente</span><div class="spacer"></div>
      <span class="price" id="total-preview">R$ 0,00</span></div>
  </section>
  <div class="row">
    <button type="submit" class="btn" style="flex:1 1 260px;min-height:52px">Criar orçamento e gerar link</button>
    <button type="button" class="btn ghost" id="descartar">Descartar rascunho</button>
  </div>
  </form>`,"orcamentos");
}
function itemRow(it,i){
  return `<div class="item-row" data-item>
    <div class="field item-desc"><label>Descrição do item ${i+1}</label>
      <input data-it="desc" value="${esc(it.desc||"")}" placeholder="Ex.: Higienização completa"></div>
    <div class="field item-qtd"><label>Qtd.</label>
      <input data-it="qtd" type="number" min="1" max="99" value="${esc(it.qtd||1)}"></div>
    <div class="field item-valor"><label>Valor unit. (R$)</label>
      <input data-it="valor" inputmode="decimal" value="${esc(it.valor||"")}" placeholder="0,00"></div>
    <button type="button" class="icon-btn item-del" data-del-item aria-label="Remover item">×</button>
  </div>`;
}
function lerItensForm(){
  return $$("[data-item]").map(row=>({
    desc:$('[data-it="desc"]',row).value.trim(),
    qtd:Math.max(1,parseInt($('[data-it="qtd"]',row).value,10)||1),
    valor:$('[data-it="valor"]',row).value.trim()
  }));
}
function ligarNovoOrcamento(){
  const form=$("#form-orc");if(!form)return;
  const atualizarTotal=()=>{
    const itens=lerItensForm();
    const soma=itens.reduce((s,i)=>s+i.qtd*(parseMoney(i.valor)??0),0);
    const desc=parseMoney($("#f-desconto").value)??0;
    $("#total-preview").textContent=brl(Math.max(0,soma-desc));
  };
  const salvarRascunho=()=>{
    const d={clienteId:$("#f-cliente").value,nome:$("#f-nome").value,fone:$("#f-fone").value,
      endereco:$("#f-endereco").value,servico:$("#f-servico").value,equipamento:$("#f-equip").value,
      descricao:$("#f-descricao").value,itens:lerItensForm(),desconto:$("#f-desconto").value,
      validade:$("#f-validade").value,garantia:$("#f-garantia").value};
    try{localStorage.setItem(draftKey(),JSON.stringify(d))}catch(e){}
    atualizarTotal();
  };
  form.addEventListener("input",salvarRascunho);
  $("#f-cliente").addEventListener("change",e=>{
    const c=cliente(e.target.value);
    if(c){$("#f-nome").value=c.nome;$("#f-fone").value=fmtFone(c.fone);$("#f-endereco").value=c.endereco||""}
    salvarRascunho();
  });
  $("#add-item").onclick=()=>{
    const box=$("#itens");const div=document.createElement("div");
    div.innerHTML=itemRow({desc:"",qtd:1,valor:""},$$("[data-item]").length);
    box.appendChild(div.firstElementChild);ligarDel();salvarRascunho();
    $('[data-it="desc"]',box.lastElementChild)?.focus();
  };
  const ligarDel=()=>$$("[data-del-item]").forEach(b=>b.onclick=()=>{
    if($$("[data-item]").length<=1){toast("O orçamento precisa de pelo menos 1 item.");return}
    b.closest("[data-item]").remove();salvarRascunho()});
  ligarDel();atualizarTotal();
  $("#descartar").onclick=async()=>{
    const ok=await confirmar({titulo:"Descartar rascunho?",texto:"O que você digitou neste formulário será apagado.",
      confirmarLabel:"Descartar",perigo:true});
    if(ok){localStorage.removeItem(draftKey());render();toast("Rascunho descartado.")}
  };
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    const erro=(id,msg,campoId)=>{const el=$(id);el.textContent=msg;el.hidden=!msg;
      if(campoId){const f=$(campoId);f.setAttribute("aria-invalid",msg?"true":"false");
        f.setAttribute("aria-describedby",id.slice(1))}return !msg};
    const clienteIdSel=$("#f-cliente").value;
    const nome=$("#f-nome").value.trim(),fone=soDigitos($("#f-fone").value);
    let ok=true;
    ok=erro("#e-nome",!clienteIdSel&&nome.length<2?"Informe o nome do cliente (pelo menos 2 letras).":"","#f-nome")&&ok;
    ok=erro("#e-fone",fone.length<10||fone.length>11?"WhatsApp inválido: use DDD + número (10 ou 11 dígitos)."
      :(!clienteIdSel&&state.clientes.some(c=>soDigitos(c.fone)===fone)
        ?"Já existe cliente com esse WhatsApp — selecione ele acima pra não duplicar.":""),"#f-fone")&&ok;
    const itensRaw=lerItensForm();
    const itens=itensRaw.filter(i=>i.desc||i.valor).map(i=>({...i,valorCent:parseMoney(i.valor)}));
    const itemInvalido=itens.some(i=>!i.desc||i.valorCent===null);
    ok=erro("#e-itens",!itens.length?"Adicione pelo menos 1 item com descrição e valor."
      :itemInvalido?"Confira os itens: descrição obrigatória e valor válido (ex.: 289,90).":"")&&ok;
    const somaItens=itens.reduce((x,i)=>x+i.qtd*(i.valorCent||0),0);
    const descontoCent=parseMoney($("#f-desconto").value)??0;
    ok=erro("#e-desconto",descontoCent>somaItens
      ?`Desconto (${brl(descontoCent)}) maior que a soma dos itens (${brl(somaItens)}). Corrija — não vira zero escondido.`:"","#f-desconto")&&ok;
    if(!ok){$(".error:not([hidden])")?.scrollIntoView({behavior:"smooth",block:"center"});
      $(".error:not([hidden])")?.previousElementSibling?.focus?.();return}
    if(clienteIdSel){const c0=cliente(clienteIdSel);const endNovo=$("#f-endereco").value.trim();
      if(c0&&(soDigitos(c0.fone)!==fone||(endNovo&&endNovo!==(c0.endereco||"")))){
        const conf=await confirmar({titulo:"Atualizar cadastro do cliente?",
          texto:`Telefone/endereço digitados são diferentes dos salvos pra ${c0.nome}. Salvar por cima do cadastro?`,
          confirmarLabel:"Atualizar cadastro"});
        if(!conf)return;}}
    let cli=clienteIdSel?cliente(clienteIdSel):null;
    if(!cli){cli={id:uid(),nome,fone,endereco:$("#f-endereco").value.trim(),email:"",observacoes:""};state.clientes.push(cli)}
    else{cli.fone=fone;if($("#f-endereco").value.trim())cli.endereco=$("#f-endereco").value.trim()}
    let eq=null;const eqDesc=$("#f-equip").value.trim();
    if(eqDesc){eq=state.equipamentos.find(x=>x.clienteId===cli.id&&norm(x.descricao)===norm(eqDesc));
      if(!eq){eq={id:uid(),clienteId:cli.id,descricao:eqDesc,local:"",marca:"",modelo:"",numeroSerie:"",btus:null,proximaLimpezaEm:null};state.equipamentos.push(eq)}}
    const orc={id:uid(),numero:state.seqOrc++,clienteId:cli.id,equipamentoId:eq?.id||null,
      servico:$("#f-servico").value,descricao:$("#f-descricao").value.trim(),
      itens:itens.map(({desc,qtd,valorCent})=>({id:uid(),desc,qtd,valorCent})),
      descontoCent,status:"rascunho",token:token(),_tokenHash:null,tokenRevogadoEm:null,versao:1,
      validadeDias:Math.min(90,Math.max(1,parseInt($("#f-validade").value,10)||7)),
      garantiaDias:Math.max(0,parseInt($("#f-garantia").value,10)||0),
      criadoEm:hojeISO(),enviadoEm:null,visualizadoEm:null,decididoEm:null,
      alteracaoTexto:null,recusaMotivo:null,decisoes:[],
      historico:[{id:uid(),data:hojeISO(),texto:"Orçamento criado (rascunho)"}]};
    orc.versoes=[{id:uid(),versao:1,itens:JSON.parse(JSON.stringify(orc.itens)),descontoCent:orc.descontoCent,
      totalCent:totalOrc(orc),criadoEm:hojeISO(),fechadaEm:null}];
    state.orcamentos.push(orc);save();
    localStorage.removeItem(draftKey());
    location.hash="#/orcamento/"+orc.id;
    toast(`Orçamento ORC-${orc.numero} criado como rascunho. Marque como enviado quando mandar pro cliente.`);
  });
}
const linkPublico=o=>location.origin+location.pathname+"#/o/"+o.token;
function itensHtml(o){
  return `<div class="list">${o.itens.map(i=>`<div class="att-item">
    <div class="att-main"><div class="cell-main">${esc(i.desc)}</div>
    <div class="cell-sub">${i.qtd} × ${brl(i.valorCent)}</div></div>
    <span class="price">${brl(i.qtd*i.valorCent)}</span></div>`).join("")}
    ${o.descontoCent?`<div class="att-item"><div class="att-main"><div class="cell-main">Desconto</div></div>
      <span class="price">− ${brl(o.descontoCent)}</span></div>`:""}
    <div class="total-bar" style="margin-top:12px"><span class="muted">Total</span><div class="spacer"></div>
      <span class="price">${brl(totalOrc(o))}</span></div></div>`;
}

/* ---------------- PDF do orçamento ----------------
   Design pesquisado: A4 seco/elegante, muito respiro, 1 cor de marca + 1 acento,
   total como número mais visível, validade junto do preço, condições e assinaturas.
   PDF gerado nativamente (sem CDN/biblioteca): arquivo real pra baixar/compartilhar. */
const pdfTxt=s=>String(s??"").replace(/—/g,"-").replace(/–/g,"-").replace(/[“”]/g,'"').replace(/’/g,"'")
  .replace(/\\/g,"\\\\").replace(/\(/g,"\\(").replace(/\)/g,"\\)");
function pdfWrap(texto,max){
  const palavras=String(texto??"").split(/\s+/).filter(Boolean),linhas=[];let atual="";
  for(const palavra of palavras){
    if((atual+" "+palavra).trim().length>max&&atual){linhas.push(atual);atual=palavra}
    else atual=(atual+" "+palavra).trim();
  }
  if(atual)linhas.push(atual);return linhas.length?linhas:[""];
}
function gerarPdfOrcamento(o){
  const c=cliente(o.clienteId),e=equip(o.equipamentoId),cfg=state.config;
  const subtotal=o.itens.reduce((s,i)=>s+i.qtd*i.valorCent,0),total=totalOrc(o);
  const expira=expiraEm(o);
  const ops=[];
  const cor=(r,g,b)=>ops.push(`${r} ${g} ${b} rg`);
  const rect=(x,y,w,h)=>ops.push(`${x} ${y} ${w} ${h} re f`);
  const linha=(x1,y1,x2,y2,w=.7)=>ops.push(`${w} w ${x1} ${y1} m ${x2} ${y2} l S`);
  const txt=(t,x,y,size=10,bold=false,rgb=[.09,.13,.18],align="left")=>{
    const largura=String(t).length*size*(bold?.56:.52);
    const xx=align==="right"?x-largura:align==="center"?x-largura/2:x;
    ops.push(`BT /${bold?"F2":"F1"} ${size} Tf ${rgb[0]} ${rgb[1]} ${rgb[2]} rg ${xx.toFixed(1)} ${y} Td (${pdfTxt(t)}) Tj ET`);
  };
  const navy=[.04,.10,.16],menta=[.07,.62,.45],cinza=[.38,.45,.52],claro=[.95,.97,.97],borda=[.82,.87,.89];
  // topo seco: faixa fina + marca / número
  cor(...navy);rect(0,836,595,6);cor(...menta);rect(0,832,150,4);
  txt(cfg.empresa.toUpperCase(),48,792,11,true,navy);
  txt(`${cfg.cidade}  ·  WhatsApp ${fmtFone(cfg.whatsEmpresa)}`,48,776,9,false,cinza);
  txt("ORÇAMENTO",547,792,11,true,menta,"right");
  txt(`ORC-${o.numero} · versão ${o.versao}`,547,776,9,false,cinza,"right");
  cor(...borda);ops.push(`${borda.join(" ")} RG`);linha(48,758,547,758,.8);
  txt("Proposta de serviço",48,718,27,true,navy);
  txt(o.servico,48,696,12,false,cinza);
  // preparado para + meta
  txt("PREPARADO PARA",48,662,8,true,menta);
  txt(c?.nome||"Cliente",48,644,13,true,navy);
  pdfWrap(c?.endereco||"",48).slice(0,2).forEach((l,i)=>txt(l,48,628-i*13,9,false,cinza));
  txt(fmtFone(c?.fone),48,600,9,false,cinza);
  cor(...claro);rect(382,590,165,82);
  txt("Emissão",398,652,8,true,cinza);txt(fmtData(o.criadoEm),531,652,9,true,navy,"right");
  txt("Validade",398,632,8,true,cinza);txt(expira?fmtData(expira):o.validadeDias+" dias",531,632,9,true,navy,"right");
  txt("Garantia",398,612,8,true,cinza);txt(o.garantiaDias+" dias",531,612,9,true,navy,"right");
  if(e){txt("EQUIPAMENTO",48,566,8,true,menta);txt(e.descricao+(e.local?` · ${e.local}`:""),48,550,10,false,navy)}
  let y=522;
  if(o.descricao){pdfWrap(o.descricao,92).slice(0,2).forEach(l=>{txt(l,48,y,9.5,false,cinza);y-=14});y-=22}
  // tabela
  cor(...navy);rect(48,y-6,499,28);
  txt("DESCRIÇÃO",62,y+4,8,true,[1,1,1]);txt("QTD",392,y+4,8,true,[1,1,1],"right");
  txt("VALOR",462,y+4,8,true,[1,1,1],"right");txt("TOTAL",533,y+4,8,true,[1,1,1],"right");
  y-=28;
  o.itens.forEach((item,idx)=>{
    const linhas=pdfWrap(item.desc,54).slice(0,2),altura=Math.max(30,linhas.length*13+14);
    if(idx%2===0){cor(.985,.99,.99);rect(48,y-altura+8,499,altura)}
    linhas.forEach((l,i)=>txt(l,62,y-8-i*13,10,false,navy));
    txt(String(item.qtd),392,y-8,10,false,navy,"right");
    txt(brl(item.valorCent),462,y-8,10,false,navy,"right");
    txt(brl(item.qtd*item.valorCent),533,y-8,10,true,navy,"right");
    y-=altura;cor(...borda);ops.push(`${borda.join(" ")} RG`);linha(48,y+8,547,y+8,.6);
  });
  y-=16;
  txt("Subtotal",462,y,10,false,cinza,"right");txt(brl(subtotal),533,y,10,false,navy,"right");y-=18;
  if(o.descontoCent){txt("Desconto",462,y,10,false,cinza,"right");txt("- "+brl(o.descontoCent),533,y,10,false,menta,"right");y-=18}
  cor(...navy);rect(342,y-34,205,46);
  txt("TOTAL",360,y-8,8,true,[.62,.90,.78]);txt(brl(total),533,y-10,17,true,[1,1,1],"right");
  y-=78;
  txt("CONDIÇÕES",48,y,8,true,menta);y-=18;
  const condicoes=[
    expira?`Proposta válida até ${fmtData(expira)}.`:`Proposta válida por ${o.validadeDias} dias após o envio.`,
    `Garantia de ${o.garantiaDias} dias sobre o serviço executado.`,
    "Pagamento combinado com a empresa. Nada é cobrado na aprovação.",
    "A aprovação confirma o serviço e o valor descritos acima."
  ];
  condicoes.forEach(cond=>{txt("-",50,y,10,true,menta);txt(cond,64,y,9.5,false,cinza);y-=16});
  y-=28;
  cor(...borda);ops.push(`${borda.join(" ")} RG`);
  linha(48,y,258,y,.8);linha(337,y,547,y,.8);
  txt(cfg.empresa,48,y-16,9,true,navy);txt(c?.nome||"Cliente",337,y-16,9,true,navy);
  txt("Empresa",48,y-29,8,false,cinza);txt("Cliente / aprovação",337,y-29,8,false,cinza);
  cor(...borda);ops.push(`${borda.join(" ")} RG`);linha(48,52,547,52,.7);
  txt(`${cfg.empresa} · ${cfg.cidade} · WhatsApp ${fmtFone(cfg.whatsEmpresa)}`,48,38,8,false,cinza);
  txt("Página 1 de 1",547,38,8,false,cinza,"right");
  const conteudo=ops.join("\n");
  const objetos=[
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${conteudo.length} >>\nstream\n${conteudo}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"
  ];
  let pdf="%PDF-1.4\n";const offsets=[];
  objetos.forEach((obj,i)=>{offsets.push(pdf.length);pdf+=`${i+1} 0 obj\n${obj}\nendobj\n`});
  const xref=pdf.length;
  pdf+=`xref\n0 ${objetos.length+1}\n0000000000 65535 f \n`;
  offsets.forEach(off=>pdf+=String(off).padStart(10,"0")+" 00000 n \n");
  pdf+=`trailer\n<< /Size ${objetos.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const bytes=new Uint8Array(pdf.length);
  for(let i=0;i<pdf.length;i++)bytes[i]=pdf.charCodeAt(i)&255;
  return new Blob([bytes],{type:"application/pdf"});
}
const nomePdfOrc=o=>`orcamento-ORC-${o.numero}-${norm(cliente(o.clienteId)?.nome||"cliente").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")}.pdf`;
function baixarBlob(blob,nome){
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=nome;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
}
function baixarPdfOrcamento(o){
  baixarBlob(gerarPdfOrcamento(o),nomePdfOrc(o));
  registrar(o,"PDF do orçamento baixado");save();
  toast(`PDF do ORC-${o.numero} baixado.`);
}
function navegadorInternoNome(ua){
  const s=String(ua==null?(navigator.userAgent||""):ua);
  if(/WhatsApp/i.test(s))return "WhatsApp";
  if(/Instagram/i.test(s))return "Instagram";
  if(/FBAN|FBAV|FB_IAB|FBIOS|FB4A/i.test(s))return "Facebook";
  return null;
}
function modalCompartilharPdfIndisponivel(o,blob,nome){
  // Sem Web Share de arquivos (navegador interno do WhatsApp/Instagram/
  // Facebook, Samsung Internet etc.) baixar via blob abre o visualizador
  // de PDF em vez de compartilhar — por isso aqui NÃO baixa nem abre
  // janela sozinho: explica e deixa a pessoa escolher.
  const interno=navegadorInternoNome();
  const texto=(interno?`Você está no navegador interno do ${interno}. `:"")
    +"Este navegador não deixa compartilhar arquivo direto. Abra o site no Chrome pra mandar o PDF no WhatsApp, ou baixe aqui e anexe na conversa.";
  const box=abrirModal(`
    <h2>Não dá pra compartilhar daqui</h2>
    <p class="muted">${esc(texto)}</p>
    <div class="row" style="justify-content:flex-end">
      <button class="btn ghost" data-act="voltar">Voltar</button>
      <button class="btn ghost" data-act="copiar">Copiar link do site</button>
      <button class="btn" data-act="baixar">Baixar PDF</button>
    </div>`);
  $("[data-act=voltar]",box).onclick=()=>fecharModal();
  $("[data-act=baixar]",box).onclick=()=>{
    baixarBlob(blob,nome);
    registrar(o,"PDF baixado para anexar no WhatsApp");save();
    fecharModal();
    toast("PDF baixado, anexe no WhatsApp. Depois marque como enviado.");
  };
  $("[data-act=copiar]",box).onclick=async()=>{
    const link=location.href;
    try{await navigator.clipboard.writeText(link)}
    catch(e){
      const ta=document.createElement("textarea");ta.value=link;
      ta.style.position="fixed";ta.style.opacity="0";
      document.body.appendChild(ta);ta.select();
      try{document.execCommand("copy")}catch(_){/* sem clipboard: avisa abaixo */}
      ta.remove();
    }
    toast("Link copiado. Cole no Chrome, entre na conta e toque em Compartilhar PDF no WhatsApp.");
  };
}
async function compartilharPdfWhatsApp(o){
  const blob=gerarPdfOrcamento(o),nome=nomePdfOrc(o);
  const arquivo=new File([blob],nome,{type:"application/pdf"});
  // Só o arquivo, sem text/title: com texto junto o WhatsApp manda uma
  // mensagem separada antes do PDF (foi a reclamação). Nada de e-mail aqui.
  let podeCompartilhar=false;
  try{podeCompartilhar=!!(navigator.share&&navigator.canShare&&navigator.canShare({files:[arquivo]}))}catch(e){podeCompartilhar=false}
  if(podeCompartilhar){
    try{await navigator.share({files:[arquivo]});
      registrar(o,"PDF compartilhado pelo menu do aparelho");save();
      toast("PDF compartilhado. Se enviou pro cliente, marque como enviado.");
      return;
    }catch(e){if(e&&e.name==="AbortError")return}
  }
  // Sem share de arquivo ou share falhou: modal explicando, sem abrir
  // visualização do PDF nem wa.me com texto neste fluxo.
  modalCompartilharPdfIndisponivel(o,blob,nome);
}

function screenOrcamento(id){
  const o=orcById(id);
  if(!o)return shell(`<div class="empty card"><h1>Orçamento não encontrado</h1>
    <p>Ele pode ter sido removido.</p><a class="btn" href="#/orcamentos">Voltar aos orçamentos</a></div>`,"orcamentos");
  const c=cliente(o.clienteId),e=equip(o.equipamentoId);
  const ordem=state.ordens.find(x=>x.orcamentoId===o.id);
  const expira=expiraEm(o);
  const msgWa=`Olá, ${c?.nome||""}! Aqui é da ${state.config.empresa}. Segue o orçamento ORC-${o.numero} (${o.servico}) no valor de ${brl(totalOrc(o))}. Você aprova ou pede alteração por este link, sem instalar nada: ${linkPublico(o)}`;
  return shell(`
  <div class="page-head"><div><h1>Orçamento ORC-${o.numero}</h1>
    <p class="sub">${esc(c?.nome||"")} · ${esc(o.servico)} · versão ${o.versao}</p></div>
    <div class="spacer"></div>${chipOrc(o)}</div>
  ${o.status==="alteracao"&&o.alteracaoTexto?`<div class="notice warn"><b>Cliente pediu alteração:</b> “${esc(o.alteracaoTexto)}”
    Edite os itens abaixo pra gerar a versão ${o.versao+1} e reenvie o link.</div>`:""}
  ${orcExpirado(o)?`<div class="notice warn"><b>Proposta expirada em ${fmtData(expira)}.</b> O cliente não consegue mais aprovar por este link. Edite (nova versão) ou marque como enviado de novo pra reabrir a validade.</div>`:""}
  ${o.status==="recusado"?`<div class="notice info">Cliente recusou${o.recusaMotivo?`: “${esc(o.recusaMotivo)}”`:""}. Você pode revisar e reenviar como nova versão.</div>`:""}
  <div class="grid-2">
    <section class="card stack"><h2>Proposta</h2>
      ${o.descricao?`<p class="muted">${esc(o.descricao)}</p>`:""}
      ${itensHtml(o)}
      <div class="kv">
        <div><div class="k">Equipamento</div><div class="v">${e?esc(e.descricao):"—"}</div></div>
        <div><div class="k">Validade</div><div class="v">${expira?fmtData(expira):o.validadeDias+" dias após enviar"}</div></div>
        <div><div class="k">Garantia</div><div class="v">${o.garantiaDias} dias</div></div>
        <div><div class="k">Cliente</div><div class="v">${esc(c?.nome||"—")}<br><span class="faint small">${esc(fmtFone(c?.fone))}</span></div></div>
      </div>
    </section>
    <section class="card stack"><h2>Enviar pro cliente aprovar</h2>
      <p class="muted small">O cliente abre só esta proposta, sem conta e sem ver o resto da empresa. Aprovar cria a ordem de serviço; recusar não cancela nada.</p>
      <div class="notice info"><b>Link do cliente:</b> abre em qualquer aparelho, sem login — o cliente aprova, recusa ou pede alteração por ele e a resposta cai aqui. Não compartilhe o link com quem não é o cliente.</div>
      ${o.token?`<div class="link-box"><input id="link-publico" readonly value="${esc(linkPublico(o))}" aria-label="Link de aprovação">
        <button class="btn ghost" id="copiar-link">Copiar link</button></div>`
      :`<div class="notice warn">Este link foi gerado em outro aparelho e, por segurança, o banco guarda só a impressão digital dele. Toque em “Revogar link” pra gerar um novo neste aparelho.</div>`}
      <div class="row">
        <button class="btn" id="pdf-whatsapp">Compartilhar PDF no WhatsApp</button>
        <button class="btn ghost" id="pdf-baixar">Baixar PDF</button>
        <button class="btn ghost" id="pdf-ver">Ver PDF</button>
      </div>
      <div class="row">
        <a class="btn soft" id="enviar-wa" target="_blank" rel="noopener" href="${esc(waLink(c?.fone,msgWa))}">Enviar link de aprovação no WhatsApp</a>
        ${o.token?`<a class="btn ghost" href="#/o/${o.token}?preview=1" target="_blank" rel="noopener">Prévia do cliente (só leitura)</a>`:""}
      </div>
      <p class="faint small">PDF A4 com itens, total, validade, garantia e assinaturas. Compartilhar manda só o arquivo PDF, sem texto junto: no Chrome do celular abre o menu do aparelho pra escolher o WhatsApp. No navegador interno do WhatsApp/Instagram não dá pra compartilhar arquivo — abra o site no Chrome.</p>
      <div class="row">
        ${["rascunho","alteracao","recusado"].includes(o.status)||orcExpirado(o)
          ?`<button class="btn soft" id="marcar-enviado">Marcar como enviado</button>`:""}
        <button class="btn ghost" id="revogar-link">Revogar link (gera novo)</button>
      </div>
      <p class="faint small">Copiar o link ou abrir o WhatsApp não marca como enviado — quem confirma o envio é você, no botão acima. Rascunho não pode ser aprovado pelo cliente.</p>
      ${ordem?`<div class="notice ok">Aprovado — virou a <a href="#/os/${ordem.id}">OS-${ordem.numero}</a> (${esc(STATUS_OS[ordem.status][0])}).</div>`:""}
      ${["rascunho","enviado","visualizado","alteracao","recusado"].includes(o.status)
        ?`<div class="row"><button class="btn soft" id="editar-orc">Editar itens (nova versão)</button></div>`:""}
    </section>
  </div>
  <section class="card"><div class="card-head"><h2>Versões da proposta</h2></div>
    <div class="list">${(o.versoes||[]).slice().reverse().map(v=>`<div class="att-item">
      <div class="att-main"><div class="cell-main">Versão ${v.versao}${v.versao===o.versao?" (atual)":""}</div>
      <div class="cell-sub">${v.itens.map(i=>`${i.qtd}× ${esc(i.desc)}`).join(" · ")}${v.descontoCent?` · desconto ${brl(v.descontoCent)}`:""} · ${fmtData(v.criadoEm)}</div></div>
      <span class="price">${brl(v.totalCent)}</span></div>`).join("")}</div>
    <p class="faint small">Versão anterior fica guardada como foi enviada — editar não apaga o que o cliente viu.</p>
  </section>
  <section class="card"><div class="card-head"><h2>Histórico</h2></div>
    <div class="timeline">${o.historico.map(h=>`<div class="tl-item"><span class="tl-dot"></span>
      <div><div>${esc(h.texto)}</div><div class="faint small">${fmtData(h.data)}</div></div></div>`).join("")}</div>
  </section>`,"orcamentos");
}
function ligarOrcamento(id){
  const o=orcById(id);if(!o)return;
  $("#copiar-link")?.addEventListener("click",async()=>{
    const input=$("#link-publico");
    try{await navigator.clipboard.writeText(input.value)}
    catch(e){input.select();document.execCommand("copy")}
    toast(o.status==="rascunho"?"Link copiado. Ainda é rascunho: marque como enviado depois de mandar."
      :"Link copiado.");
  });
  $("#pdf-baixar")?.addEventListener("click",()=>baixarPdfOrcamento(o));
  $("#pdf-ver")?.addEventListener("click",()=>{
    const url=URL.createObjectURL(gerarPdfOrcamento(o));
    window.open(url,"_blank","noopener");setTimeout(()=>URL.revokeObjectURL(url),60000);
  });
  $("#pdf-whatsapp")?.addEventListener("click",()=>compartilharPdfWhatsApp(o));
  $("#enviar-wa")?.addEventListener("click",()=>{
    toast("WhatsApp aberto com a mensagem pronta. Depois de enviar lá, volte e toque em “Marcar como enviado”.");
  });
  $("#marcar-enviado")?.addEventListener("click",async()=>{
    const ok=await confirmar({titulo:"Marcar como enviado?",
      texto:"Confirme só se você realmente mandou a proposta pro cliente. A validade passa a contar de hoje e o cliente poderá aprovar.",
      confirmarLabel:"Sim, enviei"});
    if(!ok)return;
    o.status="enviado";o.enviadoEm=hojeISO();o.visualizadoEm=null;o.decididoEm=null;
    o.alteracaoTexto=null;o.recusaMotivo=null;o.tokenRevogadoEm=null;
    if(!o.token)o.token=token();
    const vAtual=o.versoes.find(v=>v.versao===o.versao);
    if(vAtual&&!vAtual.fechadaEm)vAtual.fechadaEm=hojeISO();
    registrar(o,"Marcado como enviado ao cliente");save();render();
    toast("Proposta marcada como enviada. Cliente já pode aprovar.");
  });
  $("#revogar-link")?.addEventListener("click",async()=>{
    const ok=await confirmar({titulo:"Revogar este link?",
      texto:"O link atual para de funcionar e um novo é gerado. Quem tinha o antigo não abre mais a proposta.",
      confirmarLabel:"Revogar e gerar novo",perigo:true});
    if(!ok)return;
    o.token=token();o._tokenHash=null;o.tokenRevogadoEm=null;
    registrar(o,"Link revogado e novo link gerado");save();render();
    toast("Link novo gerado. O antigo não funciona mais.");
  });
  $("#editar-orc")?.addEventListener("click",()=>{
    const box=abrirModal(`<h2>Editar itens — versão ${o.versao+1}</h2>
      <p class="muted small">A versão anterior fica guardada do jeito que foi. Salvar gera link novo e volta pra rascunho: marque como enviado de novo.</p>
      <div id="edit-itens" class="stack">${o.itens.map((it,i)=>itemRow({desc:it.desc,qtd:it.qtd,
        valor:(it.valorCent/100).toFixed(2).replace(".",",")},i)).join("")}</div>
      <button class="btn ghost sm" id="edit-add">+ Adicionar item</button>
      <span class="error" id="edit-erro" hidden></span>
      <div class="row" style="justify-content:flex-end">
        <button class="btn ghost" id="edit-cancelar">Voltar</button>
        <button class="btn" id="edit-salvar">Salvar nova versão</button></div>`);
    const ligarDel=()=>$$("[data-del-item]",box).forEach(b=>b.onclick=()=>{
      if($$("[data-item]",box).length<=1)return;b.closest("[data-item]").remove()});
    ligarDel();
    $("#edit-add",box).onclick=()=>{const div=document.createElement("div");
      div.innerHTML=itemRow({desc:"",qtd:1,valor:""},$$("[data-item]",box).length);
      $("#edit-itens",box).appendChild(div.firstElementChild);ligarDel()};
    $("#edit-cancelar",box).onclick=fecharModal;
    $("#edit-salvar",box).onclick=()=>{
      const itens=$$("[data-item]",box).map(row=>({id:uid(),
        desc:$('[data-it="desc"]',row).value.trim(),
        qtd:Math.max(1,parseInt($('[data-it="qtd"]',row).value,10)||1),
        valorCent:parseMoney($('[data-it="valor"]',row).value)}))
        .filter(i=>i.desc||i.valorCent!==null);
      if(!itens.length||itens.some(i=>!i.desc||i.valorCent===null)){
        const e=$("#edit-erro",box);e.textContent="Confira descrição e valor de cada item.";e.hidden=false;return}
      o.versoes=o.versoes||[];
      o.itens=itens;o.versao++;o.status="rascunho";o.enviadoEm=null;o.visualizadoEm=null;
      o.decididoEm=null;o.alteracaoTexto=null;o.recusaMotivo=null;
      o.token=token();o._tokenHash=null;o.tokenRevogadoEm=null;
      o.versoes.push({id:uid(),versao:o.versao,itens:JSON.parse(JSON.stringify(itens)),descontoCent:o.descontoCent,
        totalCent:totalOrc(o),criadoEm:hojeISO(),fechadaEm:null});
      registrar(o,`Itens editados — versão ${o.versao} (aguardando reenvio, link novo)`);
      save();fecharModal();render();toast(`Versão ${o.versao} salva. Reenvie o link pro cliente.`);
    };
  });
}


/* ---- página pública remota (Edge Function orcamento-publico) ----
   Cliente final não tem login: quem protege é o token + rate limit no
   servidor. Aqui só mandamos {acao, token, decisao?, mensagem?} e
   mostramos o DTO mínimo que volta. Nenhuma chave secreta no front. */
const URL_FUNCAO_PUBLICA="https://pfokjtdqryepchqjxsnv.functions.supabase.co/orcamento-publico";
let pubRemoto=null; /* {token,estado:"carregando"|"ok"|"invalido"|"erro",dados} */
async function chamarFuncaoPublica(corpo){
  const r=await fetch(URL_FUNCAO_PUBLICA,{method:"POST",
    headers:{"Content-Type":"application/json"},body:JSON.stringify(corpo)});
  let dados=null;try{dados=await r.json()}catch(_){ }
  return{ok:r.ok,status:r.status,dados};
}
function buscarPublicoRemoto(tok){
  if(pubRemoto&&pubRemoto.token===tok&&pubRemoto.estado!=="erro")return;
  pubRemoto={token:tok,estado:"carregando",dados:null};
  chamarFuncaoPublica({acao:"obter",token:tok}).then(({ok,status,dados})=>{
    if(!pubRemoto||pubRemoto.token!==tok)return;
    if(ok&&dados&&dados.numero!=null)pubRemoto={token:tok,estado:"ok",dados};
    else if(status===404&&dados?.erro==="link_invalido")
      pubRemoto={token:tok,estado:"invalido",dados:null};
    else pubRemoto={token:tok,estado:"erro",dados:null};
  }).catch(()=>{if(pubRemoto&&pubRemoto.token===tok)
    pubRemoto={token:tok,estado:"erro",dados:null}});
  /* re-renderiza quando a resposta chegar, se ainda estiver no link */
  const aguardar=setInterval(()=>{
    if(!pubRemoto||pubRemoto.token!==tok||pubRemoto.estado==="carregando"){
      if(!location.hash.includes("/o/"+tok))clearInterval(aguardar);
      return}
    clearInterval(aguardar);
    if(location.hash.includes("/o/"+tok))render();
  },200);
  setTimeout(()=>clearInterval(aguardar),15000);
}
function screenPublicaRemota(tok){
  const wrap=inner=>`<div class="public-wrap"><div class="public-col">${inner}</div></div>`;
  if(!pubRemoto||pubRemoto.token!==tok||pubRemoto.estado==="carregando")
    return wrap(`<section class="card stack" style="text-align:center;align-items:center">
      <h1>Carregando proposta…</h1><p class="muted">Só um instante.</p></section>`);
  if(pubRemoto.estado==="invalido")
    return wrap(`<section class="card stack" style="text-align:center;align-items:center">
      <h1>Link inválido ou expirado</h1>
      <p class="muted">Peça um link novo pra empresa pelo WhatsApp.</p></section>`);
  if(pubRemoto.estado==="erro")
    return wrap(`<section class="card stack" style="text-align:center;align-items:center">
      <h1>Não consegui carregar a proposta</h1>
      <p class="muted">Confira sua internet e tente de novo. Se continuar, peça o link de novo pra empresa.</p>
      <button class="btn" id="pub-tentar">Tentar de novo</button></section>`);
  const d=pubRemoto.dados,emp=d.empresa||{};
  const status=d.status==="alteracao_solicitada"?"alteracao":d.status;
  const expiraData=d.expira_em?String(d.expira_em).slice(0,10):null;
  const expirado=status==="expirado";
  const decidido=["aprovado","recusado","alteracao"].includes(status);
  const podeResponder=["enviado","visualizado"].includes(status);
  const itens=(d.itens||[]).map(i=>({desc:i.descricao,qtd:Number(i.quantidade)||1,
    valorCent:i.valor_unitario_centavos}));
  const oPseudo={itens,descontoCent:d.desconto_centavos||0};
  return `<div class="public-wrap"><div class="public-col">
    <div class="public-brand"><div class="logo-mark">${icons.floco}</div>
      <div><b>${esc(emp.nome||"")}</b><div class="faint small">${esc(emp.cidade||"")}</div></div></div>
    <section class="card stack">
      <div><h1>Orçamento ORC-${esc(d.numero)}</h1>
      <p class="muted">Olá, ${esc(d.cliente?.nome||"")}. Confira a proposta e responda aqui mesmo, sem instalar nada.</p></div>
      ${chip(STATUS_ORC,status)}
      <div class="kv">
        <div><div class="k">Serviço</div><div class="v">${esc(d.servico_tipo||"")}</div></div>
        <div><div class="k">Equipamento</div><div class="v">${d.equipamento?esc(d.equipamento):"—"}</div></div>
        <div><div class="k">Garantia</div><div class="v">${esc(d.garantia_dias)} dias</div></div>
      </div>
      ${d.descricao?`<p class="muted">${esc(d.descricao)}</p>`:""}
      ${itensHtml(oPseudo)}
      <p class="faint small">${expiraData?`Proposta válida até ${fmtData(expiraData)}.`:""} Pagamento combinado com a empresa${status==="aprovado"&&emp.pix_chave?` · Pix: ${esc(emp.pix_chave)}`:""}.</p>
      ${emp.whatsapp?`<div class="row"><a class="btn ghost sm" target="_blank" rel="noopener" href="${esc(waLink(emp.whatsapp,`Olá! Sobre o orçamento ORC-${d.numero}…`))}">Falar com a empresa no WhatsApp</a></div>`:""}
    </section>
    ${decidido?`<div class="notice ${status==="aprovado"?"ok":"info"}">
      ${status==="aprovado"?"Você aprovou este orçamento. A empresa vai agendar a visita e te chamar no WhatsApp."
        :status==="recusado"?"Você recusou este orçamento. Se mudar de ideia, chame a empresa no WhatsApp."
        :"Você pediu uma alteração. A empresa vai ajustar e te mandar a nova versão."}</div>`
      :expirado?`<div class="notice warn">Esta proposta expirou. Peça uma atualizada pra empresa no WhatsApp.</div>`
      :`<p class="faint small" style="text-align:center">Ao aprovar, você confirma o serviço e o valor acima. Nada é cobrado agora.</p>`}
  </div></div>
  ${podeResponder?`<div class="public-cta">
    <button class="btn danger" id="pub-recusar">Recusar</button>
    <button class="btn ghost" id="pub-alterar">Pedir alteração</button>
    <button class="btn" id="pub-aprovar">Aprovar ${brl(d.total_centavos)}</button>
  </div>`:""}`;
}
function ligarPublicaRemota(tok){
  $("#pub-tentar")?.addEventListener("click",()=>{
    pubRemoto=null;buscarPublicoRemoto(tok);render()});
  if(!pubRemoto||pubRemoto.estado!=="ok")return;
  const d=pubRemoto.dados;
  let enviando=false;
  const decidir=async(decisao,mensagem)=>{
    if(enviando)return;enviando=true;
    try{
      const{ok,status,dados}=await chamarFuncaoPublica(
        {acao:"decidir",token:tok,decisao,mensagem:mensagem||undefined});
      if(ok&&dados?.status){
        /* busca de novo pra refletir o estado final (e o Pix, se aprovado) */
        const novo=await chamarFuncaoPublica({acao:"obter",token:tok})
          .catch(()=>null);
        if(novo?.ok&&novo.dados?.numero!=null)
          pubRemoto={token:tok,estado:"ok",dados:novo.dados};
        else if(pubRemoto?.dados)
          pubRemoto.dados.status=dados.status;
        render();
        toast(decisao==="aprovado"?"Orçamento aprovado. Obrigado!"
          :decisao==="recusado"?"Resposta registrada.":"Pedido enviado pra empresa.");
      }else if(status===409){
        pubRemoto=null;buscarPublicoRemoto(tok);render();
        toast("Esta proposta já foi respondida ou expirou.");
      }else if(status===429){
        toast("Muitas tentativas. Espere alguns minutos e tente de novo.");
      }else{
        toast("Não consegui enviar sua resposta. Confira a internet e tente de novo.");
      }
    }catch(_){
      toast("Sem conexão. Sua resposta não foi enviada — tente de novo.");
    }finally{enviando=false}
  };
  $("#pub-aprovar")?.addEventListener("click",async()=>{
    const ok=await confirmar({titulo:`Aprovar ${brl(d.total_centavos)}?`,
      texto:"A empresa recebe sua aprovação e te chama no WhatsApp pra agendar. Nada é cobrado agora.",
      confirmarLabel:"Sim, aprovar"});
    if(ok)decidir("aprovado");
  });
  $("#pub-recusar")?.addEventListener("click",async()=>{
    const motivo=await confirmar({titulo:"Recusar orçamento?",
      texto:"Você pode contar o motivo (opcional). Isso não cancela nenhum serviço já feito.",
      confirmarLabel:"Recusar",perigo:true,
      campo:{label:"Motivo (opcional)",tipo:"textarea",placeholder:"Ex.: achei caro, vou esperar o verão…"}});
    if(motivo!==null)decidir("recusado",motivo||null);
  });
  $("#pub-alterar")?.addEventListener("click",async()=>{
    const texto=await confirmar({titulo:"O que você quer alterar?",
      confirmarLabel:"Enviar pedido",
      campo:{label:"Descreva a alteração",tipo:"textarea",obrigatorio:true,
        placeholder:"Ex.: pode tirar o deslocamento? Consigo pagar metade agora…",
        erro:"Escreva o que quer alterar pra empresa entender."}});
    if(texto)decidir("alteracao",texto);
  });
}

/* Página pública: isolada, só esta proposta, sem menu/busca/dados da empresa */
function screenPublica(tokenUrl,preview=false){
  const o=state.orcamentos.find(x=>x.token===tokenUrl);
  const cfg=state.config;
  if(!o){
    if(preview)return `<div class="public-wrap"><div class="public-col">
      <section class="card stack" style="text-align:center;align-items:center">
        <h1>Link inválido ou expirado</h1>
        <p class="muted">Peça um link novo pra empresa pelo WhatsApp.</p></section></div></div>`;
    buscarPublicoRemoto(tokenUrl);
    return screenPublicaRemota(tokenUrl);
  }
  const c=cliente(o.clienteId),e=equip(o.equipamentoId);
  const expira=expiraEm(o);
  const expirado=orcExpirado(o);
  const decidido=["aprovado","recusado","alteracao"].includes(o.status);
  const podeResponder=!preview&&aguardandoOrc(o);
  return `<div class="public-wrap"><div class="public-col">
    <div class="public-brand"><div class="logo-mark">${icons.floco}</div>
      <div><b>${esc(cfg.empresa)}</b><div class="faint small">${esc(cfg.cidade)}</div></div></div>
    ${preview?`<div class="notice info"><b>Prévia do dono — só leitura.</b> Nada aqui altera a proposta e o cliente não vê esta faixa.</div>`:""}
    <section class="card stack">
      <div><h1>Orçamento ORC-${o.numero}</h1>
      <p class="muted">Olá, ${esc(c?.nome||"")}. Confira a proposta e responda aqui mesmo, sem instalar nada.</p></div>
      ${chipOrc(o)}
      <div class="kv">
        <div><div class="k">Serviço</div><div class="v">${esc(o.servico)}</div></div>
        <div><div class="k">Equipamento</div><div class="v">${e?esc(e.descricao):"—"}</div></div>
        <div><div class="k">Endereço</div><div class="v">${esc(c?.endereco||"—")}</div></div>
        <div><div class="k">Garantia</div><div class="v">${o.garantiaDias} dias</div></div>
      </div>
      ${o.descricao?`<p class="muted">${esc(o.descricao)}</p>`:""}
      ${itensHtml(o)}
      <p class="faint small">${expira?`Proposta válida até ${fmtData(expira)}.`:""} Pagamento combinado com a empresa${o.status==="aprovado"&&cfg.pix?` · Pix: ${esc(cfg.pix)}`:""}.</p>
      <div class="row"><button class="btn ghost sm" id="pub-pdf">Baixar orçamento em PDF</button>
      ${cfg.whatsEmpresa?`<a class="btn ghost sm" target="_blank" rel="noopener" href="${esc(waLink(cfg.whatsEmpresa,`Olá! Sobre o orçamento ORC-${o.numero}…`))}">Falar com a empresa no WhatsApp</a>`:""}</div>
    </section>
    ${decidido?`<div class="notice ${o.status==="aprovado"?"ok":"info"}">
      ${o.status==="aprovado"?"Você aprovou este orçamento. A empresa vai agendar a visita e te chamar no WhatsApp."
        :o.status==="recusado"?"Você recusou este orçamento. Se mudar de ideia, chame a empresa no WhatsApp."
        :"Você pediu uma alteração. A empresa vai ajustar e te mandar a nova versão."}</div>`
      :expirado?`<div class="notice warn">Esta proposta expirou. Peça uma atualizada pra empresa no WhatsApp.</div>`
      :o.status==="rascunho"?`<div class="notice info">Esta proposta ainda não foi enviada oficialmente pela empresa, então não dá pra aprovar por aqui. Aguarde o envio.</div>`
      :preview?`<p class="faint small" style="text-align:center">Na tela do cliente, aqui aparecem Aprovar, Pedir alteração e Recusar.</p>`
      :`<p class="faint small" style="text-align:center">Ao aprovar, você confirma o serviço e o valor acima. Nada é cobrado agora.</p>`}
  </div></div>
  ${podeResponder?`<div class="public-cta">
    <button class="btn danger" id="pub-recusar">Recusar</button>
    <button class="btn ghost" id="pub-alterar">Pedir alteração</button>
    <button class="btn" id="pub-aprovar">Aprovar ${brl(totalOrc(o))}</button>
  </div>`:""}`;
}
function ligarPublica(tokenUrl,preview=false){
  const o=state.orcamentos.find(x=>x.token===tokenUrl);
  if(!o){if(!preview)ligarPublicaRemota(tokenUrl);return}
  $("#pub-pdf")?.addEventListener("click",()=>baixarPdfOrcamento(o));
  if(preview)return;
  if(o.status==="enviado"&&!orcExpirado(o)){o.status="visualizado";o.visualizadoEm=hojeISO();
    registrar(o,"Cliente visualizou a proposta");save()}
  const aindaPode=()=>{if(!aguardandoOrc(o)){toast(orcExpirado(o)?"Esta proposta expirou.":"Esta proposta não está aguardando resposta.");render();return false}return true};
  $("#pub-aprovar")?.addEventListener("click",async()=>{
    const ok=await confirmar({titulo:`Aprovar ${brl(totalOrc(o))}?`,
      texto:"A empresa recebe sua aprovação e te chama no WhatsApp pra agendar. Nada é cobrado agora.",
      confirmarLabel:"Sim, aprovar"});
    if(!ok||!aindaPode())return;
    o.status="aprovado";o.decididoEm=hojeISO();
    o.decisoes=o.decisoes||[];o.decisoes.push({id:uid(),decisao:"aprovado",mensagem:null,versao:o.versao,data:hojeISO()});
    registrar(o,"Aprovado pelo cliente no link");
    if(!state.ordens.some(x=>x.orcamentoId===o.id)){
      state.ordens.push({id:uid(),numero:state.seqOs++,orcamentoId:o.id,clienteId:o.clienteId,
        equipamentoId:o.equipamentoId,servico:o.servico,descricao:o.descricao,valorCent:totalOrc(o),status:"aberta",
        itensSnapshot:JSON.parse(JSON.stringify(o.itens)),descontoSnapshotCent:o.descontoCent,retornoGarantia:false,retornoDeOsId:null,execucoesAnteriores:[],
        agendamento:null,pagamentos:[],vencimento:null,garantiaDias:o.garantiaDias,pecaNota:null,
        execucao:execVazia(1),concluidaEm:null,canceladaEm:null,cancelamentoMotivo:null,
        historico:[{id:uid(),data:hojeISO(),texto:"OS aberta a partir do orçamento aprovado pelo cliente"}]});
    }
    save();render();toast("Orçamento aprovado. Obrigado!");
  });
  $("#pub-recusar")?.addEventListener("click",async()=>{
    const motivo=await confirmar({titulo:"Recusar orçamento?",
      texto:"Você pode contar o motivo (opcional). Isso não cancela nenhum serviço já feito.",
      confirmarLabel:"Recusar",perigo:true,
      campo:{label:"Motivo (opcional)",tipo:"textarea",placeholder:"Ex.: achei caro, vou esperar o verão…"}});
    if(motivo===null||!aindaPode())return;
    o.status="recusado";o.recusaMotivo=motivo||null;o.decididoEm=hojeISO();
    o.decisoes=o.decisoes||[];o.decisoes.push({id:uid(),decisao:"recusado",mensagem:motivo||null,versao:o.versao,data:hojeISO()});
    registrar(o,"Recusado pelo cliente"+(motivo?`: ${motivo}`:""));
    save();render();toast("Resposta registrada.");
  });
  $("#pub-alterar")?.addEventListener("click",async()=>{
    const texto=await confirmar({titulo:"O que você quer alterar?",
      confirmarLabel:"Enviar pedido",
      campo:{label:"Descreva a alteração",tipo:"textarea",obrigatorio:true,
        placeholder:"Ex.: pode tirar o deslocamento? Consigo pagar metade agora…",
        erro:"Escreva o que quer alterar pra empresa entender."}});
    if(!texto||!aindaPode())return;
    o.status="alteracao";o.alteracaoTexto=texto;o.decididoEm=hojeISO();
    o.decisoes=o.decisoes||[];o.decisoes.push({id:uid(),decisao:"alteracao",mensagem:texto,versao:o.versao,data:hojeISO()});
    registrar(o,`Cliente pediu alteração: ${texto}`);
    save();render();toast("Pedido enviado pra empresa.");
  });
}

/* ---------------- Ordens de serviço ---------------- */
function linhaOs(os){
  const c=cliente(os.clienteId),e=equip(os.equipamentoId);
  const quando=os.agendamento?`${fmtDataCurta(os.agendamento.data)} · ${os.agendamento.janela} · ${os.agendamento.tecnico}`
    :"Falta agendar";
  return `<a class="list-row cols-os" href="#/os/${os.id}">
    <span class="cell-id">OS-${os.numero}</span>
    <span class="cell-main-wrap"><span class="cell-main">${esc(c?.nome||"Cliente removido")}</span>
      <span class="cell-sub" style="display:block">${esc(os.servico)}${e?" · "+esc(e.descricao):""}</span></span>
    <span class="cell-when hide-mid"><span class="cell-sub">${esc(quando)}</span></span>
    <span class="cell-status">${chip(STATUS_OS,os.status)}</span>
    <span class="cell-value price">${brl(os.valorCent)}</span></a>`;
}
function screenOrdens(){
  const lista=[...state.ordens].sort((a,b)=>b.numero-a.numero)
    .filter(o=>filtroOs==="todos"||o.status===filtroOs);
  const cont=st=>state.ordens.filter(o=>o.status===st).length;
  return shell(`
  <div class="page-head"><div><h1>Ordens de serviço</h1>
    <p class="sub">Só entra aqui o que o cliente já aprovou.</p></div></div>
  <div class="filters" role="group" aria-label="Filtrar por status">
    ${[["todos","Todas",state.ordens.length],["aberta","Abertas",cont("aberta")],
       ["agendada","Agendadas",cont("agendada")],["em_execucao","Em execução",cont("em_execucao")],
       ["aguardando_peca","Aguardando peça",cont("aguardando_peca")],
       ["concluida","Concluídas",cont("concluida")],["cancelada","Canceladas",cont("cancelada")]]
      .map(([v,l,n])=>`<button class="filter ${filtroOs===v?"active":""}" aria-pressed="${filtroOs===v}" data-filtro-os="${v}">${l} <span class="count">${n}</span></button>`).join("")}
  </div>
  <section class="card"><div class="list">
    <div class="list-head cols-os"><span>Nº</span><span>Cliente / serviço</span><span class="hide-mid">Quando</span><span>Status</span><span class="cell-right">Valor</span></div>
    ${lista.length?lista.map(linhaOs).join(""):`<div class="empty">Nenhuma ordem neste filtro.
      Ordem nasce de orçamento aprovado pelo cliente.
      <a class="btn" href="#/novo-orcamento">+ Novo orçamento</a></div>`}
  </div></section>`,"ordens");
}
function cabecalhoOs(os){
  const c=cliente(os.clienteId);
  return `<div class="page-head"><div><h1>OS-${os.numero} · ${esc(c?.nome||"")}</h1>
    <p class="sub">${esc(os.servico)} · ${brl(os.valorCent)}${saldoOs(os)>0&&os.status!=="cancelada"?` · saldo ${brl(saldoOs(os))}`:""}</p></div>
    <div class="spacer"></div>${chip(STATUS_OS,os.status)}</div>`;
}
function screenOs(id){
  const os=osById(id);
  if(!os)return shell(`<div class="empty card"><h1>Ordem não encontrada</h1>
    <a class="btn" href="#/ordens">Voltar às ordens</a></div>`,"ordens");
  const c=cliente(os.clienteId),e=equip(os.equipamentoId),orc=orcById(os.orcamentoId);
  const cfg=state.config;
  const msgCobrar=`Olá, ${c?.nome||""}! Passando sobre a OS-${os.numero} (${os.servico}): saldo de ${brl(saldoOs(os))}${cfg.pix?`. Pix: ${cfg.pix}`:""}. Qualquer dúvida me chama aqui.`;
  return shell(`
  ${cabecalhoOs(os)}
  <div class="grid-2">
    <section class="card stack"><h2>Dados do atendimento</h2>
      <div class="kv">
        <div><div class="k">Cliente</div><div class="v"><a href="#/cliente/${c?.id}">${esc(c?.nome||"—")}</a><br>
          <span class="faint small">${esc(fmtFone(c?.fone))}</span></div></div>
        <div><div class="k">Endereço</div><div class="v">${esc(c?.endereco||"—")}</div></div>
        <div><div class="k">Equipamento</div><div class="v">${e?`<a href="#/equipamento/${e.id}">${esc(e.descricao)}</a>`:"—"}</div></div>
        <div><div class="k">Origem</div><div class="v">${orc?`<a href="#/orcamento/${orc.id}">Orçamento ORC-${orc.numero}</a> aprovado`:"Manual"}</div></div>
        <div><div class="k">Agendamento</div><div class="v">${os.agendamento
          ?`${fmtData(os.agendamento.data)} · ${esc(os.agendamento.janela)} · ${esc(os.agendamento.tecnico)}`:"Falta agendar"}</div></div>
        <div><div class="k">Garantia</div><div class="v">${os.garantiaDias} dias${os.concluidaEm?` · até ${fmtData(addDias(os.concluidaEm,os.garantiaDias))}`:""}</div></div>
      </div>
      ${os.itensSnapshot?.length?itensHtml({itens:os.itensSnapshot,descontoCent:os.descontoSnapshotCent||0}):orc?itensHtml(orc):""}
      <p class="faint small">Itens congelados da proposta aprovada — editar o orçamento depois não muda esta OS.</p>
      <div class="row no-print">
        <a class="btn ghost sm" href="tel:+55${soDigitos(c?.fone)}">Ligar</a>
        <a class="btn ghost sm" target="_blank" rel="noopener" href="${esc(waLink(c?.fone,`Olá, ${c?.nome||""}! Sobre a OS-${os.numero} (${os.servico})…`))}">WhatsApp</a>
        ${c?.endereco?`<a class="btn ghost sm" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.endereco)}">Mapa</a>`:""}
      </div>
    </section>
    <section class="card stack no-print"><h2>Ações</h2>
      ${["aberta","agendada","aguardando_peca"].includes(os.status)?`
      <form id="form-agendar" class="stack">
        <div class="grid-3">
          <div class="field"><label for="ag-data">Data</label>
            <input id="ag-data" type="date" value="${os.agendamento?.data||hojeISO()}" min="${hojeISO()}"></div>
          <div class="field"><label for="ag-janela">Janela</label>
            <select id="ag-janela">${["08h–10h","09h–11h","11h–13h","13h–15h","15h–17h","17h–19h"]
              .map(j=>`<option ${os.agendamento?.janela===j?"selected":""}>${j}</option>`).join("")}</select></div>
          <div class="field"><label for="ag-tecnico">Técnico</label>
            <select id="ag-tecnico">${cfg.tecnicos.map(t=>`<option ${os.agendamento?.tecnico===t?"selected":""}>${esc(t)}</option>`).join("")}</select></div>
        </div>
        <button class="btn soft" type="submit">${os.agendamento?"Reagendar":"Agendar visita"}</button>
      </form>`:""}
      <div class="row">
        ${["agendada","em_execucao"].includes(os.status)?`<a class="btn" href="#/os/${os.id}/campo">Abrir execução em campo</a>`:""}
        ${os.status==="aberta"?`<span class="notice info">Agende a visita acima pra liberar a execução em campo.</span>`:""}
        ${os.status==="concluida"?`<a class="btn" href="#/os/${os.id}/comprovante">Ver comprovante</a>
          <button class="btn ghost" id="reabrir">Reabrir OS</button>`:""}
        ${["agendada","em_execucao"].includes(os.status)?`<button class="btn ghost" id="aguardar-peca">Aguardando peça</button>`:""}
        ${os.status==="aguardando_peca"?`<button class="btn soft" id="peca-chegou">Peça chegou</button>`:""}
        ${os.status!=="cancelada"&&os.status!=="concluida"?`<button class="btn danger" id="cancelar-os">Cancelar OS</button>`:""}
        ${os.status==="cancelada"?`<button class="btn soft" id="reabrir">Reabrir OS</button>`:""}
      </div>
      <h3>Pagamento</h3>
      <div class="kv">
        <div><div class="k">Valor</div><div class="v">${brl(os.valorCent)}</div></div>
        <div><div class="k">Recebido</div><div class="v">${brl(pagoOs(os))}</div></div>
        <div><div class="k">Saldo</div><div class="v">${brl(saldoOs(os))}</div></div>
        <div><div class="k">Vencimento</div><div class="v">${os.vencimento?fmtData(os.vencimento):"—"}</div></div>
      </div>
      ${os.pagamentos.length?`<div class="list">${os.pagamentos.map(p=>`<div class="att-item">
        <div class="att-main"><div class="cell-main">${brl(p.valorCent)} · ${esc(p.forma)}${p.estornado?' <span class="chip bad">Estornado</span>':""}</div>
        <div class="cell-sub">${fmtData(p.data)}${p.estornado?` · estornado em ${fmtData(p.estornadoEm)}`:""}</div></div>
        ${p.estornado?"":`<button class="btn sm danger" data-estornar="${p.id}">Estornar</button>`}</div>`).join("")}</div>`:""}
      ${saldoOs(os)>0&&os.status!=="cancelada"?`<div class="row">
        <button class="btn" id="registrar-pagamento">Registrar pagamento</button>
        <a class="btn ghost" target="_blank" rel="noopener" href="${esc(waLink(c?.fone,msgCobrar))}">Cobrar no WhatsApp</a>
      </div>`:""}
    </section>
  </div>
  <section class="card"><div class="card-head"><h2>Histórico</h2></div>
    <div class="timeline">${os.historico.map(h=>`<div class="tl-item"><span class="tl-dot"></span>
      <div><div>${esc(h.texto)}</div><div class="faint small">${fmtData(h.data)}</div></div></div>`).join("")}</div>
  </section>`,"ordens");
}
async function registrarPagamento(os){
  const saldo=saldoOs(os);
  const valor=await confirmar({titulo:`Registrar pagamento — OS-${os.numero}`,
    texto:`Saldo atual: ${brl(saldo)}. Pagamento parcial é aceito; o saldo atualiza na hora.`,
    confirmarLabel:"Registrar",
    campo:{label:"Valor recebido (R$)",inputmode:"decimal",valor:(saldo/100).toFixed(2).replace(".",","),
      obrigatorio:true,validar:v=>{const c=parseMoney(v);
        if(c===null||c<=0)return "Valor inválido. Ex.: 250,00";
        if(c>saldo)return `Maior que o saldo (${brl(saldo)}).`;return null}}});
  if(!valor)return;
  const forma=await confirmar({titulo:"Forma de pagamento",confirmarLabel:"Confirmar",
    campo:{label:"Forma",valor:"Pix",obrigatorio:true}});
  if(forma===null)return;
  const antes=snapshot();
  const cent=parseMoney(valor);
  os.pagamentos.push({id:uid(),valorCent:cent,forma,data:hojeISO(),estornado:false,estornadoEm:null,estornoMotivo:null});
  registrar(os,`Pagamento de ${brl(cent)} recebido (${forma})`);
  save();render();
  toastDesfazer(`Pagamento de ${brl(cent)} registrado. Saldo: ${brl(saldoOs(os))}.`,antes);
}
function ligarOs(id){
  const os=osById(id);if(!os)return;
  $("#form-agendar")?.addEventListener("submit",async e=>{
    e.preventDefault();
    const data=$("#ag-data").value,janela=$("#ag-janela").value,tecnico=$("#ag-tecnico").value;
    if(!data){toast("Escolha a data da visita.");return}
    if(data<hojeISO()){toast("Não dá pra agendar no passado. Escolha hoje ou depois.");return}
    const [ini,fim]=janelaMin(janela)||[0,0];
    const conflito=state.ordens.find(o=>{if(o.id===os.id||o.agendamento?.data!==data
      ||o.agendamento?.tecnico!==tecnico||!["agendada","em_execucao","aguardando_peca"].includes(o.status))return false;
      const j=janelaMin(o.agendamento.janela);return j&&ini<j[1]&&j[0]<fim});
    if(conflito){
      const ok=await confirmar({titulo:"Conflito de agenda",
        texto:`${tecnico} já tem a OS-${conflito.numero} (${cliente(conflito.clienteId)?.nome}) em ${fmtData(data)}, ${janela}. Agendar mesmo assim?`,
        confirmarLabel:"Agendar mesmo assim",perigo:true});
      if(!ok)return;
    }
    const antes=snapshot();
    os.agendamento={data,janela,tecnico,visitaId:os.agendamento?.visitaId||uid()};
    if(os.status==="aberta"||os.status==="aguardando_peca")os.status="agendada";
    registrar(os,`Visita agendada: ${fmtData(data)}, ${janela} (${tecnico})`);
    save();render();
    toastDesfazer(`Visita agendada: ${fmtData(data)}, ${janela}.`,antes);
  });
  $("#registrar-pagamento")?.addEventListener("click",()=>registrarPagamento(os));
  $$("[data-estornar]").forEach(b=>b.onclick=async()=>{
    const p=os.pagamentos.find(x=>x.id===b.dataset.estornar);if(!p)return;
    const ok=await confirmar({titulo:"Estornar pagamento?",
      texto:`${brl(p.valorCent)} (${p.forma}) volta pro saldo da OS-${os.numero}.`,
      confirmarLabel:"Estornar",perigo:true});
    if(!ok)return;
    const antes=snapshot();
    p.estornado=true;p.estornadoEm=hojeISO();p.estornoMotivo="Estornado pelo usuário";
    registrar(os,`Pagamento de ${brl(p.valorCent)} estornado (lançamento preservado)`);
    save();render();toastDesfazer("Pagamento estornado.",antes);
  });
  $("#cancelar-os")?.addEventListener("click",async()=>{
    const motivo=await confirmar({titulo:`Cancelar OS-${os.numero}?`,
      texto:pagoOs(os)>0
        ?`Atenção: já foram recebidos ${brl(pagoOs(os))} nesta OS. Cancelar não devolve o dinheiro — combine a devolução com o cliente e registre. O histórico fica guardado.`
        :"O histórico fica guardado e dá pra reabrir depois.",
      confirmarLabel:"Cancelar OS",perigo:true,
      campo:{label:"Motivo",tipo:"textarea",obrigatorio:true,placeholder:"Ex.: cliente desistiu, equipamento trocado…",
        erro:"Informe o motivo do cancelamento."}});
    if(!motivo)return;
    const antes=snapshot();
    os.status="cancelada";os.canceladaEm=hojeISO();os.cancelamentoMotivo=motivo;
    registrar(os,`OS cancelada: ${motivo}`);
    save();render();toastDesfazer(`OS-${os.numero} cancelada.`,antes);
  });
  $("#reabrir")?.addEventListener("click",async()=>{
    const ok=await confirmar({titulo:`Reabrir OS-${os.numero}?`,
      texto:"Ela volta pra aberta e precisa ser reagendada. Checklist, fotos e assinatura da execução anterior são arquivados — a nova execução começa limpa, sem reaproveitar aceite antigo.",
      confirmarLabel:"Reabrir"});
    if(!ok)return;
    const antes=snapshot();
    os.execucoesAnteriores=os.execucoesAnteriores||[];
    if(os.execucao&&(os.execucao.assinatura||os.execucao.fotoAntes||Object.keys(os.execucao.checklist||{}).length))
      os.execucoesAnteriores.push({arquivadaEm:hojeISO(),concluidaEm:os.concluidaEm,execucao:os.execucao});
    os.execucao=execVazia(os.execucoesAnteriores.length+1);
    os.status="aberta";os.agendamento=null;os.concluidaEm=null;os.vencimento=null;
    os.canceladaEm=null;os.cancelamentoMotivo=null;
    registrar(os,"OS reaberta (execução anterior arquivada)");save();render();
    toastDesfazer(`OS-${os.numero} reaberta.`,antes);
  });
  $("#aguardar-peca")?.addEventListener("click",async()=>{
    const nota=await confirmar({titulo:"Aguardando qual peça?",confirmarLabel:"Registrar",
      campo:{label:"Peça e previsão",obrigatorio:true,placeholder:"Ex.: placa inverter — chega sexta",
        erro:"Informe a peça."}});
    if(!nota)return;
    os.status="aguardando_peca";os.pecaNota=nota;
    registrar(os,`Aguardando peça: ${nota}`);save();render();toast("OS marcada como aguardando peça.");
  });
  $("#peca-chegou")?.addEventListener("click",()=>{
    const visitaFutura=os.agendamento&&os.agendamento.data>=hojeISO();
    os.status=visitaFutura?"agendada":"aberta";
    if(!visitaFutura)os.agendamento=null;
    os.pecaNota=null;
    registrar(os,visitaFutura?"Peça chegou — visita mantida":"Peça chegou — falta reagendar a visita");
    save();render();
    toast(visitaFutura?"Peça registrada. Visita mantida.":"Peça registrada. Agende a visita aqui na OS.");
  });
}

/* ---------------- Campo: checklist/foto/assinatura POR OS ---------------- */
function screenCampo(id){
  const os=osById(id);
  if(!os)return shell(`<div class="empty card"><h1>Ordem não encontrada</h1>
    <a class="btn" href="#/ordens">Voltar às ordens</a></div>`,"ordens");
  const c=cliente(os.clienteId),e=equip(os.equipamentoId);
  if(!["agendada","em_execucao"].includes(os.status)){
    return shell(`${cabecalhoOs(os)}
    <section class="card stack"><h2>Execução indisponível</h2>
      <p class="muted">Esta OS está como “${esc(STATUS_OS[os.status][0])}”. Só executa OS agendada ou em execução — orçamento sem aprovação nunca entra em campo.</p>
      <div class="row"><a class="btn" href="#/os/${os.id}">Voltar pra OS-${os.numero}</a></div>
    </section>`,"ordens");
  }
  const ex=os.execucao;ex.checklistNA=ex.checklistNA||{};
  const itens=ex.checklistRotulos||CHECKLISTS[os.servico]||CHECKLISTS["Manutenção preventiva"];
  const travado=os.status!=="em_execucao";
  return shell(`
  ${cabecalhoOs(os)}
  <section class="card stack">
    <div class="kv">
      <div><div class="k">Cliente</div><div class="v">${esc(c?.nome||"—")}</div></div>
      <div><div class="k">Endereço</div><div class="v">${esc(c?.endereco||"—")}</div></div>
      <div><div class="k">Equipamento</div><div class="v">${esc(e?.descricao||"—")}</div></div>
      <div><div class="k">Visita</div><div class="v">${os.agendamento?`${fmtData(os.agendamento.data)} · ${esc(os.agendamento.janela)} · ${esc(os.agendamento.tecnico)}`:"—"}</div></div>
    </div>
    <div class="row no-print">
      ${os.status==="agendada"?`<button class="btn" id="iniciar">Iniciar execução</button>`:""}
      <a class="btn ghost sm" href="tel:+55${soDigitos(c?.fone)}">Ligar pro cliente</a>
      ${c?.endereco?`<a class="btn ghost sm" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.endereco)}">Mapa</a>`:""}
      <button class="btn ghost sm" id="campo-peca">Faltou peça</button>
      <a class="btn ghost sm" href="#/os/${os.id}">Detalhe da OS</a>
    </div>
  </section>
  ${travado?`<div class="notice info">Toque em <b>Iniciar execução</b> pra liberar checklist, fotos e aceite. Nada é marcado antes de começar.</div>`:""}
  <section class="card stack"><h2>Checklist — ${esc(os.servico)}</h2>
    <div>${itens.map((item,i)=>`<div class="check-item">
      <label style="display:flex;gap:12px;flex:1;cursor:pointer">
      <input type="checkbox" data-check="${i}" ${ex.checklist[i]?"checked":""} ${travado||ex.checklistNA[i]?"disabled":""}>
      <span>${esc(item)}</span></label>
      <label class="small faint" style="display:flex;gap:6px;align-items:center;cursor:pointer">
      <input type="checkbox" data-check-na="${i}" ${ex.checklistNA[i]?"checked":""} ${travado?"disabled":""} style="width:20px;height:20px;min-height:20px">Não se aplica</label>
      </div>`).join("")}</div>
  </section>
  <section class="card stack"><h2>Fotos do serviço</h2>
    <div class="photo-grid">
      ${[["fotoAntes","Antes"],["fotoDepois","Depois"]].map(([campo,label])=>`
      <div class="photo-slot"><b>${label}</b>
        ${ex[campo]?`<img src="${esc(ex[campo])}" alt="Foto ${label.toLowerCase()} do serviço da OS-${os.numero}">`
          :`<p class="muted small">Nenhuma foto ainda. A foto é reduzida no aparelho e sem localização.</p>`}
        <label class="btn ghost sm upload-label" style="cursor:pointer">${ex[campo]?"Trocar foto":"Enviar foto "+label.toLowerCase()}
          <input type="file" accept="image/jpeg,image/png,image/webp" data-foto="${campo}" class="sr-only-input" ${travado?"disabled":""} aria-label="Enviar foto ${label.toLowerCase()}"></label>
      </div>`).join("")}
    </div>
  </section>
  <section class="card stack"><h2>Aceite do cliente</h2>
    <p class="muted small">Assinatura na tela é registro de aceite do serviço, não certificado digital.</p>
    <canvas class="signature" id="assinatura" width="900" height="340" role="img" aria-label="Área de assinatura do cliente. Sem toque ou mouse, use o aceite digitado abaixo."></canvas>
    <div class="field"><label for="aceite-nome">Ou aceite digitado (teclado / cliente sem assinar na tela)</label>
      <div class="row"><input id="aceite-nome" style="flex:1 1 220px" placeholder="Nome de quem aceitou" value="${esc(ex.aceiteDigitado||"")}" ${travado?"disabled":""}>
      <button class="btn ghost sm" id="registrar-aceite" ${travado?"disabled":""}>Registrar aceite</button></div>
      ${ex.aceiteDigitado?`<span class="hint">Aceite digitado registrado: ${esc(ex.aceiteDigitado)}</span>`:""}</div>
    <div class="row">
      <button class="btn ghost sm" id="limpar-assinatura" ${travado?"disabled":""}>Limpar assinatura</button>
      <span class="small ${ex.assinatura?"":"faint"}" id="assinatura-status">${ex.assinatura?"Assinatura registrada nesta OS.":"Ainda sem assinatura."}</span>
    </div>
    <label class="check-item"><input type="checkbox" id="cliente-ausente" ${ex.clienteAusente?"checked":""} ${travado?"disabled":""}>
      <span>Cliente ausente na conclusão (ex.: portaria/condomínio)</span></label>
    <div class="field" id="ausente-box" ${ex.clienteAusente?"":"hidden"}>
      <label for="ausente-motivo">Quem recebeu / motivo da ausência</label>
      <input id="ausente-motivo" value="${esc(ex.ausenteMotivo||"")}" placeholder="Ex.: entregue ao porteiro Carlos" ${travado?"disabled":""}>
    </div>
    <div class="field"><label for="observacoes">Observações do técnico</label>
      <textarea id="observacoes" placeholder="Ex.: dreno desobstruído, testar em 7 dias…" ${travado?"disabled":""}>${esc(ex.observacoes||"")}</textarea></div>
    <div class="field"><label for="vencimento-dias">Vencimento do saldo (combinado com o cliente)</label>
      <select id="vencimento-dias" ${travado?"disabled":""}>
        <option value="0">Na conclusão (hoje)</option>
        <option value="7" selected>7 dias</option><option value="15">15 dias</option><option value="30">30 dias</option>
      </select></div>
    <span class="error" id="campo-erro" role="alert" hidden></span>
    <button class="btn" id="concluir" style="min-height:52px" ${travado?"disabled":""}>Concluir OS-${os.numero} e gerar comprovante</button>
  </section>`,"ordens");
}
function ligarCampo(id){
  const os=osById(id);if(!os||!["agendada","em_execucao"].includes(os.status))return;
  const ex=os.execucao;
  $("#iniciar")?.addEventListener("click",()=>{
    os.status="em_execucao";ex.iniciadaEm=ex.iniciadaEm||hojeISO();
    registrar(os,"Execução iniciada em campo");save();render();
    toast("Execução iniciada.");
  });
  $$("[data-check]").forEach(cb=>cb.addEventListener("change",()=>{
    ex.checklist[cb.dataset.check]=cb.checked;
    ex.checklistMarcadoEm=ex.checklistMarcadoEm||{};
    ex.checklistMarcadoEm[cb.dataset.check]=cb.checked?hojeISO():null;save();
  }));
  $$("[data-check-na]").forEach(cb=>cb.addEventListener("change",()=>{
    ex.checklistNA=ex.checklistNA||{};ex.checklistNA[cb.dataset.checkNa]=cb.checked;
    ex.checklistMarcadoEm=ex.checklistMarcadoEm||{};
    ex.checklistMarcadoEm[cb.dataset.checkNa]=cb.checked?hojeISO():null;
    if(cb.checked)ex.checklist[cb.dataset.checkNa]=false;save();render();
  }));
  $("#registrar-aceite")?.addEventListener("click",()=>{
    const nome=$("#aceite-nome").value.trim();
    if(nome.length<3){toast("Digite o nome de quem aceitou.");return}
    ex.aceiteDigitado=nome;ex.aceiteEm=hojeISO();save();render();toast("Aceite digitado registrado nesta OS.");
  });
  $$("[data-foto]").forEach(input=>input.addEventListener("change",()=>{
    const file=input.files?.[0];if(!file)return;
    if(!/^image\/(jpeg|png|webp)$/.test(file.type)){toast("Envie foto JPG, PNG ou WebP.");return}
    if(file.size>12*1024*1024){toast("Foto muito grande (máx. 12 MB).");return}
    const url=URL.createObjectURL(file);const img=new Image();
    img.onload=()=>{
      const max=1024,escala=Math.min(1,max/Math.max(img.width,img.height));
      const cv=document.createElement("canvas");
      cv.width=Math.round(img.width*escala);cv.height=Math.round(img.height*escala);
      cv.getContext("2d").drawImage(img,0,0,cv.width,cv.height);
      URL.revokeObjectURL(url);
      ex[input.dataset.foto]=cv.toDataURL("image/jpeg",0.75); /* re-encoda menor: mata EXIF/GPS e poupa espaço */
      save();render();toast("Foto registrada nesta OS.");
    };
    img.onerror=()=>{URL.revokeObjectURL(url);toast("Não consegui ler essa foto.")};
    img.src=url;
  }));
  const canvas=$("#assinatura"),ctx=canvas.getContext("2d");
  const corTraco=()=>temaAtual()==="dark"?"#e8f0ec":"#1d2a25";
  const desenharSalva=()=>{
    ctx.clearRect(0,0,canvas.width,canvas.height);
    if(ex.assinatura){const img=new Image();
      img.onload=()=>ctx.drawImage(img,0,0,canvas.width,canvas.height);img.src=ex.assinatura}
  };
  desenharSalva();
  let desenhando=false,ultimo=null,traco=0;
  const pos=e=>{const r=canvas.getBoundingClientRect();
    return{x:(e.clientX-r.left)*canvas.width/r.width,y:(e.clientY-r.top)*canvas.height/r.height}};
  canvas.addEventListener("pointerdown",e=>{if(os.status!=="em_execucao")return;desenhando=true;traco=0;ultimo=pos(e);canvas.setPointerCapture(e.pointerId)});
  canvas.addEventListener("pointermove",e=>{
    if(!desenhando)return;const p=pos(e);
    ctx.strokeStyle=corTraco();ctx.lineWidth=3.4;ctx.lineCap="round";
    traco+=Math.hypot(p.x-ultimo.x,p.y-ultimo.y);
    ctx.beginPath();ctx.moveTo(ultimo.x,ultimo.y);ctx.lineTo(p.x,p.y);ctx.stroke();ultimo=p;
  });
  const parar=()=>{if(!desenhando)return;desenhando=false;
    if(traco<40){desenharSalva();toast("Assinatura muito curta — peça pra assinar de verdade ou use o aceite digitado.");return}
    ex.assinatura=canvas.toDataURL("image/png");save();
    const st=$("#assinatura-status");if(st){st.textContent="Assinatura registrada nesta OS.";st.classList.remove("faint")}};
  canvas.addEventListener("pointerup",parar);canvas.addEventListener("pointercancel",parar);
  $("#limpar-assinatura")?.addEventListener("click",async()=>{
    if(!ex.assinatura)return;
    const ok=await confirmar({titulo:"Limpar assinatura?",confirmarLabel:"Limpar",perigo:true});
    if(!ok)return;
    ex.assinatura=null;save();desenharSalva();
    const st=$("#assinatura-status");if(st)st.textContent="Ainda sem assinatura.";
  });
  $("#cliente-ausente")?.addEventListener("change",e=>{
    ex.clienteAusente=e.target.checked;save();
    $("#ausente-box").hidden=!e.target.checked;
  });
  $("#ausente-motivo")?.addEventListener("input",e=>{ex.ausenteMotivo=e.target.value;save()});
  $("#observacoes")?.addEventListener("input",e=>{ex.observacoes=e.target.value;save()});
  $("#campo-peca")?.addEventListener("click",async()=>{
    const nota=await confirmar({titulo:"Faltou qual peça?",confirmarLabel:"Registrar",
      campo:{label:"Peça e previsão",obrigatorio:true,placeholder:"Ex.: capacitor 35µF — chega amanhã",
        erro:"Informe a peça."}});
    if(!nota)return;
    os.status="aguardando_peca";os.pecaNota=nota;
    registrar(os,`Execução pausada — aguardando peça: ${nota}`);save();
    location.hash="#/os/"+os.id;toast("OS pausada aguardando peça.");
  });
  $("#concluir")?.addEventListener("click",async()=>{
    const itens=ex.checklistRotulos||CHECKLISTS[os.servico]||[];
    const faltando=itens.filter((_,i)=>!ex.checklist[i]&&!(ex.checklistNA||{})[i]);
    const erroEl=$("#campo-erro");
    const falhar=msg=>{erroEl.textContent=msg;erroEl.hidden=false;
      erroEl.scrollIntoView({behavior:"smooth",block:"center"})};
    if(os.status!=="em_execucao")return falhar("Inicie a execução antes de concluir.");
    if(faltando.length)return falhar(`Checklist incompleto: falta “${faltando[0]}”${faltando.length>1?` e mais ${faltando.length-1}`:""}.`);
    if(!ex.fotoAntes||!ex.fotoDepois)return falhar("Envie a foto do antes e a do depois pra concluir.");
    if(!ex.assinatura&&!ex.aceiteDigitado&&!ex.clienteAusente)return falhar("Pegue a assinatura, registre o aceite digitado ou marque cliente ausente.");
    if(ex.clienteAusente&&!ex.ausenteMotivo.trim())return falhar("Informe quem recebeu o serviço na ausência do cliente.");
    const diasVenc=parseInt($("#vencimento-dias")?.value||"7",10);
    const ok=await confirmar({titulo:`Concluir OS-${os.numero}?`,
      texto:saldoOs(os)>0?`Saldo de ${brl(saldoOs(os))} vence ${diasVenc===0?"hoje":`em ${diasVenc} dias`}, como combinado. O comprovante fica pronto pra enviar no WhatsApp.`
        :"Sem saldo pendente. O comprovante fica pronto pra enviar no WhatsApp.",
      confirmarLabel:"Concluir OS"});
    if(!ok)return;
    const antes=snapshot();
    os.status="concluida";os.concluidaEm=hojeISO();
    ex.concluidaEm=hojeISO();ex.aceiteEm=ex.aceiteEm||hojeISO();
    os.vencimento=saldoOs(os)>0?addDias(hojeISO(),diasVenc):null;
    registrar(os,ex.assinatura?"Serviço concluído e assinado pelo cliente":ex.aceiteDigitado?`Serviço concluído com aceite digitado de ${ex.aceiteDigitado}`
      :`Serviço concluído com cliente ausente (${ex.ausenteMotivo})`);
    save();location.hash="#/os/"+os.id+"/comprovante";
    toastDesfazer(`OS-${os.numero} concluída.`,antes);
  });
}
function screenComprovante(id){
  const os=osById(id);
  if(!os)return shell(`<div class="empty card"><h1>Ordem não encontrada</h1>
    <a class="btn" href="#/ordens">Voltar às ordens</a></div>`,"ordens");
  const c=cliente(os.clienteId),e=equip(os.equipamentoId),orc=orcById(os.orcamentoId),ex=os.execucao;
  const cfg=state.config;
  if(os.status!=="concluida")return shell(`${cabecalhoOs(os)}
    <section class="card stack"><h2>Comprovante ainda não existe</h2>
      <p class="muted">Comprovante só é gerado depois de concluir a OS em campo, com checklist, fotos e aceite. Esta OS está como “${esc(STATUS_OS[os.status][0])}”.</p>
      <div class="row"><a class="btn" href="#/os/${os.id}">Voltar pra OS-${os.numero}</a></div>
    </section>`,"ordens");
  const texto=`Comprovante ${cfg.empresa} — OS-${os.numero}\nCliente: ${c?.nome||""}\nServiço: ${os.servico}${e?` (${e.descricao})`:""}\nValor: ${brl(os.valorCent)} · Recebido: ${brl(pagoOs(os))} · Saldo: ${brl(saldoOs(os))}${os.vencimento&&saldoOs(os)>0?`\nVencimento: ${fmtData(os.vencimento)}`:""}${cfg.pix&&saldoOs(os)>0?`\nPix: ${cfg.pix}`:""}\nGarantia: ${os.garantiaDias} dias${os.concluidaEm?` (até ${fmtData(addDias(os.concluidaEm,os.garantiaDias))})`:""}`;
  return shell(`
  <div class="page-head"><div><h1>Comprovante — OS-${os.numero}</h1>
    <p class="sub">${esc(cfg.empresa)} · ${esc(cfg.cidade)}</p></div>
    <div class="spacer"></div>${chip(STATUS_OS,os.status)}</div>
  <section class="card stack">
    <div class="kv">
      <div><div class="k">Cliente</div><div class="v">${esc(c?.nome||"—")}</div></div>
      <div><div class="k">Serviço</div><div class="v">${esc(os.servico)}</div></div>
      <div><div class="k">Equipamento</div><div class="v">${esc(e?.descricao||"—")}</div></div>
      <div><div class="k">Conclusão</div><div class="v">${os.concluidaEm?fmtData(os.concluidaEm):"—"}</div></div>
      <div><div class="k">Técnico</div><div class="v">${esc(os.agendamento?.tecnico||"—")}</div></div>
      <div><div class="k">Garantia</div><div class="v">${os.garantiaDias} dias${os.concluidaEm?` · até ${fmtData(addDias(os.concluidaEm,os.garantiaDias))}`:""}</div></div>
    </div>
    ${os.itensSnapshot?.length?itensHtml({itens:os.itensSnapshot,descontoCent:os.descontoSnapshotCent||0}):orc?itensHtml(orc):""}
    ${ex.observacoes?`<p class="muted"><b>Observações:</b> ${esc(ex.observacoes)}</p>`:""}
    <div class="kv">
      <div><div class="k">Valor</div><div class="v">${brl(os.valorCent)}</div></div>
      <div><div class="k">Recebido</div><div class="v">${brl(pagoOs(os))}</div></div>
      <div><div class="k">Saldo</div><div class="v">${brl(saldoOs(os))}${os.vencimento&&saldoOs(os)>0?` · vence ${fmtData(os.vencimento)}`:""}</div></div>
      <div><div class="k">Aceite</div><div class="v">${ex.assinatura?"Assinado pelo cliente":ex.aceiteDigitado?`Aceite digitado — ${esc(ex.aceiteDigitado)}`:ex.clienteAusente?`Cliente ausente — ${esc(ex.ausenteMotivo)}`:"Sem registro"}</div></div>
    </div>
    ${ex.fotoAntes||ex.fotoDepois?`<div class="photo-grid">
      ${ex.fotoAntes?`<div class="photo-slot"><b>Antes</b><img src="${esc(ex.fotoAntes)}" alt="Foto do antes"></div>`:""}
      ${ex.fotoDepois?`<div class="photo-slot"><b>Depois</b><img src="${esc(ex.fotoDepois)}" alt="Foto do depois"></div>`:""}
    </div>`:""}
    <div class="row no-print">
      <a class="btn" target="_blank" rel="noopener" href="${esc(waLink(c?.fone,texto))}">Enviar no WhatsApp do cliente</a>
      <button class="btn ghost" id="imprimir">Imprimir / PDF</button>
      <a class="btn ghost" href="#/os/${os.id}">Voltar pra OS</a>
    </div>
  </section>`,"ordens");
}

/* ---------------- Agenda ---------------- */
let agendaOffset=0;
function screenAgenda(){
  const h=hojeISO();
  const inicio=addDias(h,agendaOffset);
  const dias=[...Array(7)].map((_,i)=>addDias(inicio,i));
  const atrasadas=state.ordens.filter(o=>o.agendamento&&o.agendamento.data<h
    &&["agendada","em_execucao","aguardando_peca"].includes(o.status));
  const semData=state.ordens.filter(o=>o.status==="aberta");
  return shell(`
  <div class="page-head"><div><h1>Agenda</h1><p class="sub">${fmtData(inicio)} a ${fmtData(addDias(inicio,6))}, por data de verdade.</p></div>
    <div class="spacer"></div><div class="row">
      <button class="btn ghost sm" id="agenda-ant">← Semana anterior</button>
      <button class="btn ghost sm" id="agenda-hoje">Hoje</button>
      <button class="btn ghost sm" id="agenda-prox">Próxima semana →</button></div></div>
  ${atrasadas.length?`<section class="card attention"><div class="card-head"><h2>Visitas atrasadas (${atrasadas.length})</h2></div>
    ${atrasadas.map(os=>`<div class="att-item urgent"><span class="time-chip">${fmtData(os.agendamento.data)} · ${esc(os.agendamento.janela)}</span>
      <div class="att-main"><div class="cell-main">${esc(cliente(os.clienteId)?.nome||"")}</div>
      <div class="cell-sub">${esc(os.servico)} · OS-${os.numero} · ${esc(os.agendamento.tecnico)}</div></div>
      ${chip(STATUS_OS,os.status)}<a class="btn sm" href="#/os/${os.id}">Reagendar</a></div>`).join("")}</section>`:""}
  ${!state.ordens.length?`<section class="card"><div class="empty">Agenda vazia por enquanto.
    Visita aparece aqui quando um orçamento aprovado vira ordem e você agenda.
    <a class="btn" href="#/novo-orcamento">+ Novo orçamento</a></div></section>`:""}
  ${semData.length?`<section class="card attention"><div class="card-head"><h2>Aprovadas, falta agendar (${semData.length})</h2></div>
    ${semData.map(os=>`<div class="att-item"><div class="att-main">
      <div class="cell-main">OS-${os.numero} · ${esc(cliente(os.clienteId)?.nome||"")}</div>
      <div class="cell-sub">${esc(os.servico)} · ${brl(os.valorCent)}</div></div>
      <a class="btn sm" href="#/os/${os.id}">Agendar</a></div>`).join("")}</section>`:""}
  ${dias.map(d=>{
    const visitas=state.ordens.filter(o=>o.agendamento?.data===d&&["agendada","em_execucao","aguardando_peca"].includes(o.status))
      .sort((a,b)=>a.agendamento.janela.localeCompare(b.agendamento.janela));
    return `<section class="card"><div class="card-head">
      <h2 style="text-transform:capitalize">${d===h?"Hoje":d===addDias(h,1)?"Amanhã":fmtDataCurta(d)} · ${fmtData(d)}</h2>
      <span class="faint small">${visitas.length} visita${visitas.length===1?"":"s"}</span></div>
      ${visitas.length?visitas.map(os=>`<div class="att-item">
        <span class="time-chip">${esc(os.agendamento.janela)}</span>
        <div class="att-main"><div class="cell-main">${esc(cliente(os.clienteId)?.nome||"")}</div>
        <div class="cell-sub">${esc(os.servico)} · OS-${os.numero} · ${esc(os.agendamento.tecnico)}</div></div>
        ${chip(STATUS_OS,os.status)}
        <a class="btn sm ghost" href="#/os/${os.id}">Abrir</a>
        ${["agendada","em_execucao"].includes(os.status)?`<a class="btn sm soft" href="#/os/${os.id}/campo">Campo</a>`:""}
      </div>`).join(""):`<p class="muted small">Sem visitas.</p>`}
    </section>`}).join("")}`,"agenda");
}

/* ---------------- Clientes / equipamento ---------------- */
function screenClientes(){
  return shell(`
  <div class="page-head"><div><h1>Clientes</h1>
    <p class="sub">Cadastro próprio: histórico não depende de digitar o nome igual.</p></div>
    <div class="spacer"></div><button class="btn" id="novo-cliente">+ Novo cliente</button></div>
  <section class="card"><div class="list">
    ${!state.clientes.length?`<div class="empty">Nenhum cliente ainda.
      Cadastre o primeiro ou crie um orçamento — o cliente entra junto.
      <div class="row" style="justify-content:center">
      <button class="btn" id="novo-cliente-vazio">+ Novo cliente</button>
      <a class="btn ghost" href="#/novo-orcamento">+ Novo orçamento</a></div></div>`:""}
    ${[...state.clientes].sort((a,b)=>a.nome.localeCompare(b.nome)).map(c=>{
      const ordens=state.ordens.filter(o=>o.clienteId===c.id&&o.status!=="cancelada");
      const saldo=state.ordens.filter(o=>o.clienteId===c.id&&ehDivida(o)).reduce((s,o)=>s+saldoOs(o),0);
      const ultima=ordens.filter(o=>o.concluidaEm).sort((a,b)=>b.concluidaEm.localeCompare(a.concluidaEm))[0];
      return `<a class="list-row cols-os" href="#/cliente/${c.id}">
        <span class="cell-id"><span class="avatar">${esc(initials(c.nome))}</span></span>
        <span class="cell-main-wrap"><span class="cell-main">${esc(c.nome)}</span>
          <span class="cell-sub" style="display:block">${esc(fmtFone(c.fone))} · ${esc(c.endereco||"sem endereço")}</span></span>
        <span class="cell-when hide-mid"><span class="cell-sub">${ordens.length} OS${ultima?` · último serviço ${fmtData(ultima.concluidaEm)}`:""}</span></span>
        <span class="cell-status">${saldo>0?`<span class="chip warn">Deve ${brl(saldo)}</span>`:`<span class="chip ok">Em dia</span>`}</span>
        <span class="cell-value"></span></a>`}).join("")}
  </div></section>`,"clientes");
}
function ligarClientes(){
  const abrirNovoCliente=()=>{
    const box=abrirModal(`<h2>Novo cliente</h2>
      <div class="field"><label for="nc-nome">Nome *</label><input id="nc-nome" autocomplete="name"></div>
      <div class="field"><label for="nc-fone">WhatsApp *</label><input id="nc-fone" inputmode="tel" placeholder="(47) 99999-9999"></div>
      <div class="field"><label for="nc-end">Endereço</label><input id="nc-end" placeholder="Rua, número — bairro, cidade/UF"></div>
      <span class="error" id="nc-erro" hidden></span>
      <div class="row" style="justify-content:flex-end">
        <button class="btn ghost" id="nc-cancelar">Voltar</button>
        <button class="btn" id="nc-salvar">Salvar cliente</button></div>`);
    $("#nc-cancelar",box).onclick=fecharModal;
    $("#nc-salvar",box).onclick=()=>{
      const nome=$("#nc-nome",box).value.trim(),fone=soDigitos($("#nc-fone",box).value);
      const erro=$("#nc-erro",box);
      if(nome.length<2){erro.textContent="Informe o nome (pelo menos 2 letras).";erro.hidden=false;return}
      if(fone.length<10||fone.length>11){erro.textContent="WhatsApp inválido: DDD + número.";erro.hidden=false;return}
      if(state.clientes.some(c=>soDigitos(c.fone)===fone)){
        erro.textContent="Já existe cliente com esse WhatsApp.";erro.hidden=false;return}
      const c={id:uid(),nome,fone,endereco:$("#nc-end",box).value.trim(),email:"",observacoes:""};
      state.clientes.push(c);save();fecharModal();
      location.hash="#/cliente/"+c.id;toast("Cliente salvo.");
    };
  };
  $("#novo-cliente")?.addEventListener("click",abrirNovoCliente);
  $("#novo-cliente-vazio")?.addEventListener("click",abrirNovoCliente);
}
function screenCliente(id){
  const c=cliente(id);
  if(!c)return shell(`<div class="empty card"><h1>Cliente não encontrado</h1>
    <a class="btn" href="#/clientes">Voltar aos clientes</a></div>`,"clientes");
  const eqs=state.equipamentos.filter(e=>e.clienteId===id);
  const orcs=state.orcamentos.filter(o=>o.clienteId===id).sort((a,b)=>b.numero-a.numero);
  const ordens=state.ordens.filter(o=>o.clienteId===id).sort((a,b)=>b.numero-a.numero);
  return shell(`
  <div class="page-head"><div><h1>${esc(c.nome)}</h1>
    <p class="sub">${esc(fmtFone(c.fone))} · ${esc(c.endereco||"sem endereço")}</p></div>
    <div class="spacer"></div>
    <a class="btn ghost" target="_blank" rel="noopener" href="${esc(waLink(c.fone,`Olá, ${c.nome}! Aqui é da ${state.config.empresa}.`))}">WhatsApp</a>
    <a class="btn" href="#/novo-orcamento?cliente=${c.id}">+ Novo orçamento</a></div>
  <section class="card"><div class="card-head"><h2>Equipamentos</h2></div>
    ${eqs.length?`<div class="list">${eqs.map(e=>{
      const hist=state.ordens.filter(o=>o.equipamentoId===e.id&&o.concluidaEm)
        .sort((a,b)=>b.concluidaEm.localeCompare(a.concluidaEm));
      return `<a class="list-row cols-os" href="#/equipamento/${e.id}">
        <span class="cell-id">${icons.floco}</span>
        <span class="cell-main-wrap"><span class="cell-main">${esc(e.descricao)}</span>
        <span class="cell-sub" style="display:block">${esc(e.local||"")}</span></span>
        <span class="cell-when hide-mid"><span class="cell-sub">${hist.length?`Último serviço ${fmtData(hist[0].concluidaEm)}`:"Sem serviço concluído"}</span></span>
        <span class="cell-status"></span><span class="cell-value"></span></a>`}).join("")}</div>`
      :`<div class="empty">Nenhum equipamento cadastrado ainda. Ele entra no primeiro orçamento.</div>`}
  </section>
  <div class="grid-2">
    <section class="card"><div class="card-head"><h2>Ordens de serviço</h2></div>
      <div class="list">${ordens.length?ordens.map(linhaOs).join(""):`<div class="empty">Nenhuma OS ainda.</div>`}</div></section>
    <section class="card"><div class="card-head"><h2>Orçamentos</h2></div>
      <div class="list">${orcs.length?orcs.map(linhaOrc).join(""):`<div class="empty">Nenhum orçamento ainda.</div>`}</div></section>
  </div>`,"clientes");
}
function screenEquipamento(id){
  const e=equip(id);
  if(!e)return shell(`<div class="empty card"><h1>Equipamento não encontrado</h1>
    <a class="btn" href="#/clientes">Voltar aos clientes</a></div>`,"clientes");
  const c=cliente(e.clienteId);
  const ordens=state.ordens.filter(o=>o.equipamentoId===id).sort((a,b)=>b.numero-a.numero);
  const ultima=ordens.filter(o=>o.concluidaEm).sort((a,b)=>b.concluidaEm.localeCompare(a.concluidaEm))[0];
  const ehLimpeza=ultima&&["Higienização","Manutenção preventiva"].includes(ultima.servico);
  const proxima=ultima?addDias(ultima.concluidaEm,180):null;
  return shell(`
  <div class="page-head"><div><h1>${esc(e.descricao)}</h1>
    <p class="sub">${esc(c?.nome||"")} · ${esc(e.local||"")} · histórico completo deste aparelho</p></div>
    <div class="spacer"></div>
    <button class="btn" id="orc-retorno">Orçamento de retorno</button></div>
  <section class="metrics">
    <div class="metric"><div class="label">Serviços neste aparelho</div><div class="value">${ordens.length}</div>
      <div class="note">${ordens.filter(o=>o.status==="concluida").length} concluídos</div></div>
    <div class="metric"><div class="label">Último serviço</div>
      <div class="value" style="font-size:20px">${ultima?fmtData(ultima.concluidaEm):"—"}</div>
      <div class="note">${ultima?esc(ultima.servico):"nenhum concluído"}</div></div>
    <div class="metric"><div class="label">${ehLimpeza?"Próxima limpeza sugerida":"Revisão sugerida"}</div>
      <div class="value" style="font-size:20px">${proxima?fmtData(proxima):"—"}</div>
      <div class="note">Sugestão de 6 meses após o último serviço — confirme se faz sentido pra este aparelho</div></div>
    <div class="metric"><div class="label">Garantia vigente</div>
      <div class="value" style="font-size:20px">${ultima&&addDias(ultima.concluidaEm,ultima.garantiaDias)>=hojeISO()
        ?"Até "+fmtData(addDias(ultima.concluidaEm,ultima.garantiaDias)):"—"}</div>
      <div class="note">${ultima?ultima.garantiaDias+" dias do último serviço":""}</div></div>
  </section>
  <section class="card"><div class="card-head"><h2>Histórico do aparelho</h2></div>
    <div class="list">${ordens.length?ordens.map(linhaOs).join(""):`<div class="empty">Nenhum serviço neste aparelho ainda.</div>`}</div>
  </section>`,"clientes");
}
function ligarEquipamento(id){
  const e=equip(id);if(!e)return;
  $("#orc-retorno")?.addEventListener("click",()=>{
    const c=cliente(e.clienteId);
    try{localStorage.setItem(draftKey(),JSON.stringify({
      clienteId:e.clienteId,nome:c?.nome||"",fone:c?fmtFone(c.fone):"",endereco:c?.endereco||"",
      servico:(()=>{const u=state.ordens.filter(o=>o.equipamentoId===e.id&&o.concluidaEm)
        .sort((a,b)=>b.concluidaEm.localeCompare(a.concluidaEm))[0];
        return u&&["Higienização","Manutenção preventiva"].includes(u.servico)?u.servico:"Manutenção preventiva"})(),
      equipamento:e.descricao,
      descricao:"Retorno programado: revisar o aparelho e confirmar o serviço com o cliente.",
      itens:[{desc:"Revisão / limpeza preventiva",qtd:1,valor:""}],desconto:"",validade:7,
      garantia:state.config.garantiaPadrao}))}catch(err){}
    location.hash="#/novo-orcamento";
    toast("Orçamento de retorno pré-preenchido. Confira o valor e envie.");
  });
}

/* ---------------- Financeiro: dívida real separada ---------------- */
function linhaFinanceiro(os){
  const c=cliente(os.clienteId);
  const atrasado=os.vencimento&&os.vencimento<hojeISO();
  const msg=`Olá, ${c?.nome||""}! Sobre a OS-${os.numero} (${os.servico}): saldo de ${brl(saldoOs(os))}${state.config.pix?`. Pix: ${state.config.pix}`:""}. Obrigado!`;
  return `<div class="list-row cols-fin">
    <span class="cell-main-wrap"><a class="cell-main" href="#/os/${os.id}">OS-${os.numero} · ${esc(c?.nome||"")}</a>
      <span class="cell-sub" style="display:block">${esc(os.servico)} · recebido ${brl(pagoOs(os))} de ${brl(os.valorCent)}</span></span>
    <span class="cell-when hide-mid"><span class="cell-sub">${os.vencimento
      ?(atrasado?`Venceu ${fmtData(os.vencimento)} (${diasEntre(os.vencimento,hojeISO())} dias)`:`Vence ${fmtData(os.vencimento)}`)
      :"Sem vencimento"}</span></span>
    <span class="cell-status">${atrasado?`<span class="chip bad">Atrasado</span>`:chip(STATUS_OS,os.status)}</span>
    <span class="cell-value price">${brl(saldoOs(os))}</span>
    <span class="cell-action row">
      <a class="btn sm ghost" target="_blank" rel="noopener" href="${esc(waLink(c?.fone,msg))}">Cobrar</a>
      <button class="btn sm" data-pagar="${os.id}">Receber</button></span></div>`;
}
function screenFinanceiro(){
  const dividas=state.ordens.filter(ehDivida)
    .sort((a,b)=>(a.vencimento||"9999").localeCompare(b.vencimento||"9999"));
  const aExecutar=state.ordens.filter(o=>["aberta","agendada","em_execucao","aguardando_peca"].includes(o.status)&&saldoOs(o)>0);
  const emProposta=state.orcamentos.filter(aguardandoOrc);
  const recebidoMes=state.ordens.flatMap(o=>o.pagamentos)
    .filter(p=>!p.estornado&&p.data.slice(0,7)===hojeISO().slice(0,7)).reduce((s,p)=>s+p.valorCent,0);
  return shell(`
  <div class="page-head"><div><h1>Financeiro</h1>
    <p class="sub">Dívida de verdade separada de proposta e de serviço futuro.</p></div></div>
  <section class="metrics">
    <div class="metric"><div class="label">A receber (dívida real)</div>
      <div class="value">${brl(dividas.reduce((s,o)=>s+saldoOs(o),0))}</div>
      <div class="note">${dividas.length} OS concluída/vencida com saldo</div></div>
    <div class="metric"><div class="label">A executar (aprovado)</div>
      <div class="value">${brl(aExecutar.reduce((s,o)=>s+saldoOs(o),0))}</div>
      <div class="note">${aExecutar.length} OS aprovadas ainda não concluídas</div></div>
    <div class="metric"><div class="label">Em proposta</div>
      <div class="value">${brl(emProposta.reduce((s,o)=>s+totalOrc(o),0))}</div>
      <div class="note">${emProposta.length} orçamentos aguardando — não é venda</div></div>
    <div class="metric"><div class="label">Recebido neste mês</div>
      <div class="value">${brl(recebidoMes)}</div><div class="note">pagamentos registrados</div></div>
  </section>
  <section class="card"><div class="card-head"><h2>A receber</h2></div>
    <div class="list">
      <div class="list-head cols-fin"><span>Cliente / serviço</span><span class="hide-mid">Vencimento</span><span>Status</span><span class="cell-right">Saldo</span><span></span></div>
      ${dividas.length?dividas.map(linhaFinanceiro).join("")
        :`<div class="empty">Ninguém devendo. Serviço concluído e pago, ou ainda a executar.</div>`}
    </div></section>
  ${aExecutar.length?`<section class="card"><div class="card-head"><h2>A executar (não cobrar ainda)</h2></div>
    <div class="list">${aExecutar.map(linhaOs).join("")}</div></section>`:""}`,"financeiro");
}
function ligarFinanceiro(){
  $$("[data-pagar]").forEach(b=>b.onclick=()=>{
    const os=osById(b.dataset.pagar);if(os)registrarPagamento(os);
  });
}

/* ---------------- Configurações ---------------- */
function screenConfig(){
  const cfg=state.config;
  return shell(`
  <div class="page-head"><div><h1>Configurações</h1>
    <p class="sub">O que a empresa usa de verdade: WhatsApp, Pix, técnicos e exportação.</p></div></div>
  <form id="form-config" class="stack">
  <section class="card stack"><h2>Empresa</h2>
    <div class="grid-2">
      <div class="field"><label for="cfg-empresa">Nome da empresa</label>
        <input id="cfg-empresa" value="${esc(cfg.empresa)}"></div>
      <div class="field"><label for="cfg-cidade">Cidade</label>
        <input id="cfg-cidade" value="${esc(cfg.cidade)}" placeholder="Ex.: Camboriú/SC"></div>
      <div class="field"><label for="cfg-dono">Dono / responsável</label>
        <input id="cfg-dono" value="${esc(cfg.dono)}">
        <span class="hint">Nome do dono e técnicos ficam neste aparelho por enquanto.</span></div>
      <div class="field"><label for="cfg-whats">WhatsApp da empresa</label>
        <input id="cfg-whats" inputmode="tel" value="${esc(fmtFone(cfg.whatsEmpresa))}"></div>
      <div class="field"><label for="cfg-pix">Chave Pix (vai na cobrança)</label>
        <input id="cfg-pix" value="${esc(cfg.pix)}"></div>
      <div class="field"><label for="cfg-garantia">Garantia padrão (dias)</label>
        <input id="cfg-garantia" type="number" min="0" max="730" value="${cfg.garantiaPadrao}"></div>
      <div class="field"><label for="cfg-tecnicos">Técnicos (separados por vírgula)</label>
        <input id="cfg-tecnicos" value="${esc(cfg.tecnicos.join(", "))}"></div>
    </div>
    <div><button class="btn" type="submit">Salvar configurações</button></div>
  </section></form>
  <section class="card stack"><h2>Conta</h2>
    <p class="muted">Empresa: <b>${esc(usuario?usuario.empresaNome||cfg.empresa:cfg.empresa)}</b><br>
    E-mail: <b>${esc(usuario?usuario.email:"—")}</b>${usuario&&usuario.papel?`<br>Seu papel: <b>${esc(usuario.papel)}</b>`:""}</p>
    <div><button class="btn ghost" id="config-sair" type="button">Sair da conta</button></div>
  </section>
  <section class="card stack"><h2>Seus dados são seus</h2>
    <p class="muted small">Exporte quando quiser, sem pedir permissão. CSV é o resumo das ordens (abre no Excel); JSON é a cópia completa dos dados, sem os tokens dos links.</p>
    <div class="row">
      <button class="btn ghost" id="exportar-csv">Exportar planilha (CSV)</button>
      <button class="btn ghost" id="exportar-json">Exportar meus dados (JSON)</button>
    </div>
  </section>
  ${empresaVazia()?`<section class="card stack"><h2>Conhecer o sistema</h2>
    <p class="muted small">Sua empresa está vazia. Se quiser só conhecer as telas, carregue dados de
    exemplo fictícios (marcados “(exemplo)”). Eles vão pro banco da sua empresa — use só numa
    empresa de teste, porque apagar depois é manual.</p>
    <div><button class="btn ghost" id="carregar-exemplo" type="button">Carregar dados de exemplo</button></div>
  </section>`:""}
  <section class="card stack"><h2>Termos e privacidade</h2>
    <p class="muted small">O que o sistema coleta, onde fica e como pedir acesso ou exclusão dos dados.</p>
    <div class="row">
      <a class="btn ghost" href="#/termos">Termos de Uso</a>
      <a class="btn ghost" href="#/privacidade">Privacidade e LGPD</a>
    </div>
  </section>
  <section class="card stack"><h2>Plano</h2>
    <p class="muted">Hipótese de piloto (ainda não vendido nem cobrado): <b>R$ 49,90/mês</b>, dono + até 3 técnicos, ordens sem teto, teste de 14 dias.
    Preço só vira decisão depois de validar com donos de empresa de verdade.</p>
    <p class="faint small">Login, empresa e dados são reais: ficam no banco com isolamento entre
    empresas, e este aparelho guarda só uma cópia pra funcionar sem internet.
    O link de aprovação do cliente abre em qualquer aparelho, sem login.</p>
  </section>`,"config");
}
function baixar(nome,conteudo,tipo){
  const url=URL.createObjectURL(new Blob([conteudo],{type:tipo}));
  const a=document.createElement("a");a.href=url;a.download=nome;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
}
function ligarConfig(){
  $("#config-sair")?.addEventListener("click",sair);
  $("#form-config")?.addEventListener("submit",e=>{
    e.preventDefault();
    const cfg=state.config;
    cfg.empresa=$("#cfg-empresa").value.trim()||cfg.empresa;
    cfg.cidade=$("#cfg-cidade").value.trim();
    cfg.dono=$("#cfg-dono").value.trim();
    cfg.whatsEmpresa=soDigitos($("#cfg-whats").value);
    cfg.pix=$("#cfg-pix").value.trim();
    cfg.garantiaPadrao=Math.max(0,parseInt($("#cfg-garantia").value,10)||0);
    cfg.tecnicos=$("#cfg-tecnicos").value.split(",").map(s=>s.trim()).filter(Boolean);
    if(!cfg.tecnicos.length)cfg.tecnicos=["Você"];
    if(usuario)usuario.empresaNome=cfg.empresa;
    salvarConfigLocal();
    save();render();toast("Configurações salvas.");
  });
  $("#exportar-json")?.addEventListener("click",()=>{
    const copia=JSON.parse(JSON.stringify(state));
    copia.orcamentos.forEach(o=>{o.token="removido-na-exportacao";o._tokenHash=null});
    const pacote={exportado_em:new Date().toISOString(),
      empresa:usuario?.empresaNome||state.config.empresa,
      aviso:"Cópia dos dados da sua empresa gerada neste aparelho. Tokens dos links de aprovação foram removidos por segurança. Pagamentos/financeiro estão dentro de cada ordem de serviço.",
      dados:copia};
    baixar("climasul-os-meus-dados-"+hojeISO()+".json",
      JSON.stringify(pacote,null,2),"application/json");
    toast("Exportação gerada: clientes, orçamentos, ordens e financeiro.");
  });
  $("#exportar-csv")?.addEventListener("click",()=>{
    const linhas=[["OS","Cliente","WhatsApp","Serviço","Status","Valor","Recebido","Saldo","Vencimento"]];
    state.ordens.forEach(os=>{const c=cliente(os.clienteId);
      linhas.push([os.numero,c?.nome||"",fmtFone(c?.fone),os.servico,STATUS_OS[os.status][0],
        (os.valorCent/100).toFixed(2).replace(".",","),(pagoOs(os)/100).toFixed(2).replace(".",","),
        (saldoOs(os)/100).toFixed(2).replace(".",","),os.vencimento?fmtData(os.vencimento):""])});
    const celula=v=>{let t=String(v);if(/^[=+\-@\t\r]/.test(t))t="'"+t;
      return `"${t.replace(/"/g,'""')}"`};
    baixar("climasul-os-ordens.csv","\ufeff"+linhas.map(l=>l.map(celula).join(";")).join("\n"),"text/csv");
    toast("Planilha gerada.");
  });
  $("#carregar-exemplo")?.addEventListener("click",async()=>{
    if(!empresaVazia()){toast("Dados de exemplo só entram em empresa vazia.");return}
    const ok=await confirmar({titulo:"Carregar dados de exemplo?",
      texto:"Entram clientes, orçamentos e ordens fictícios, marcados “(exemplo)”, no banco da sua empresa. Use só pra conhecer o sistema numa empresa de teste — apagar depois é manual.",
      confirmarLabel:"Carregar exemplo"});
    if(!ok)return;
    const cfgReal={...state.config};
    const ex=dadosExemplo();
    ex.config={...ex.config,empresa:cfgReal.empresa,cidade:cfgReal.cidade||ex.config.cidade,
      whatsEmpresa:cfgReal.whatsEmpresa,pix:cfgReal.pix,garantiaPadrao:cfgReal.garantiaPadrao,
      dono:cfgReal.dono||ex.config.dono,
      tecnicos:[...new Set([...(cfgReal.tecnicos||[]).filter(t=>t!=="Você"),...ex.config.tecnicos])],
      exemplo:true};
    state=ex;salvarConfigLocal();save();
    location.hash="#/hoje";render();
    toast("Dados de exemplo carregados (fictícios, marcados como exemplo).");
  });
}

/* ---------------- login real (Supabase Auth via fetch, sem biblioteca) ----------------
   Sessão em sessionStorage (não localStorage): morre ao fechar a aba,
   reduzindo a janela de exposição do token num aparelho compartilhado;
   o refresh_token renova o access_token antes de expirar. A senha nunca
   é guardada aqui — quem guarda (com hash) é o Supabase Auth.
   Rate limit abaixo é só UX no front; o limite que vale é o do servidor. */
const SB=window.CLIMASUL_CONFIG||{};
const sbConfigurado=()=>!!SB.SUPABASE_URL&&!!SB.SUPABASE_ANON_KEY&&SB.SUPABASE_ANON_KEY!=="PREENCHER";
const SESSAO_KEY="climasul-sessao";
let refreshTimer=null;
function guardarSessao(dados){
  sessao={access_token:dados.access_token,refresh_token:dados.refresh_token,
    expires_at:dados.expires_at?dados.expires_at*1000:Date.now()+(dados.expires_in||3600)*1000,
    user:dados.user?{id:dados.user.id,email:dados.user.email}:sessao?.user};
  try{sessionStorage.setItem(SESSAO_KEY,JSON.stringify(sessao))}catch(_){ }
  agendarRefresh();
}
function limparSessao(){
  sessao=null;usuario=null;lsChave=null;state=estadoVazio();recuperouBackup=false;
  stateEmpresaId=null;syncEmpresaId=null;syncSnapshot=new Map();limpouSeed=false;avisoDados=null;
  setSyncEstado("");
  try{sessionStorage.removeItem(SESSAO_KEY);
    sessionStorage.removeItem("climasul-empresa-sessao")}catch(_){ }
  if(syncTimer)clearTimeout(syncTimer);
  if(refreshTimer)clearTimeout(refreshTimer);
}
function agendarRefresh(){
  if(refreshTimer)clearTimeout(refreshTimer);
  if(!sessao)return;
  const falta=sessao.expires_at-Date.now()-60000;
  refreshTimer=setTimeout(()=>{renovarSessao().catch(()=>{})},Math.max(5000,falta));
}
async function sbFetch(caminho,opcoes={},tentarRefresh=true){
  const headers={apikey:SB.SUPABASE_ANON_KEY,
    Authorization:"Bearer "+(opcoes.token||sessao?.access_token||SB.SUPABASE_ANON_KEY),
    ...(opcoes.headers||{})};
  if(opcoes.body!==undefined)headers["Content-Type"]="application/json";
  if(opcoes.contentType)headers["Content-Type"]=opcoes.contentType;
  const r=await fetch(SB.SUPABASE_URL+caminho,{method:opcoes.method||"GET",headers,
    body:opcoes.bodyRaw!==undefined?opcoes.bodyRaw
      :opcoes.body!==undefined?JSON.stringify(opcoes.body):undefined});
  if(r.status===401&&tentarRefresh&&!opcoes.token&&sessao?.refresh_token&&!caminho.startsWith("/auth/v1/token")){
    if(await renovarSessao())return sbFetch(caminho,opcoes,false);
  }
  const texto=await r.text();
  let dados=null;try{dados=texto?JSON.parse(texto):null}catch(_){ }
  return{ok:r.ok,status:r.status,dados};
}
async function renovarSessao(){
  if(!sessao?.refresh_token)return false;
  try{
    const r=await sbFetch("/auth/v1/token?grant_type=refresh_token",
      {method:"POST",body:{refresh_token:sessao.refresh_token}},false);
    if(!r.ok||!r.dados?.access_token)return false;
    guardarSessao(r.dados);return true;
  }catch(_){return false}
}
function mensagemErroAuth(status,dados){
  const m=String(dados?.msg||dados?.message||dados?.error_description||dados?.error||"").toLowerCase();
  if(status===429||m.includes("rate limit"))return"Muitas tentativas. Espere um pouco e tente de novo.";
  if(m.includes("invalid login credentials"))return"E-mail ou senha incorretos. Confira e tente de novo.";
  if(m.includes("already registered")||m.includes("already been registered"))return"Esse e-mail já tem conta. Toque em Entrar.";
  if(m.includes("email not confirmed"))return"Confirme seu e-mail pelo link que enviamos e depois entre.";
  if(m.includes("password"))return"Senha fraca demais. Use pelo menos 8 caracteres, misturando letras e números.";
  if(m.includes("expired")||m.includes("otp_expired"))return"Esse link venceu ou já foi usado. Peça um novo em \u201cEsqueci minha senha\u201d.";
  if(m.includes("same password")||m.includes("different from the old"))return"A nova senha precisa ser diferente da antiga.";
  if(m.includes("invalid email")||m.includes("unable to validate email"))return"E-mail inválido. Confira o endereço digitado.";
  return"Não consegui concluir agora. Confira os dados e tente de novo.";
}
const nomeEmpresaPendente=email=>{
  try{return localStorage.getItem("climasul-empresa-pendente-"+String(email||"").toLowerCase())||""}catch(_){return""}};
function guardarEmpresaPendente(email,nome){
  try{const k="climasul-empresa-pendente-"+String(email||"").toLowerCase();
    if(nome)localStorage.setItem(k,nome);else localStorage.removeItem(k)}catch(_){ }
}
/* Garante empresa do usuário: consulta usuarios_empresa (RLS só deixa ver
   a própria) e, se não tiver, cria via RPC criar_empresa(p_nome).
   Retorna true se ficou com empresa; false se falta informar o nome. */
async function garantirEmpresa(nomeInformado){
  const r=await sbFetch("/rest/v1/usuarios_empresa?select=empresa_id,papel&user_id=eq."+
    encodeURIComponent(usuario.id)+"&ativo=eq.true");
  if(!r.ok)throw new Error("usuarios_empresa "+r.status);
  const linhas=Array.isArray(r.dados)?r.dados:[];
  if(linhas.length){
    usuario.empresaId=linhas[0].empresa_id;usuario.papel=linhas[0].papel;
    const e=await sbFetch("/rest/v1/empresas?select=nome&id=eq."+encodeURIComponent(usuario.empresaId));
    usuario.empresaNome=(Array.isArray(e.dados)&&e.dados[0]?.nome)||nomeInformado||"Minha empresa";
  }else{
    const nome=String(nomeInformado||"").trim();
    if(!nome)return false;
    const rpc=await sbFetch("/rest/v1/rpc/criar_empresa",{method:"POST",body:{p_nome:nome}});
    if(!rpc.ok)throw new Error("criar_empresa "+rpc.status);
    usuario.empresaId=rpc.dados;usuario.papel="dono";usuario.empresaNome=nome;
  }
  guardarEmpresaPendente(usuario.email,"");
  try{sessionStorage.setItem("climasul-empresa-sessao",JSON.stringify({
    userId:usuario.id,empresaId:usuario.empresaId,
    empresaNome:usuario.empresaNome,papel:usuario.papel}))}catch(_){ }
  await carregarDadosEmpresa(usuario.empresaNome);
  return true;
}
async function aposLogin(nomeEmpresa){
  const u=await sbFetch("/auth/v1/user");
  if(!u.ok||!u.dados?.id)throw new Error("user "+u.status);
  usuario={id:u.dados.id,email:u.dados.email};
  const ok=await garantirEmpresa(nomeEmpresa||nomeEmpresaPendente(usuario.email));
  if(!ok)authModo="empresa";
  return ok;
}
async function sair(){
  if(syncTimer){clearTimeout(syncTimer);syncTimer=null}
  try{await sincronizarAgora()}catch(_){ }
  try{if(sessao)await sbFetch("/auth/v1/logout",{method:"POST"},false)}catch(_){ }
  limparSessao();recuperacaoToken=null;authModo="entrar";authAviso=null;
  if(location.hash&&location.hash!=="#/hoje")location.hash="#/hoje";
  render();toast("Você saiu. Até logo!");
}
/* rate limit de UX: 5 falhas em 5 min bloqueia o botão por 30s */
function tentativas(){try{return JSON.parse(sessionStorage.getItem("climasul-tentativas")||"[]")}catch(_){return[]}}
function registrarFalha(){
  const agora=Date.now();
  const lista=[...tentativas().filter(t=>agora-t<5*60000),agora];
  try{sessionStorage.setItem("climasul-tentativas",JSON.stringify(lista))}catch(_){ }
  return lista.length>=5?agora+30000:0;
}
function bloqueadoAte(){
  const agora=Date.now(),lista=tentativas().filter(t=>agora-t<5*60000);
  return lista.length>=5?lista[lista.length-1]+30000:0;
}
function screenLogin(){
  const modo=authModo;
  const titulo=modo==="cadastro"?"Criar sua conta":modo==="empresa"?"Falta o nome da empresa"
    :modo==="recuperar"?"Esqueci minha senha":modo==="nova-senha"?"Definir nova senha":"Entrar";
  const sub=modo==="cadastro"?"Sua empresa, seus orçamentos e ordens num lugar só."
    :modo==="empresa"?"Conta criada. Como se chama sua empresa?"
    :modo==="recuperar"?"Informe o e-mail da conta que enviamos um link pra você criar uma senha nova."
    :modo==="nova-senha"?"Escolha uma senha nova pra sua conta. Depois é só entrar com ela."
    :"Entre pra ver orçamentos, ordens e retornos da sua empresa.";
  const rotuloBtn=modo==="cadastro"?"Criar conta e entrar":modo==="empresa"?"Salvar e entrar"
    :modo==="recuperar"?"Enviar link de recuperação":modo==="nova-senha"?"Salvar nova senha":"Entrar";
  return `<div class="auth-wrap">
  <button class="icon-btn auth-tema" id="btn-tema" aria-label="Alternar tema claro/escuro" aria-pressed="${temaAtual()==="dark"}">${temaAtual()==="dark"?icons.sol:icons.lua}</button>
  <main class="auth-card card">
    <div class="logo auth-logo"><div class="logo-mark">${icons.floco}</div>
      <div><b>ClimaSul OS</b><span>Orçamentos e ordens de serviço</span></div></div>
    <h1>${titulo}</h1><p class="muted">${sub}</p>
    ${!sbConfigurado()?`<div class="notice warn" role="alert">Login ainda não configurado neste aparelho. Avise o suporte.</div>`:""}
    ${authAviso?`<div class="notice ok" role="status">${esc(authAviso)}</div>`:""}
    ${modo==="entrar"||modo==="cadastro"?`<div class="auth-tabs" role="tablist" aria-label="Entrar ou criar conta">
      <button type="button" role="tab" aria-selected="${modo==="entrar"}" class="${modo==="entrar"?"active":""}" data-modo="entrar">Entrar</button>
      <button type="button" role="tab" aria-selected="${modo==="cadastro"}" class="${modo==="cadastro"?"active":""}" data-modo="cadastro">Criar conta</button>
    </div>`:""}
    <form id="form-auth" class="stack" novalidate>
      ${modo==="cadastro"||modo==="empresa"?`<div class="field"><label for="auth-empresa">Nome da empresa</label>
        <input id="auth-empresa" autocomplete="organization" placeholder="Ex.: ClimaSul Refrigeração" required></div>`:""}
      ${modo==="entrar"||modo==="cadastro"||modo==="recuperar"?`<div class="field"><label for="auth-email">E-mail</label>
        <input id="auth-email" type="email" autocomplete="email" inputmode="email" placeholder="voce@empresa.com.br" required></div>`:""}
      ${modo==="entrar"||modo==="cadastro"?`<div class="field"><label for="auth-senha">Senha</label>
        <input id="auth-senha" type="password" autocomplete="${modo==="cadastro"?"new-password":"current-password"}" placeholder="${modo==="cadastro"?"Pelo menos 8 caracteres":"Sua senha"}" required>
        ${modo==="cadastro"?`<span class="hint">Pelo menos 8 caracteres, com letras e números.</span>`:""}</div>`:""}
      ${modo==="nova-senha"?`<div class="field"><label for="auth-senha">Nova senha</label>
        <input id="auth-senha" type="password" autocomplete="new-password" placeholder="Pelo menos 8 caracteres" required>
        <span class="hint">Pelo menos 8 caracteres, com letras e números.</span></div>
      <div class="field"><label for="auth-senha2">Repita a nova senha</label>
        <input id="auth-senha2" type="password" autocomplete="new-password" placeholder="A mesma senha de novo" required></div>`:""}
      ${modo==="cadastro"?`<label class="auth-check" for="auth-aceite">
        <input type="checkbox" id="auth-aceite">
        <span>Li e aceito os <a href="#/termos" target="_blank" rel="noopener">Termos de Uso</a> e a
        <a href="#/privacidade" target="_blank" rel="noopener">Privacidade e LGPD</a>.</span></label>`:""}
      <span class="error" id="auth-erro" role="alert" hidden></span>
      <button class="btn auth-btn" id="auth-submit" type="submit">${rotuloBtn}</button>
      ${modo==="entrar"?`<button type="button" class="auth-link" id="auth-esqueci">Esqueci minha senha</button>`:""}
      ${modo==="recuperar"||modo==="nova-senha"?`<button type="button" class="auth-link" id="auth-voltar">Voltar pra entrar</button>`:""}
    </form>
    <p class="faint small auth-rodape">Sua senha fica guardada com hash no provedor de login — a gente nunca vê sua senha.
    Cada empresa só enxerga os próprios dados.<br>
    <a href="#/termos">Termos de Uso</a> · <a href="#/privacidade">Privacidade e LGPD</a></p>
  </main></div>`;
}
function ligarLogin(){
  $("#btn-tema")?.addEventListener("click",alternarTema);
  $$("[data-modo]").forEach(b=>b.onclick=()=>{authModo=b.dataset.modo;authAviso=null;render()});
  $("#auth-esqueci")?.addEventListener("click",()=>{
    const emailAtual=$("#auth-email")?.value.trim()||"";
    authModo="recuperar";authAviso=null;render();
    if(emailAtual&&$("#auth-email"))$("#auth-email").value=emailAtual;
    $("#auth-email")?.focus()});
  $("#auth-voltar")?.addEventListener("click",()=>{
    recuperacaoToken=null;authModo="entrar";authAviso=null;
    if(location.hash!=="#/hoje")location.hash="#/hoje";render()});
  const form=$("#form-auth");if(!form)return;
  const erroEl=$("#auth-erro"),btn=$("#auth-submit");
  const mostrarErro=m=>{erroEl.textContent=m;erroEl.hidden=false};
  let contador=null;
  const travarSeBloqueado=()=>{
    const ate=bloqueadoAte(),falta=Math.ceil((ate-Date.now())/1000);
    if(falta>0){btn.disabled=true;btn.textContent=`Espere ${falta}s pra tentar de novo`;
      contador=setTimeout(travarSeBloqueado,1000);return true}
    btn.disabled=false;return false;
  };
  travarSeBloqueado();
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    if(contador)clearTimeout(contador);
    if(travarSeBloqueado())return;
    erroEl.hidden=true;
    if(!sbConfigurado()){mostrarErro("Login ainda não configurado. Avise o suporte.");return}
    const empresa=$("#auth-empresa")?.value.trim()||"";
    const email=$("#auth-email")?.value.trim().toLowerCase()||"";
    const senha=$("#auth-senha")?.value||"";
    const senha2=$("#auth-senha2")?.value||"";
    if((authModo==="cadastro"||authModo==="empresa")&&empresa.length<2){
      mostrarErro("Informe o nome da empresa.");$("#auth-empresa")?.focus();return}
    if(authModo!=="empresa"&&authModo!=="nova-senha"&&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
      mostrarErro("E-mail inválido. Confira o endereço digitado.");$("#auth-email")?.focus();return}
    if(authModo==="cadastro"&&!$("#auth-aceite")?.checked){
      mostrarErro("Pra criar a conta, aceite os Termos de Uso e a Privacidade.");
      $("#auth-aceite")?.focus();return}
    if((authModo==="cadastro"||authModo==="nova-senha")&&senha.length<8){
      mostrarErro("Senha curta demais. Use pelo menos 8 caracteres.");$("#auth-senha")?.focus();return}
    if(authModo==="nova-senha"&&senha!==senha2){
      mostrarErro("As senhas não são iguais. Confira e tente de novo.");$("#auth-senha2")?.focus();return}
    if(authModo!=="empresa"&&authModo!=="recuperar"&&!senha){
      mostrarErro("Informe sua senha.");$("#auth-senha")?.focus();return}
    btn.disabled=true;btn.textContent="Aguarde…";
    try{
      if(authModo==="recuperar"){
        /* mensagem genérica sempre: não confirma se o e-mail tem conta */
        const volta=location.origin+location.pathname;
        try{await sbFetch("/auth/v1/recover?redirect_to="+encodeURIComponent(volta),
          {method:"POST",body:{email}},false)}catch(_){
          mostrarErro("Sem conexão ou servidor indisponível. Confira sua internet e tente de novo.");return}
        registrarFalha();
        authModo="entrar";
        authAviso="Se esse e-mail tiver conta aqui, enviamos um link pra criar uma senha nova. Confira a caixa de entrada e o spam.";
        render();return;
      }
      if(authModo==="nova-senha"){
        if(!recuperacaoToken){mostrarErro("Esse link de recuperação não vale mais. Peça um novo em \u201cEsqueci minha senha\u201d.");return}
        const r=await sbFetch("/auth/v1/user",
          {method:"PUT",token:recuperacaoToken,body:{password:senha}},false);
        if(!r.ok){registrarFalha();mostrarErro(mensagemErroAuth(r.status,r.dados));return}
        recuperacaoToken=null;authModo="entrar";
        authAviso="Senha alterada! Entre com a senha nova.";
        if(location.hash!=="#/hoje")location.hash="#/hoje";
        render();return;
      }
      if(authModo==="empresa"){
        if(await garantirEmpresa(empresa)){authModo="entrar";authAviso=null;
          if(location.hash!=="#/hoje")location.hash="#/hoje";render();
          toast("Empresa criada. Bem-vindo!")}
        return;
      }
      if(authModo==="cadastro"){
        guardarEmpresaPendente(email,empresa);
        const r=await sbFetch("/auth/v1/signup",{method:"POST",
          body:{email,password:senha,data:{empresa_nome:empresa,
            aceite_termos_em:new Date().toISOString()}}},false);
        if(!r.ok){registrarFalha();mostrarErro(mensagemErroAuth(r.status,r.dados));return}
        if(r.dados?.access_token){guardarSessao(r.dados);await aposLogin(empresa)}
        else{authModo="entrar";authAviso="Conta criada! Confirme seu e-mail pelo link enviado e depois entre aqui.";render();return}
      }else{
        const r=await sbFetch("/auth/v1/token?grant_type=password",{method:"POST",
          body:{email,password:senha}},false);
        if(!r.ok||!r.dados?.access_token){registrarFalha();
          mostrarErro(mensagemErroAuth(r.status,r.dados));return}
        guardarSessao(r.dados);await aposLogin("");
      }
      try{sessionStorage.removeItem("climasul-tentativas")}catch(_){ }
      authAviso=null;
      if(authModo!=="empresa"){if(location.hash!=="#/hoje")location.hash="#/hoje";render();
        toast("Bem-vindo, "+(usuario?.empresaNome||"")+"!")}
      else render();
    }catch(err){
      mostrarErro("Sem conexão ou servidor indisponível. Confira sua internet e tente de novo.");
    }finally{
      if(document.body.contains(btn)&&!bloqueadoAte()){btn.disabled=false;
        btn.textContent=authModo==="cadastro"?"Criar conta e entrar":authModo==="empresa"?"Salvar e entrar"
          :authModo==="recuperar"?"Enviar link de recuperação":authModo==="nova-senha"?"Salvar nova senha":"Entrar"}
      travarSeBloqueado();
    }
  });
}
async function iniciarAuth(){
  if(capturarRecuperacao()){authPronto=true;render();return}
  try{const raw=sessionStorage.getItem(SESSAO_KEY);
    if(raw)sessao=JSON.parse(raw)}catch(_){sessao=null}
  if(!sessao?.access_token){authPronto=true;render();return}
  try{
    if(sessao.expires_at<Date.now()+30000&&!(await renovarSessao()))throw new Error("sessao vencida");
    await aposLogin("");
    agendarRefresh();
  }catch(err){
    if(err instanceof TypeError&&sessao.user){
      /* sem rede: mantém sessão local e cache da empresa; servidor
         volta a conferir na próxima chamada com conexão. */
      let empresaSessao=null;
      try{empresaSessao=JSON.parse(sessionStorage.getItem("climasul-empresa-sessao")||"null")}catch(_){ }
      usuario={id:sessao.user.id,email:sessao.user.email,
        empresaNome:empresaSessao?.empresaNome||"Minha empresa",
        empresaId:empresaSessao?.userId===sessao.user.id?empresaSessao.empresaId:null,
        papel:empresaSessao?.papel};
      if(usuario.empresaId)ativarCacheOffline(usuario.empresaId,usuario.empresaNome);
      else state=estadoVazio(usuario.empresaNome);
      toast("Sem conexão: mostrando os dados deste aparelho.");
    }else limparSessao();
  }
  authPronto=true;render();
}

/* ---------------- Termos e Privacidade/LGPD ----------------
   Texto simples e honesto, sem prometer o que não existe. Acessível
   sem login (#/termos, #/privacidade) e linkado no login e em
   Configurações. */
function screenLegal(tipo){
  const termos=tipo==="termos";
  const corpo=termos?`
    <h2>O que é o ClimaSul OS</h2>
    <p>Sistema pra empresa de climatização e serviços organizar orçamentos,
    ordens de serviço, agenda, clientes e financeiro. Hoje ele está em
    <b>fase de piloto</b>: pode mudar, ganhar e perder funções, e ainda não
    é um produto final vendido com garantia de disponibilidade.</p>
    <h2>Sua conta e sua empresa</h2>
    <p>Você cria a conta com e-mail e senha e cadastra sua empresa. Quem tem
    a senha entra nos dados da empresa — guarde a senha e não compartilhe
    com quem não deve ver orçamentos e valores. Cada empresa só enxerga os
    próprios dados; uma empresa não vê os dados da outra.</p>
    <h2>O que você cadastra é seu</h2>
    <p>Clientes, orçamentos, ordens e valores que você lança continuam sendo
    seus. Em Configurações você pode <b>exportar seus dados</b> em arquivo
    (JSON/CSV) quando quiser, sem pedir permissão. Você é responsável por
    conferir os dados que lança e pelos orçamentos que envia aos seus
    clientes.</p>
    <h2>Link de aprovação e PDF</h2>
    <p>O link de aprovação do orçamento abre sem login pra quem tiver o
    link — envie só pro cliente certo. Se mandar pra pessoa errada, revogue
    o link no orçamento pra gerar outro. O PDF é gerado no seu aparelho.</p>
    <h2>Preço e cobrança</h2>
    <p>Durante o piloto não há cobrança automática dentro do sistema.
    Qualquer preço futuro será avisado antes de valer — nada é cobrado sem
    você saber e aceitar.</p>
    <h2>Limites honestos</h2>
    <p>Fazemos o razoável pra manter o sistema no ar e os dados seguros,
    mas não prometemos funcionamento sem interrupção nem backup infinito:
    exporte seus dados de tempos em tempos. Se algo sair do ar, os dados
    já salvos no banco não somem por isso.</p>
    <h2>Encerrar</h2>
    <p>Você pode parar de usar quando quiser e pedir a exclusão da conta e
    dos dados da empresa (veja como na página de Privacidade). Antes de
    excluir, exporte o que quiser guardar.</p>`
  :`
    <h2>O que a gente coleta</h2>
    <p>Pra funcionar, o sistema guarda: seu <b>e-mail de login</b> e o nome
    da empresa; e os dados que você cadastra dos <b>seus clientes</b> —
    nome, telefone/WhatsApp, endereço e observações — junto com
    orçamentos, ordens de serviço, agenda, pagamentos, fotos de
    antes/depois e assinaturas que você registrar. Não coletamos dado que
    o sistema não usa.</p>
    <h2>Pra quê</h2>
    <p>Só pra você operar sua empresa: montar orçamento, aprovar pelo link,
    executar a ordem, cobrar e lembrar retorno. Não vendemos dados, não
    usamos pra propaganda e não mostramos seus clientes pra outra empresa.</p>
    <h2>Onde fica e como é protegido</h2>
    <p>Os dados ficam em banco de dados do provedor Supabase, em servidor
    em <b>São Paulo (Brasil)</b>. Sua senha nunca fica guardada em texto:
    o provedor guarda só o <b>hash</b> dela, e a gente nunca vê sua senha.
    Cada empresa é isolada das outras por regra no próprio banco, e as
    fotos ficam em área privada, acessível só com link temporário gerado
    pra sua empresa.</p>
    <h2>Seus direitos (LGPD)</h2>
    <p>Você pode pedir <b>acesso</b> aos dados, <b>correção</b> do que
    estiver errado e <b>exclusão</b> da conta e dos dados da empresa.
    Parte disso você mesmo faz: editar nos cadastros e exportar tudo em
    Configurações. Se um cliente seu pedir pra sair dos seus cadastros,
    apague ou corrija o cadastro dele no sistema.</p>
    <h2>Como pedir exclusão</h2>
    <p>Peça pelo canal de contato de quem te apresentou o sistema (durante
    o piloto, é direto com a gente), informando o e-mail da conta.
    Confirmamos que é você, exportamos o que você quiser guardar e
    apagamos a conta e os dados da empresa. Registros que a lei manda
    guardar podem ser mantidos pelo prazo legal.</p>
    <h2>Piloto, sem promessa falsa</h2>
    <p>O sistema está em piloto: ainda não temos todos os processos de uma
    empresa grande (como encarregado de dados formal ou certificações).
    O que existe hoje é o descrito acima — se mudar, esta página muda
    junto e avisamos no sistema.</p>`;
  return `<div class="auth-wrap legal-wrap">
  <button class="icon-btn auth-tema" id="btn-tema" aria-label="Alternar tema claro/escuro" aria-pressed="${temaAtual()==="dark"}">${temaAtual()==="dark"?icons.sol:icons.lua}</button>
  <main class="auth-card legal-card card">
    <div class="logo auth-logo"><div class="logo-mark">${icons.floco}</div>
      <div><b>ClimaSul OS</b><span>Orçamentos e ordens de serviço</span></div></div>
    <h1>${termos?"Termos de Uso":"Privacidade e LGPD"}</h1>
    <p class="muted">Texto simples, sem juridiquês. Vale enquanto o sistema está em piloto.</p>
    <div class="legal-texto">${corpo}</div>
    <div class="row">
      <a class="btn ghost" href="#/hoje">Voltar</a>
      <a class="btn ghost" href="#/${termos?"privacidade":"termos"}">${termos?"Privacidade e LGPD":"Termos de Uso"}</a>
    </div>
  </main></div>`;
}
function ligarLegal(){
  $("#btn-tema")?.addEventListener("click",alternarTema);
}
/* Retorno do link "esqueci minha senha": o Supabase volta pra URL do
   site com #access_token=...&type=recovery. Captura o token só em
   memória, limpa a URL e abre a tela de nova senha. */
function capturarRecuperacao(){
  const h=location.hash.replace(/^#/,"");
  if(!h.includes("access_token=")&&!h.includes("error="))return false;
  const params=new URLSearchParams(h);
  if(params.get("type")==="recovery"&&params.get("access_token")){
    recuperacaoToken=params.get("access_token");
    authModo="nova-senha";authAviso=null;
    try{history.replaceState(null,"",location.pathname+location.search+"#/nova-senha")}catch(_){ }
    return true;
  }
  if(params.get("error")){
    authModo="entrar";
    authAviso="Esse link não vale mais (pode ter vencido ou já ter sido usado). Peça um novo em “Esqueci minha senha”.";
    try{history.replaceState(null,"",location.pathname+location.search+"#/hoje")}catch(_){ }
    return true;
  }
  return false;
}

/* ---------------- roteador ---------------- */
function parseRota(){
  const h=location.hash.replace(/^#\/?/,"");
  const [caminho,query]=h.split("?");
  const partes=caminho.split("/").filter(Boolean);
  return{partes,params:new URLSearchParams(query||"")};
}
let ultimaRota=null,recarregandoEmpresa=false;
function render(){
  fecharModal();
  const{partes,params}=parseRota();
  const app=$("#app");
  let html="",ligar=null;
  if(partes[0]==="termos"||partes[0]==="privacidade"){
    html=screenLegal(partes[0]);ligar=ligarLegal}
  else if(partes[0]==="nova-senha"&&authModo==="nova-senha"){
    html=screenLogin();ligar=ligarLogin}
  else if(partes[0]==="o"&&partes[1]){estadoParaTokenPublico(partes[1]);
    const pv=params.get("preview")==="1";
    html=screenPublica(partes[1],pv);ligar=()=>ligarPublica(partes[1],pv)}
  else if(!authPronto){html=`<div class="auth-wrap"><main class="auth-card card">
    <div class="logo auth-logo"><div class="logo-mark">${icons.floco}</div>
    <div><b>ClimaSul OS</b><span>Carregando…</span></div></div></main></div>`}
  else if(!usuario||authModo==="empresa"){html=screenLogin();ligar=ligarLogin}
  else if(stateEmpresaId!==usuario.empresaId){
    /* voltou da página pública de outro cache: recarrega a própria empresa */
    if(!recarregandoEmpresa){recarregandoEmpresa=true;
      carregarDadosEmpresa(usuario.empresaNome)
        .catch(()=>{}).finally(()=>{recarregandoEmpresa=false;render()})}
    html=`<div class="auth-wrap"><main class="auth-card card">
      <div class="logo auth-logo"><div class="logo-mark">${icons.floco}</div>
      <div><b>ClimaSul OS</b><span>Carregando…</span></div></div></main></div>`}
  else if(!partes.length||partes[0]==="hoje"){html=screenHoje()}
  else if(partes[0]==="orcamentos"){html=screenOrcamentos();ligar=ligarOrcamentos}
  else if(partes[0]==="novo-orcamento"){
    const cliId=params.get("cliente");
    html=screenNovoOrcamento(cliId?{clienteId:cliId}:{});ligar=ligarNovoOrcamento}
  else if(partes[0]==="orcamento"&&partes[1]){html=screenOrcamento(partes[1]);ligar=()=>ligarOrcamento(partes[1])}
  else if(partes[0]==="ordens"){html=screenOrdens();ligar=()=>{
    $$("[data-filtro-os]").forEach(b=>b.onclick=()=>{filtroOs=b.dataset.filtroOs;render()})}}
  else if(partes[0]==="os"&&partes[1]&&partes[2]==="campo"){html=screenCampo(partes[1]);ligar=()=>ligarCampo(partes[1])}
  else if(partes[0]==="os"&&partes[1]&&partes[2]==="comprovante"){html=screenComprovante(partes[1]);
    ligar=()=>$("#imprimir")?.addEventListener("click",()=>window.print())}
  else if(partes[0]==="os"&&partes[1]){html=screenOs(partes[1]);ligar=()=>ligarOs(partes[1])}
  else if(partes[0]==="agenda"){html=screenAgenda();ligar=()=>{
    $("#agenda-ant")?.addEventListener("click",()=>{agendaOffset-=7;render()});
    $("#agenda-hoje")?.addEventListener("click",()=>{agendaOffset=0;render()});
    $("#agenda-prox")?.addEventListener("click",()=>{agendaOffset+=7;render()})}}
  else if(partes[0]==="clientes"){html=screenClientes();ligar=ligarClientes}
  else if(partes[0]==="cliente"&&partes[1]){html=screenCliente(partes[1])}
  else if(partes[0]==="equipamento"&&partes[1]){html=screenEquipamento(partes[1]);ligar=()=>ligarEquipamento(partes[1])}
  else if(partes[0]==="financeiro"){html=screenFinanceiro();ligar=ligarFinanceiro}
  else if(partes[0]==="config"){html=screenConfig();ligar=ligarConfig}
  else{html=shell(`<div class="empty card"><h1>Página não encontrada</h1>
    <p>Esse endereço não existe aqui. Confira o link ou volte pro início.</p>
    <a class="btn" href="#/hoje">Voltar pro Hoje</a></div>`,"")}
  app.innerHTML=html;
  ligarShell();
  if(ligar)ligar();
  const rotaAtual=location.hash;
  if(rotaAtual!==ultimaRota){window.scrollTo(0,0);
    const h1=$("h1",app);if(h1){h1.setAttribute("tabindex","-1");h1.focus({preventScroll:true})}}
  ultimaRota=rotaAtual;
  const corTema=temaAtual()==="dark"?"#0a0f14":"#f4f6f5";
  $$('meta[name="theme-color"]').forEach(m=>m.setAttribute("content",corTema));
}
window.addEventListener("hashchange",render);
render();
iniciarAuth();
