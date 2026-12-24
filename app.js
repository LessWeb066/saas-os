"use strict";
/* ClimaSul OS — protótipo navegável. Dados fictícios em memória.
   Sem login, banco ou host real. Regras futuras: skill ui_seguranca_saas. */
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const brl=v=>v.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const initials=n=>n.split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join("").toUpperCase();
/* Saudação pelo horário local do aparelho: 00–11h59 bom dia, 12–17h59 boa tarde, 18–23h59 boa noite */
const saudacao=(d=new Date())=>{const h=d.getHours();return h<12?"Bom dia":h<18?"Boa tarde":"Boa noite"};
const capitalizar=s=>s.charAt(0).toUpperCase()+s.slice(1);
const dataHoje=(d=new Date())=>capitalizar(d.toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long"}));
const diaSemana=(offset=0)=>{const d=new Date();d.setDate(d.getDate()+offset);
  return d.toLocaleDateString("pt-BR",{weekday:"long"})};
/* Ordem cronológica da agenda: dia primeiro (hoje antes de amanhã), depois a hora */
const ORDEM_DIA={hoje:0,"amanhã":1,sexta:2};
const horaInicio=o=>{const m=String(o.hora).match(/\d+/);return m?+m[0]:99};
const ordemCronologica=(a,b)=>((ORDEM_DIA[a.quando]??9)-(ORDEM_DIA[b.quando]??9))||horaInicio(a)-horaInicio(b);

/* ---------- ícones SVG (sem emoji) ---------- */
const I={
  hoje:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
  nova:'<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  lista:'<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  detalhe:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  campo:'<path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3 18v3h3l5.7-5.7a4.5 4.5 0 0 0 6-6L14 13l-3-3 3.7-3.7Z"/>',
  clientes:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.4 3.4-5 6.5-5s5.7 1.6 6.5 5"/><path d="M16 5.2a3.5 3.5 0 0 1 0 5.9M17.8 15.3c2 .6 3.3 2.1 3.8 4.7"/>',
  equip:'<path d="M12 2v20M4 6l16 12M20 6L4 18M12 2l-2 3m2-3 2 3M12 22l-2-3m2 3 2-3"/>',
  financeiro:'<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 10h19"/>',
  agenda:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  cliente:'<path d="M10 14a5 5 0 0 0 7.1 0l2.4-2.4a5 5 0 0 0-7.1-7.1L11 5.9"/><path d="M14 10a5 5 0 0 0-7.1 0L4.5 12.4a5 5 0 0 0 7.1 7.1L13 18.1"/>',
  config:'<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09c.24.76.9 1.4 1.66 1.51.6.09 1.2-.1 1.66-.51l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06c-.41.46-.6 1.06-.51 1.66.11.76.75 1.42 1.51 1.66H21a2 2 0 1 1 0 4h-.09c-.76.24-1.4.9-1.51 1.66Z"/>',
  comprovante:'<path d="M6 2h12v20l-3-2-3 2-3-2-3 2Z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
  mais:'<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  sol:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  lua:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
  check:'<path d="m4 12.5 5 5L20 6.5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  alert:'<path d="M12 3 2.5 20h19Z"/><path d="M12 10v4.5M12 17.5h.01"/>',
  money:'<circle cx="12" cy="12" r="9"/><path d="M12 6.5v11M15 8.8c-.6-1-1.7-1.5-3-1.5-1.8 0-3 .9-3 2.2 0 3 6.2 1.6 6.2 4.3 0 1.3-1.4 2.2-3.2 2.2-1.4 0-2.6-.6-3.2-1.7"/>',
  camera:'<path d="M4 8h3l2-2.5h6L17 8h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13.5" r="3.5"/>',
  arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
};
const icon=(n,cls="")=>`<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]||""}</svg>`;

/* ---------- navegação: 12 telas ---------- */
const SCREENS=[
  {id:"hoje",label:"Hoje",icon:"hoje",group:"Menu"},
  {id:"nova",label:"Nova OS / orçamento",icon:"nova",group:"Menu"},
  {id:"lista",label:"Ordens de serviço",icon:"lista",group:"Menu"},
  {id:"agenda",label:"Agenda",icon:"agenda",group:"Menu"},
  {id:"detalhe",label:"Detalhe da OS",icon:"detalhe",group:"Operação"},
  {id:"campo",label:"Execução em campo",icon:"campo",group:"Operação"},
  {id:"clientes",label:"Clientes",icon:"clientes",group:"Operação"},
  {id:"equipamento",label:"Equipamento",icon:"equip",group:"Operação"},
  {id:"financeiro",label:"Financeiro",icon:"financeiro",group:"Gestão"},
  {id:"publica",label:"Página do cliente",icon:"cliente",group:"Gestão"},
  {id:"comprovante",label:"Comprovante",icon:"comprovante",group:"Gestão"},
  {id:"config",label:"Configurações",icon:"config",group:"Gestão"},
];

/* ---------- dados fictícios ---------- */
const STATUS={
  aguardando:{label:"Aguardando aprovação",chip:"chip-amber",color:"var(--amber)"},
  agendada:{label:"Agendada",chip:"chip-blue",color:"var(--accent)"},
  execucao:{label:"Em execução",chip:"chip-violet",color:"var(--violet)"},
  peca:{label:"Aguardando peça",chip:"chip-red",color:"var(--red)"},
  concluida:{label:"Concluída",chip:"chip-green",color:"var(--primary)"},
  cancelada:{label:"Cancelada",chip:"chip-gray",color:"var(--faint)"},
};
let seq=1043;
const state={
  screen:"hoje", selected:1040, filter:"todas", query:"",
  os:[
    {id:1042,cliente:"Padaria Trigo Bom",bairro:"Centro",equip:"Split 18.000 BTUs · Daikin",servico:"Higienização completa",status:"aguardando",quando:"sem resposta há 1 dia",hora:"—",valor:389.90,pago:0,tecnico:"Marcos",garantia:"90 dias",hist:[["Orçamento criado","ontem, 15h20"],["Link enviado no WhatsApp","ontem, 15h24"]]},
    {id:1041,cliente:"Condomínio Atlântico",bairro:"Tabuleiro",equip:"Split 12.000 BTUs · LG Dual",servico:"Dreno pingando",status:"agendada",quando:"hoje",hora:"15h–17h",valor:249.90,pago:0,tecnico:"Rafael",garantia:"90 dias",hist:[["Orçamento aprovado pelo link","ontem, 18h02"],["Visita agendada","ontem, 18h05"]]},
    {id:1040,cliente:"João Pereira",bairro:"Areias",equip:"Split 9.000 BTUs · Samsung",servico:"Higienização + gás",status:"execucao",quando:"hoje",hora:"13h–15h",valor:449.90,pago:0,tecnico:"Marcos",garantia:"90 dias",hist:[["Orçamento aprovado pelo link","hoje, 08h41"],["Técnico a caminho","hoje, 12h52"],["Execução iniciada","hoje, 13h07"]]},
    {id:1038,cliente:"Mercado Boa Praça",bairro:"Centro",equip:"Split 24.000 BTUs · Midea",servico:"Troca da placa inverter",status:"peca",quando:"peça chega sexta",hora:"—",valor:1190.00,pago:400,tecnico:"Rafael",garantia:"6 meses",hist:[["Diagnóstico feito","segunda, 10h15"],["Placa encomendada","segunda, 11h02"],["Sinal recebido","segunda, 11h30"]]},
    {id:1035,cliente:"Clínica Sorriso",bairro:"Centro",equip:"Split 18.000 BTUs · Fujitsu",servico:"Manutenção preventiva",status:"concluida",quando:"há 9 dias",hora:"09h–11h",valor:640.00,pago:0,tecnico:"Marcos",garantia:"90 dias",hist:[["Serviço concluído e assinado","há 9 dias"],["Comprovante enviado","há 9 dias"]]},
    {id:1031,cliente:"Residencial Atlântico",bairro:"Tabuleiro",equip:"Split 12.000 BTUs · Gree",servico:"Retorno de garantia",status:"agendada",quando:"amanhã",hora:"09h–11h",valor:0,pago:0,tecnico:"Marcos",garantia:"dentro da garantia",hist:[["Cliente relatou ruído novo","hoje, 09h12"],["Retorno agendado sem custo","hoje, 09h20"]]},
    {id:1029,cliente:"Escritório Vetor",bairro:"Centro",equip:"Split 18.000 BTUs · Daikin",servico:"Instalação",status:"concluida",quando:"há 12 dias",hora:"08h–12h",valor:1490.00,pago:1490,tecnico:"Rafael",garantia:"1 ano",hist:[["Instalação concluída","há 12 dias"],["Pago no Pix","há 12 dias"]]},
  ],
  checklist:[
    {label:"Desligar disjuntor e testar ausência de tensão",done:true},
    {label:"Foto do equipamento antes do serviço",done:false},
    {label:"Limpar filtros e serpentina",done:false},
    {label:"Conferir dreno e vazamento",done:false},
    {label:"Testar gelar por 10 minutos",done:false},
    {label:"Foto depois + área limpa",done:false},
  ],
  signed:false, photos:{antes:null,depois:null},
  config:{empresa:"ClimaSul Assistência",cidade:"Camboriú / SC",whats:"(47) 90000-0000",validade:"7 dias"},
};
const byId=id=>state.os.find(o=>o.id===id);
const chip=s=>`<span class="chip ${STATUS[s].chip}"><span class="dot"></span>${STATUS[s].label}</span>`;
const pendente=o=>Math.max(0,o.valor-o.pago);

let toastTimer;
function toast(msg){const t=$("#toast");t.textContent=msg;t.hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,3400);}

/* ---------- tema ---------- */
function setTheme(t,announce){
  document.documentElement.dataset.theme=t;
  try{localStorage.setItem("climasul-tema",t)}catch(e){}
  $$("[data-set-theme]").forEach(b=>b.classList.toggle("on",b.dataset.setTheme===t));
  $("#theme-toggle").innerHTML=icon(t==="dark"?"sol":"lua");
  $("#theme-toggle").setAttribute("aria-label",t==="dark"?"Mudar para tema claro":"Mudar para tema escuro");
  if(announce)toast(t==="dark"?"Tema escuro ligado.":"Tema claro ligado.");
}
$$("[data-set-theme]").forEach(b=>b.addEventListener("click",()=>setTheme(b.dataset.setTheme,true)));
$("#theme-toggle").addEventListener("click",()=>setTheme(document.documentElement.dataset.theme==="dark"?"light":"dark",true));
setTheme(document.documentElement.dataset.theme||"light",false);

/* ---------- navegação ---------- */
function navHTML(){
  let html="",group="";
  for(const s of SCREENS){
    if(s.group!==group){group=s.group;html+=`<div class="nav-label">${group}</div>`}
    const badge=s.id==="lista"&&state.os.some(o=>o.status==="aguardando")
      ?`<span class="nav-badge">${state.os.filter(o=>o.status==="aguardando").length}</span>`:"";
    html+=`<button type="button" class="nav-item ${state.screen===s.id?"active":""}" data-go="${s.id}" ${state.screen===s.id?'aria-current="page"':""}>${icon(s.icon)}${s.label}${badge}</button>`;
  }
  return html;
}
function bottomHTML(){
  const main=["hoje","lista","agenda","financeiro"];
  return main.map(id=>{const s=SCREENS.find(x=>x.id===id);
    return `<button type="button" class="bottom-item ${state.screen===id?"active":""}" data-go="${id}">${icon(s.icon)}${s.label.split(" ")[0]}</button>`}).join("")
    +`<button type="button" class="bottom-item" id="bottom-more">${icon("mais")}Mais</button>`;
}
function renderNav(){
  $("#nav").innerHTML=navHTML();
  $("#bottom-nav").innerHTML=bottomHTML();
  $("#sheet-grid").innerHTML=SCREENS.map(s=>
    `<button type="button" class="sheet-item ${state.screen===s.id?"active":""}" data-go="${s.id}">${icon(s.icon)}${s.label}</button>`).join("");
  $$("[data-go]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.go)));
  const more=$("#bottom-more");
  if(more)more.addEventListener("click",()=>{$("#sheet-backdrop").hidden=false});
}
$("#sheet-close").addEventListener("click",()=>$("#sheet-backdrop").hidden=true);
$("#sheet-backdrop").addEventListener("click",e=>{if(e.target.id==="sheet-backdrop")e.target.hidden=true});
$("#btn-new").addEventListener("click",()=>go("nova"));
document.addEventListener("keydown",e=>{
  if(e.key==="/"&&!/input|textarea|select/i.test(document.activeElement.tagName)){
    e.preventDefault();$("#global-search").focus();}
  if(e.key==="Escape")$("#sheet-backdrop").hidden=true;
});
$("#global-search").addEventListener("input",e=>{
  state.query=e.target.value.trim().toLowerCase();
  if(state.screen!=="lista")go("lista",false);else render();
});
function go(screen,scroll=true){
  state.screen=screen;$("#sheet-backdrop").hidden=true;render();
  if(scroll)window.scrollTo({top:0});
}
function openOS(id,screen="detalhe"){state.selected=id;go(screen)}

/* ---------- peças compartilhadas ---------- */
const head=(title,sub,action="")=>`
  <div class="page-head"><div><h1>${title}</h1><p>${sub}</p></div><div class="spacer"></div>${action}</div>`;
function osTable(list,emptyTitle="Nenhuma OS aqui"){
  if(!list.length)return `<div class="empty"><strong>${emptyTitle}</strong>Quando tiver, aparece nesta lista.</div>`;
  return `<div class="table-wrap"><table>
    <thead><tr><th>OS</th><th>Cliente</th><th>Serviço</th><th>Quando</th><th>Status</th><th class="num">Valor</th></tr></thead>
    <tbody>${list.map(o=>`<tr class="clickable" data-open="${o.id}" tabindex="0" aria-label="Abrir OS ${o.id} de ${esc(o.cliente)}">
      <td><span class="os-id">#${o.id}</span></td>
      <td><div class="client-cell"><span class="avatar">${initials(o.cliente)}</span>
        <span><span class="cell-main">${esc(o.cliente)}</span><span class="cell-sub">${esc(o.bairro)}</span></span></div></td>
      <td><span class="cell-main">${esc(o.servico)}</span><span class="cell-sub">${esc(o.equip)}</span></td>
      <td><span class="cell-main">${esc(o.quando)}</span><span class="cell-sub">${esc(o.hora)}</span></td>
      <td>${chip(o.status)}</td>
      <td class="num"><span class="price">${o.valor?brl(o.valor):"Sem custo"}</span></td>
    </tr>`).join("")}</tbody></table></div>`;
}
function bindOpen(root=document){
  $$("[data-open]",root).forEach(el=>{
    el.addEventListener("click",()=>openOS(+el.dataset.open,el.dataset.openTo||"detalhe"));
    el.addEventListener("keydown",e=>{if(e.key==="Enter")openOS(+el.dataset.open,el.dataset.openTo||"detalhe")});
  });
}

/* ---------- 1. Hoje (dashboard) ---------- */
function screenHoje(){
  const hoje=state.os.filter(o=>o.quando==="hoje");
  const aguardando=state.os.filter(o=>o.status==="aguardando");
  const receber=state.os.reduce((a,o)=>a+pendente(o),0);
  const devendo=state.os.filter(o=>pendente(o)>0).length;
  const semana=[["Seg",3],["Ter",5],["Qua",4],["Qui",6],["Sex",7],["Sáb",4],["Hoje",hoje.length+2]];
  const max=Math.max(...semana.map(d=>d[1]));
  const counts=Object.keys(STATUS).map(k=>[k,state.os.filter(o=>o.status===k).length]).filter(([,n])=>n>0);
  const total=state.os.length;let acc=0;
  const donut=counts.map(([k,n])=>{
    const frac=n/total,off=acc;acc+=frac;
    return `<circle cx="74" cy="74" r="58" fill="none" stroke="${STATUS[k].color}" stroke-width="17"
      stroke-dasharray="${Math.max(0,frac*364.4-3)} 364.4" stroke-dashoffset="${-off*364.4}"/>`}).join("");
  const agenda=state.os.filter(o=>["hoje","amanhã"].includes(o.quando)&&o.status!=="concluida")
    .sort(ordemCronologica);
  return `
  ${head(`${saudacao()}, Marcos`,`${dataHoje()} · pendências do dia, sem caçar no WhatsApp.`,
    `<button class="btn btn-ghost" data-go2="agenda">${icon("agenda")}Ver agenda</button>`)}
  <section class="metrics" aria-label="Resumo">
    <div class="card metric"><div class="metric-top"><span class="metric-icon mi-green">${icon("lista")}</span>
      <span class="metric-label">OS de hoje</span><span class="delta delta-up">+2 vs ontem</span></div>
      <div class="metric-value">${hoje.length}</div><div class="metric-note">${state.os.filter(o=>o.status==="execucao").length} em execução agora</div></div>
    <div class="card metric"><div class="metric-top"><span class="metric-icon mi-amber">${icon("clock")}</span>
      <span class="metric-label">Aguardando aprovação</span><span class="delta delta-warn">cobrar</span></div>
      <div class="metric-value">${aguardando.length}</div><div class="metric-note">orçamentos enviados no WhatsApp</div></div>
    <div class="card metric"><div class="metric-top"><span class="metric-icon mi-blue">${icon("money")}</span>
      <span class="metric-label">A receber</span></div>
      <div class="metric-value">${brl(receber)}</div><div class="metric-note">${devendo} clientes devendo</div></div>
    <div class="card metric"><div class="metric-top"><span class="metric-icon mi-violet">${icon("equip")}</span>
      <span class="metric-label">Retornos vencendo</span></div>
      <div class="metric-value">2</div><div class="metric-note">garantia / manutenção preventiva</div></div>
  </section>

  <section class="dash-grid">
    <div class="card">
      <div class="card-head"><div><h2>Serviços por dia</h2><p class="card-sub">Últimos 7 dias · concluídos e agendados</p></div>
        <div class="spacer"></div><span class="chip chip-green"><span class="dot"></span>Semana boa</span></div>
      <div class="chart" role="img" aria-label="Gráfico de barras: ${semana.map(d=>d[0]+" "+d[1]).join(", ")}">
        ${semana.map(([d,n],i)=>`<div class="bar-col"><span class="bar-val">${n}</span>
          <div class="bar ${i===semana.length-1?"today":""}" style="height:${Math.round(n/max*118)}px"></div>
          <span class="bar-label">${d}</span></div>`).join("")}
      </div>
      <div class="chart-legend"><span><span class="sw" style="background:var(--primary)"></span>Hoje</span>
        <span><span class="sw" style="background:var(--surface-3)"></span>Dias anteriores</span>
        <span>Média: 4,7 serviços/dia</span></div>
    </div>
    <div class="card">
      <div class="card-head"><div><h2>OS por status</h2><p class="card-sub">Todas as ordens abertas e recentes</p></div></div>
      <div class="donut-wrap">
        <div class="donut"><svg width="148" height="148" viewBox="0 0 148 148" aria-hidden="true">
          <circle cx="74" cy="74" r="58" fill="none" stroke="var(--surface-2)" stroke-width="17"/>${donut}</svg>
          <div class="donut-center"><strong>${total}</strong><small>ordens</small></div></div>
        <div class="legend">${counts.map(([k,n])=>`<div class="legend-row">
          <span class="sw" style="background:${STATUS[k].color}"></span>${STATUS[k].label}<b>${n}</b></div>`).join("")}</div>
      </div>
    </div>
  </section>

  <section class="dash-grid-2">
    <div class="card">
      <div class="card-head"><div><h2>Agenda de hoje e amanhã</h2><p class="card-sub">Janela de horário combinada com o cliente</p></div>
        <div class="spacer"></div><button class="link-btn" data-go2="agenda">Ver agenda</button></div>
      ${agenda.map(o=>`<div class="row-item">
        <span class="time-chip">${esc(o.hora.split("–")[0])}<small>${esc(o.quando)}</small></span>
        <div class="row-main"><strong>${esc(o.cliente)}</strong><small>${esc(o.servico)} · OS #${o.id} · ${esc(o.tecnico)}</small></div>
        ${chip(o.status)}</div>`).join("")||`<div class="empty"><strong>Agenda livre</strong>Nenhuma visita marcada.</div>`}
    </div>
    <div class="card">
      <div class="card-head"><div><h2>Precisa da sua atenção</h2><p class="card-sub">Ordenado pelo que trava dinheiro primeiro</p></div></div>
      <div class="row-item"><div class="row-main"><strong>Orçamento #1042 sem resposta há 1 dia</strong>
        <small>Padaria Trigo Bom · ${brl(389.90)}</small></div>
        <button class="btn btn-ghost btn-sm" data-open="1042" data-open-to="publica">Ver página</button></div>
      <div class="row-item"><div class="row-main"><strong>Aguardando peça: placa inverter</strong>
        <small>OS #1038 · Mercado Boa Praça · chega sexta</small></div>
        <button class="btn btn-ghost btn-sm" data-open="1038">Abrir</button></div>
      <div class="row-item"><div class="row-main"><strong>Retorno de garantia amanhã</strong>
        <small>OS #1031 · Residencial Atlântico · sem custo</small></div>
        <button class="btn btn-ghost btn-sm" data-go2="equipamento">Equipamento</button></div>
      <div class="row-item"><div class="row-main"><strong>Quem deve há mais tempo</strong>
        <small>Clínica Sorriso · ${brl(640)} · 9 dias</small></div>
        <button class="btn btn-ghost btn-sm" data-go2="financeiro">Cobrar</button></div>
    </div>
  </section>

  <section class="card">
    <div class="card-head"><div><h2>Ordens recentes</h2><p class="card-sub">Clique numa linha pra abrir o detalhe</p></div>
      <div class="spacer"></div><button class="link-btn" data-go2="lista">Ver todas</button></div>
    ${osTable(state.os.slice(0,5))}
  </section>`;
}

/* ---------- 2. Nova OS / orçamento ---------- */
function screenNova(){
  return `
  ${head("Nova OS / orçamento","Preenche o mínimo, envia o link e o cliente aprova no WhatsApp.")}
  <form id="form-nova" novalidate>
  <div class="form-grid">
    <div class="card">
      <div class="card-head"><div><h2>Cliente e serviço</h2><p class="card-sub">Erro aparece junto do campo, sem apagar o que você digitou</p></div></div>
      <div class="two-col">
        <div class="field"><label for="f-cliente">Cliente *</label>
          <input id="f-cliente" name="cliente" autocomplete="name" placeholder="Ex.: Padaria Trigo Bom">
          <p class="field-error" id="e-cliente">Informe o nome do cliente.</p></div>
        <div class="field"><label for="f-bairro">Bairro</label>
          <input id="f-bairro" name="bairro" placeholder="Ex.: Centro"></div>
      </div>
      <div class="two-col">
        <div class="field"><label for="f-equip">Equipamento *</label>
          <input id="f-equip" name="equip" placeholder="Ex.: Split 12.000 BTUs · LG">
          <p class="field-error" id="e-equip">Informe o equipamento.</p></div>
        <div class="field"><label for="f-servico">Serviço *</label>
          <select id="f-servico" name="servico">
            <option value="">Escolher…</option><option>Higienização completa</option>
            <option>Manutenção preventiva</option><option>Instalação</option>
            <option>Troca de peça</option><option>Visita / diagnóstico</option></select>
          <p class="field-error" id="e-servico">Escolha o serviço.</p></div>
      </div>
      <div class="field"><label for="f-obs">Problema relatado</label>
        <textarea id="f-obs" name="obs" placeholder="O que o cliente contou, do jeito que ele falou…"></textarea></div>
      <div class="two-col">
        <div class="field"><label for="f-quando">Quando</label>
          <select id="f-quando" name="quando"><option>hoje</option><option>amanhã</option><option>sexta</option></select></div>
        <div class="field"><label for="f-hora">Janela de horário</label>
          <select id="f-hora" name="hora"><option>09h–11h</option><option>13h–15h</option><option>15h–17h</option></select></div>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><div><h2>Valores</h2><p class="card-sub">Total calculado na hora, sem surpresa</p></div></div>
      <div class="field"><label for="f-mao">Mão de obra (R$) *</label>
        <input id="f-mao" name="mao" inputmode="decimal" placeholder="0,00" value="289,90">
        <p class="field-error" id="e-mao">Informe um valor maior que zero.</p></div>
      <div class="field"><label for="f-peca">Peças / material (R$)</label>
        <input id="f-peca" name="peca" inputmode="decimal" placeholder="0,00" value="100,00"></div>
      <div class="summary-line"><span>Mão de obra</span><span class="price" id="s-mao">${brl(289.90)}</span></div>
      <div class="summary-line"><span>Peças / material</span><span class="price" id="s-peca">${brl(100)}</span></div>
      <div class="summary-line total"><span>Total pro cliente</span><span class="price" id="s-total">${brl(389.90)}</span></div>
      <p class="hint" style="color:var(--muted);font-size:13px">Validade do orçamento: ${esc(state.config.validade)}. Aprovado vira OS com o mesmo valor, congelado.</p>
      <div class="action-stack">
        <button class="btn btn-primary" type="submit">${icon("cliente")}Criar e gerar link de aprovação</button>
        <button class="btn btn-ghost" type="button" id="nova-cancelar">Cancelar</button>
      </div>
    </div>
  </div></form>`;
}
const parseMoney=s=>{const n=parseFloat(String(s).replace(/\./g,"").replace(",","."));return isNaN(n)?0:n};
function bindNova(){
  const mao=$("#f-mao"),peca=$("#f-peca");
  const upd=()=>{$("#s-mao").textContent=brl(parseMoney(mao.value));
    $("#s-peca").textContent=brl(parseMoney(peca.value));
    $("#s-total").textContent=brl(parseMoney(mao.value)+parseMoney(peca.value));};
  mao.addEventListener("input",upd);peca.addEventListener("input",upd);
  $("#nova-cancelar").addEventListener("click",()=>go("hoje"));
  $("#form-nova").addEventListener("submit",e=>{
    e.preventDefault();
    const checks=[["f-cliente","e-cliente",v=>v.trim().length>1],
      ["f-equip","e-equip",v=>v.trim().length>1],
      ["f-servico","e-servico",v=>!!v],
      ["f-mao","e-mao",v=>parseMoney(v)>0]];
    let firstBad=null;
    for(const [f,err,ok] of checks){
      const input=$("#"+f),valid=ok(input.value);
      input.setAttribute("aria-invalid",valid?"false":"true");
      $("#"+err).classList.toggle("show",!valid);
      if(!valid&&!firstBad)firstBad=input;
    }
    if(firstBad){firstBad.focus();toast("Falta preencher campo obrigatório.");return}
    const o={id:seq++,cliente:$("#f-cliente").value.trim(),bairro:$("#f-bairro").value.trim()||"—",
      equip:$("#f-equip").value.trim(),servico:$("#f-servico").value,status:"aguardando",
      quando:$("#f-quando").value,hora:$("#f-hora").value,
      valor:parseMoney(mao.value)+parseMoney(peca.value),pago:0,tecnico:"Marcos",garantia:"90 dias",
      hist:[["Orçamento criado","agora"],["Link de aprovação gerado","agora"]]};
    state.os.unshift(o);state.selected=o.id;
    toast(`Orçamento #${o.id} criado: ${brl(o.valor)}. Link pronto pra enviar.`);
    go("publica");
  });
}

/* ---------- 3. Lista de OS ---------- */
function screenLista(){
  const filters=[["todas","Todas"],["aguardando","Aguardando"],["agendada","Agendadas"],
    ["execucao","Em execução"],["peca","Aguardando peça"],["concluida","Concluídas"]];
  let list=state.os.filter(o=>state.filter==="todas"||o.status===state.filter);
  if(state.query)list=list.filter(o=>
    (`#${o.id} ${o.cliente} ${o.equip} ${o.servico} ${o.bairro}`).toLowerCase().includes(state.query));
  return `
  ${head("Ordens de serviço",`${state.os.length} ordens · busca e filtro sem recarregar`,
    `<button class="btn btn-primary" data-go2="nova">${icon("nova")}Nova OS</button>`)}
  <div class="card">
    <div class="card-head"><div class="filters" role="group" aria-label="Filtrar por status">
      ${filters.map(([k,l])=>`<button type="button" class="filter-btn ${state.filter===k?"on":""}" data-filter="${k}">${l}</button>`).join("")}
    </div><div class="spacer"></div>
    <span class="chip chip-gray">${list.length} resultado${list.length===1?"":"s"}${state.query?` pra “${esc(state.query)}”`:""}</span></div>
    ${osTable(list,state.query?"Nada encontrado nessa busca":"Nenhuma OS com esse status")}
  </div>`;
}
function bindLista(){
  $$("[data-filter]").forEach(b=>b.addEventListener("click",()=>{state.filter=b.dataset.filter;render()}));
}

/* ---------- 4. Detalhe da OS ---------- */
function screenDetalhe(){
  const o=byId(state.selected)||state.os[0];
  const action={
    aguardando:`<button class="btn btn-primary" data-open="${o.id}" data-open-to="publica">${icon("cliente")}Ver página do cliente</button>`,
    agendada:`<button class="btn btn-primary" id="d-iniciar">${icon("campo")}Iniciar execução</button>`,
    execucao:`<button class="btn btn-primary" data-go2="campo">${icon("campo")}Continuar execução</button>`,
    peca:`<button class="btn btn-primary" id="d-peca">${icon("check")}Peça chegou, reagendar</button>`,
    concluida:`<button class="btn btn-primary" data-go2="comprovante">${icon("comprovante")}Ver comprovante</button>`,
    cancelada:`<button class="btn btn-ghost" data-go2="lista">Voltar pra lista</button>`,
  }[o.status];
  return `
  ${head(`OS #${o.id} · ${esc(o.cliente)}`,esc(o.servico)+" · "+esc(o.equip),chip(o.status))}
  <div class="detail-grid">
    <div style="display:grid;gap:16px;min-width:0">
      <div class="card">
        <div class="card-head"><div><h2>Dados do atendimento</h2></div><div class="spacer"></div>${action}</div>
        <div class="kv">
          <div><small>Cliente</small><span>${esc(o.cliente)} · ${esc(o.bairro)}</span></div>
          <div><small>Equipamento</small><span>${esc(o.equip)}</span></div>
          <div><small>Quando</small><span>${esc(o.quando)} · ${esc(o.hora)}</span></div>
          <div><small>Técnico</small><span>${esc(o.tecnico)}</span></div>
          <div><small>Garantia</small><span>${esc(o.garantia)}</span></div>
          <div><small>Status</small><span>${STATUS[o.status].label}</span></div>
        </div>
      </div>
      <div class="card">
        <div class="card-head"><div><h2>Histórico</h2><p class="card-sub">Nada some: cancelar e reagendar ficam registrados</p></div></div>
        <ol class="timeline">${o.hist.map(([t,w])=>`<li><span class="t-dot"></span><strong>${esc(t)}</strong><small>${esc(w)}</small></li>`).join("")}</ol>
      </div>
    </div>
    <div style="display:grid;gap:16px;min-width:0">
      <div class="card">
        <div class="card-head"><div><h2>Valores</h2></div></div>
        <div class="summary-line"><span>Total aprovado</span><span class="price">${o.valor?brl(o.valor):"Sem custo"}</span></div>
        <div class="summary-line"><span>Já recebido</span><span class="price">${brl(o.pago)}</span></div>
        <div class="summary-line total"><span>Falta receber</span><span class="price">${brl(pendente(o))}</span></div>
        ${pendente(o)>0?`<div class="action-stack"><button class="btn btn-primary" id="d-receber">${icon("money")}Marcar recebido</button></div>`:""}
      </div>
      <div class="card">
        <div class="card-head"><div><h2>Ações</h2></div></div>
        <div class="action-stack" style="margin-top:0">
          <button class="btn btn-ghost" data-go2="equipamento">${icon("equip")}Histórico do equipamento</button>
          <button class="btn btn-ghost" data-go2="agenda">${icon("agenda")}Reagendar visita</button>
          ${o.status!=="concluida"&&o.status!=="cancelada"
            ?`<button class="btn btn-danger" id="d-cancelar">Cancelar OS</button>`:""}
        </div>
      </div>
    </div>
  </div>`;
}
function bindDetalhe(){
  const o=byId(state.selected)||state.os[0];
  const ini=$("#d-iniciar");if(ini)ini.addEventListener("click",()=>{
    o.status="execucao";o.hist.push(["Execução iniciada","agora"]);toast(`OS #${o.id} em execução.`);go("campo")});
  const peca=$("#d-peca");if(peca)peca.addEventListener("click",()=>{
    o.status="agendada";o.quando="sexta";o.hora="09h–11h";o.hist.push(["Peça chegou, visita reagendada","agora"]);
    toast("Peça registrada. Visita reagendada pra sexta 09h–11h.");render()});
  const rec=$("#d-receber");if(rec)rec.addEventListener("click",()=>{
    o.pago=o.valor;o.hist.push(["Pagamento recebido","agora"]);toast(`Recebido: ${brl(o.valor)}.`);render()});
  const can=$("#d-cancelar");if(can)can.addEventListener("click",()=>{
    o.status="cancelada";o.hist.push(["OS cancelada pelo dono","agora"]);
    toast(`OS #${o.id} cancelada. Histórico mantido.`);render()});
}

/* ---------- 5. Execução em campo ---------- */
function screenCampo(){
  const o=state.os.find(x=>x.status==="execucao")||byId(state.selected)||state.os[0];
  const done=state.checklist.filter(c=>c.done).length;
  return `
  ${head("Execução em campo",`OS #${o.id} · ${esc(o.cliente)} · ${esc(o.servico)}`,chip(o.status))}
  <div class="detail-grid">
    <div class="card">
      <div class="card-head"><div><h2>Checklist do serviço</h2>
        <p class="card-sub">${done} de ${state.checklist.length} feitos · concluir exige tudo + assinatura</p></div></div>
      ${state.checklist.map((c,i)=>`<label class="check-item ${c.done?"done":""}">
        <input type="checkbox" data-check="${i}" ${c.done?"checked":""}><span>${esc(c.label)}</span></label>`).join("")}
      <div class="alert alert-amber" id="campo-erro" hidden>${icon("alert")}<span id="campo-erro-txt"></span></div>
      <div class="action-stack">
        <button class="btn btn-primary" id="campo-concluir">${icon("check")}Concluir e gerar comprovante</button>
      </div>
    </div>
    <div style="display:grid;gap:16px;min-width:0">
      <div class="card">
        <div class="card-head"><div><h2>Foto antes / depois</h2><p class="card-sub">Prova do serviço, direto do celular</p></div></div>
        <div class="photo-grid">
          ${["antes","depois"].map(k=>`<label class="photo-slot">
            ${state.photos[k]?`<img src="${state.photos[k]}" alt="Foto ${k} do serviço">`:`${icon("camera")}<strong>Foto ${k}</strong><small>Toque pra enviar</small>`}
            <input type="file" accept="image/*" data-photo="${k}" hidden></label>`).join("")}
        </div>
      </div>
      <div class="card">
        <div class="card-head"><div><h2>Assinatura do cliente</h2>
          <p class="card-sub">Aceite na tela (não é certificado digital)</p></div>
          <div class="spacer"></div><button class="link-btn" id="sig-clear">Limpar</button></div>
        <canvas class="signature" id="sig" width="640" height="300" aria-label="Área pra assinar com o dedo ou mouse"></canvas>
        <p class="hint" id="sig-hint" style="color:var(--muted);font-size:13px;margin:10px 0 0">
          ${state.signed?"Assinatura registrada.":"Assine aqui pra liberar a conclusão."}</p>
      </div>
    </div>
  </div>`;
}
function bindCampo(){
  const o=state.os.find(x=>x.status==="execucao")||byId(state.selected)||state.os[0];
  $$("[data-check]").forEach(cb=>cb.addEventListener("change",()=>{
    state.checklist[+cb.dataset.check].done=cb.checked;render()}));
  $$("[data-photo]").forEach(inp=>inp.addEventListener("change",()=>{
    const f=inp.files[0];if(!f)return;
    const r=new FileReader();r.onload=()=>{state.photos[inp.dataset.photo]=r.result;
      toast(`Foto ${inp.dataset.photo} registrada.`);render()};r.readAsDataURL(f)}));
  const cv=$("#sig"),ctx=cv.getContext("2d");
  ctx.lineWidth=3.4;ctx.lineCap="round";
  ctx.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue("--text").trim()||"#16202a";
  let drawing=false;
  const pos=e=>{const r=cv.getBoundingClientRect();
    return [(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height]};
  cv.addEventListener("pointerdown",e=>{drawing=true;cv.setPointerCapture(e.pointerId);
    const [x,y]=pos(e);ctx.beginPath();ctx.moveTo(x,y)});
  cv.addEventListener("pointermove",e=>{if(!drawing)return;const [x,y]=pos(e);ctx.lineTo(x,y);ctx.stroke();
    if(!state.signed){state.signed=true;$("#sig-hint").textContent="Assinatura registrada."}});
  cv.addEventListener("pointerup",()=>drawing=false);
  $("#sig-clear").addEventListener("click",()=>{ctx.clearRect(0,0,cv.width,cv.height);
    state.signed=false;$("#sig-hint").textContent="Assine aqui pra liberar a conclusão."});
  $("#campo-concluir").addEventListener("click",()=>{
    const falta=state.checklist.filter(c=>!c.done).length;
    const err=$("#campo-erro");
    if(falta||!state.signed){
      $("#campo-erro-txt").textContent=falta
        ?`Faltam ${falta} itens do checklist antes de concluir.`
        :"Falta a assinatura do cliente antes de concluir.";
      err.hidden=false;err.scrollIntoView({behavior:"smooth",block:"center"});return;
    }
    o.status="concluida";o.quando="hoje";state.selected=o.id;
    o.hist.push(["Serviço concluído e assinado","agora"]);
    toast(`OS #${o.id} concluída. Valor foi pro financeiro.`);
    go("comprovante");
  });
}

/* ---------- 6. Clientes ---------- */
function screenClientes(){
  const map=new Map();
  for(const o of state.os){
    if(!map.has(o.cliente))map.set(o.cliente,{nome:o.cliente,bairro:o.bairro,os:0,devendo:0,ultima:o});
    const c=map.get(o.cliente);c.os++;c.devendo+=pendente(o);
  }
  const list=[...map.values()];
  return `
  ${head("Clientes",`${list.length} clientes com histórico recuperável, sem caçar conversa antiga`)}
  <div class="card"><div class="table-wrap"><table>
    <thead><tr><th>Cliente</th><th>Ordens</th><th>Último serviço</th><th class="num">Devendo</th><th></th></tr></thead>
    <tbody>${list.map(c=>`<tr>
      <td><div class="client-cell"><span class="avatar">${initials(c.nome)}</span>
        <span><span class="cell-main">${esc(c.nome)}</span><span class="cell-sub">${esc(c.bairro)}</span></span></div></td>
      <td>${c.os}</td><td><span class="cell-main">${esc(c.ultima.servico)}</span><span class="cell-sub">${esc(c.ultima.quando)}</span></td>
      <td class="num"><span class="price">${c.devendo?brl(c.devendo):"—"}</span></td>
      <td class="num"><button class="btn btn-ghost btn-sm" data-open="${c.ultima.id}">Abrir OS</button></td>
    </tr>`).join("")}</tbody></table></div></div>`;
}

/* ---------- 7. Equipamento ---------- */
function screenEquipamento(){
  const o=byId(1031);
  return `
  ${head("Equipamento","Histórico completo por aparelho: o diferencial que planilha não tem")}
  <div class="detail-grid">
    <div class="card">
      <div class="card-head"><div><h2>${esc(o.equip)}</h2>
        <p class="card-sub">${esc(o.cliente)} · ${esc(o.bairro)} · instalado há 2 anos</p></div>
        <div class="spacer"></div><span class="chip chip-amber"><span class="dot"></span>Retorno amanhã</span></div>
      <ol class="timeline">
        <li><span class="t-dot"></span><strong>Retorno de garantia agendado</strong><small>amanhã, 09h–11h · ruído novo relatado · sem custo</small></li>
        <li><span class="t-dot"></span><strong>Higienização completa</strong><small>há 4 meses · ${brl(349.90)} · fotos antes/depois guardadas</small></li>
        <li><span class="t-dot"></span><strong>Troca do capacitor</strong><small>há 9 meses · ${brl(279.90)} · garantia de 90 dias</small></li>
        <li><span class="t-dot"></span><strong>Instalação</strong><small>há 2 anos · ${brl(1290)} · garantia de 1 ano</small></li>
      </ol>
    </div>
    <div style="display:grid;gap:16px;min-width:0">
      <div class="card"><div class="card-head"><div><h2>Próxima manutenção</h2></div></div>
        <div class="summary-line"><span>Sugerida em</span><span class="price">junho / 2027</span></div>
        <div class="summary-line"><span>Garantia atual</span><span class="price">dentro do prazo</span></div>
        <div class="action-stack"><button class="btn btn-primary" id="eq-lembrete">${icon("clock")}Agendar lembrete pro cliente</button></div>
      </div>
      <div class="card"><div class="card-head"><div><h2>Resumo do aparelho</h2></div></div>
        <div class="summary-line"><span>Atendimentos</span><span class="price">4</span></div>
        <div class="summary-line"><span>Total já investido</span><span class="price">${brl(1919.80)}</span></div>
        <div class="summary-line"><span>Retornos de garantia</span><span class="price">1</span></div>
      </div>
    </div>
  </div>`;
}
function bindEquipamento(){
  $("#eq-lembrete").addEventListener("click",()=>toast("Lembrete agendado: o cliente recebe antes do vencimento."));
}

/* ---------- 8. Financeiro ---------- */
function screenFinanceiro(){
  const receber=state.os.filter(o=>pendente(o)>0);
  const total=receber.reduce((a,o)=>a+pendente(o),0);
  const recebido=state.os.reduce((a,o)=>a+o.pago,0);
  return `
  ${head("Financeiro","Quem deve, quanto e desde quando. Sem contabilidade complicada.")}
  <section class="metrics metrics-3">
    <div class="card metric"><div class="metric-top"><span class="metric-icon mi-blue">${icon("money")}</span>
      <span class="metric-label">A receber</span></div>
      <div class="metric-value">${brl(total)}</div><div class="metric-note">${receber.length} clientes devendo</div></div>
    <div class="card metric"><div class="metric-top"><span class="metric-icon mi-green">${icon("check")}</span>
      <span class="metric-label">Já recebido</span></div>
      <div class="metric-value">${brl(recebido)}</div><div class="metric-note">Pix, dinheiro e cartão manual</div></div>
    <div class="card metric"><div class="metric-top"><span class="metric-icon mi-amber">${icon("clock")}</span>
      <span class="metric-label">Mais antigo</span></div>
      <div class="metric-value">${brl(640)}</div><div class="metric-note">Clínica Sorriso · 9 dias</div></div>
  </section>
  <div class="card">
    <div class="card-head"><div><h2>Quem deve</h2><p class="card-sub">Marcar recebido atualiza os totais na hora</p></div></div>
    ${receber.length?`<div class="table-wrap"><table>
      <thead><tr><th>OS</th><th>Cliente</th><th>Status</th><th class="num">Total</th><th class="num">Falta</th><th></th></tr></thead>
      <tbody>${receber.map(o=>`<tr>
        <td><span class="os-id">#${o.id}</span></td>
        <td><div class="client-cell"><span class="avatar">${initials(o.cliente)}</span>
          <span><span class="cell-main">${esc(o.cliente)}</span><span class="cell-sub">${esc(o.servico)}</span></span></div></td>
        <td>${chip(o.status)}</td>
        <td class="num"><span class="price">${brl(o.valor)}</span></td>
        <td class="num"><span class="price">${brl(pendente(o))}</span></td>
        <td class="num"><button class="btn btn-primary btn-sm" data-receber="${o.id}">Recebido</button></td>
      </tr>`).join("")}</tbody></table></div>`
      :`<div class="empty"><strong>Ninguém devendo</strong>Tudo recebido. Semana fechada no azul.</div>`}
  </div>`;
}
function bindFinanceiro(){
  $$("[data-receber]").forEach(b=>b.addEventListener("click",()=>{
    const o=byId(+b.dataset.receber);o.pago=o.valor;
    o.hist.push(["Pagamento recebido","agora"]);
    toast(`Recebido de ${o.cliente}: ${brl(o.valor)}.`);render()}));
}

/* ---------- 9. Agenda ---------- */
function screenAgenda(){
  const dias=[[`Hoje · ${diaSemana(0)}`,["hoje"]],[`Amanhã · ${diaSemana(1)}`,["amanhã","sexta"]]];
  return `
  ${head("Agenda","Janela de horário, reagendar sem apagar o histórico")}
  <div class="dash-grid-2">
  ${dias.map(([titulo,quandos])=>{
    const list=state.os.filter(o=>quandos.includes(o.quando)&&o.status!=="concluida"&&o.status!=="cancelada")
      .sort(ordemCronologica);
    return `<div class="card"><div class="card-head"><div><h2>${titulo}</h2>
      <p class="card-sub">${list.length} visita${list.length===1?"":"s"}</p></div></div>
      ${list.map(o=>`<div class="row-item">
        <span class="time-chip">${esc(o.hora)}</span>
        <div class="row-main"><strong>${esc(o.cliente)}</strong>
          <small>${esc(o.servico)} · OS #${o.id} · ${esc(o.tecnico)} · ${esc(o.bairro)}</small></div>
        ${chip(o.status)}
        <button class="btn btn-ghost btn-sm" data-reagendar="${o.id}">Reagendar</button>
      </div>`).join("")||`<div class="empty"><strong>Sem visitas</strong>Dia livre.</div>`}
    </div>`}).join("")}
  </div>`;
}
function bindAgenda(){
  const janelas=["09h–11h","13h–15h","15h–17h"];
  $$("[data-reagendar]").forEach(b=>b.addEventListener("click",()=>{
    const o=byId(+b.dataset.reagendar);
    const next=janelas[(janelas.indexOf(o.hora)+1)%janelas.length];
    o.hist.push([`Reagendado de ${o.hora} pra ${next}`,"agora"]);o.hora=next;
    if(o.status==="aguardando")o.status="agendada";
    toast(`OS #${o.id} reagendada pra ${next}. Histórico mantido.`);render()}));
}

/* ---------- 10. Página do cliente ---------- */
function screenPublica(){
  const o=state.os.find(x=>x.status==="aguardando")||byId(state.selected)||state.os[0];
  const decided=o.status!=="aguardando";
  return `
  <div class="public-wrap">
    <div class="public-hero">
      <span class="brand-mark">${icon("equip")}</span>
      <h1>${esc(state.config.empresa)}</h1>
      <p>Orçamento #${o.id} pra ${esc(o.cliente)} · válido por ${esc(state.config.validade)}</p>
    </div>
    ${decided?`<div class="alert ${o.status==="cancelada"?"alert-red":"alert-green"}">${icon(o.status==="cancelada"?"alert":"check")}
      <span><strong>${o.status==="cancelada"?"Orçamento recusado.":o.status==="concluida"?"Serviço concluído. Obrigado!":"Orçamento aprovado!"}</strong>
      ${o.status==="agendada"||o.status==="execucao"?`Visita ${esc(o.quando)}, ${esc(o.hora)}. A gente confirma no WhatsApp.`:""}</span></div>`:""}
    <div class="card">
      <div class="card-head"><div><h2>${esc(o.servico)}</h2><p class="card-sub">${esc(o.equip)} · ${esc(o.bairro)}</p></div>
        <div class="spacer"></div>${chip(o.status)}</div>
      <div class="summary-line"><span>Serviço completo, com garantia de ${esc(o.garantia)}</span><span class="price">${brl(o.valor)}</span></div>
      <div class="summary-line"><span>Visita</span><span class="price">${esc(o.quando)} · ${esc(o.hora)}</span></div>
      <div class="summary-line total"><span>Total</span><span class="price">${o.valor?brl(o.valor):"Sem custo"}</span></div>
      <p style="color:var(--muted);font-size:13.5px;margin:14px 0 0">
        Sem instalar nada e sem criar conta. Aprovando, o valor fica fechado do jeito que está aqui.</p>
      ${decided?"":`<div class="action-stack">
        <button class="btn btn-primary" id="pub-aprovar">${icon("check")}Aprovar orçamento</button>
        <button class="btn btn-ghost" id="pub-alterar">Pedir alteração</button>
        <button class="btn btn-danger" id="pub-recusar">Recusar</button>
      </div>`}
    </div>
    <p style="text-align:center;color:var(--faint);font-size:12.5px;margin-top:16px">
      Link temporário e revogável · nenhum dado interno aparece aqui</p>
  </div>`;
}
function bindPublica(){
  const o=state.os.find(x=>x.status==="aguardando")||byId(state.selected)||state.os[0];
  const ap=$("#pub-aprovar");if(ap)ap.addEventListener("click",()=>{
    o.status="agendada";if(o.hora==="—")o.hora="09h–11h";if(o.quando.includes("sem resposta"))o.quando="amanhã";
    o.hist.push(["Orçamento aprovado pelo link","agora"]);state.selected=o.id;
    toast(`Cliente aprovou. OS #${o.id} agendada ${o.quando} ${o.hora}.`);render()});
  const al=$("#pub-alterar");if(al)al.addEventListener("click",()=>{
    o.hist.push(["Cliente pediu alteração","agora"]);
    toast("Pedido de alteração registrado. Nova versão sem apagar esta.");render()});
  const re=$("#pub-recusar");if(re)re.addEventListener("click",()=>{
    o.status="cancelada";o.hist.push(["Orçamento recusado pelo cliente","agora"]);
    toast("Orçamento recusado. Fica no histórico, sem insistir.");render()});
}

/* ---------- 11. Comprovante ---------- */
function screenComprovante(){
  const o=state.os.find(x=>x.status==="concluida"&&x.id===state.selected)
    ||state.os.find(x=>x.status==="concluida")||state.os[0];
  const msg=encodeURIComponent(`Olá! Segue o comprovante da OS #${o.id} (${o.servico}) da ${state.config.empresa}: ${brl(o.valor)}. Garantia de ${o.garantia}. Obrigado!`);
  return `
  ${head("Comprovante",`OS #${o.id} concluída · pronto pra mandar no WhatsApp`)}
  <div class="public-wrap"><div class="card">
    <div class="public-hero" style="padding-bottom:14px">
      <span class="brand-mark">${icon("check")}</span>
      <h1>Serviço concluído</h1><p>${esc(state.config.empresa)} · ${esc(state.config.cidade)}</p>
    </div>
    <div class="summary-line"><span>Cliente</span><span class="price">${esc(o.cliente)}</span></div>
    <div class="summary-line"><span>Serviço</span><span class="price">${esc(o.servico)}</span></div>
    <div class="summary-line"><span>Equipamento</span><span class="price">${esc(o.equip)}</span></div>
    <div class="summary-line"><span>Garantia</span><span class="price">${esc(o.garantia)}</span></div>
    <div class="summary-line"><span>Assinatura do cliente</span><span class="price">${state.signed?"Registrada":"—"}</span></div>
    <div class="summary-line total"><span>Total</span><span class="price">${o.valor?brl(o.valor):"Sem custo"}</span></div>
    <div class="summary-line"><span>Falta receber</span><span class="price">${brl(pendente(o))}</span></div>
    <div class="action-stack no-print">
      <a class="btn btn-primary" style="text-decoration:none" target="_blank" rel="noopener"
         href="https://wa.me/?text=${msg}">${icon("cliente")}Enviar no WhatsApp</a>
      <button class="btn btn-ghost" id="comp-print">Imprimir / salvar PDF</button>
      <button class="btn btn-ghost" data-go2="hoje">Voltar pra Hoje</button>
    </div>
  </div></div>`;
}
function bindComprovante(){$("#comp-print").addEventListener("click",()=>window.print())}

/* ---------- 12. Configurações ---------- */
function screenConfig(){
  const c=state.config;
  return `
  ${head("Configurações","Dados da empresa e padrões. Login e permissões entram na próxima fase.")}
  <div class="form-grid">
    <form class="card" id="form-config">
      <div class="card-head"><div><h2>Empresa</h2><p class="card-sub">Aparece no orçamento e no comprovante</p></div></div>
      <div class="field"><label for="c-empresa">Nome da empresa</label>
        <input id="c-empresa" value="${esc(c.empresa)}" autocomplete="organization"></div>
      <div class="two-col">
        <div class="field"><label for="c-cidade">Cidade / UF</label><input id="c-cidade" value="${esc(c.cidade)}"></div>
        <div class="field"><label for="c-whats">WhatsApp da empresa</label>
          <input id="c-whats" value="${esc(c.whats)}" inputmode="tel" autocomplete="tel"></div>
      </div>
      <div class="field"><label for="c-validade">Validade padrão do orçamento</label>
        <select id="c-validade">${["3 dias","7 dias","15 dias"].map(v=>
          `<option ${v===c.validade?"selected":""}>${v}</option>`).join("")}</select></div>
      <div class="action-stack"><button class="btn btn-primary" type="submit">${icon("check")}Salvar configurações</button></div>
    </form>
    <div style="display:grid;gap:16px;min-width:0">
      <div class="card"><div class="card-head"><div><h2>Seus dados são seus</h2>
        <p class="card-sub">Exportar sempre, sem ficar refém do sistema</p></div></div>
        <div class="action-stack" style="margin-top:0">
          <button class="btn btn-ghost" id="cfg-export">Exportar tudo em JSON</button>
        </div></div>
      <div class="card"><div class="card-head"><div><h2>Plano (hipótese)</h2>
        <p class="card-sub">Preço a validar com as empresas da lista</p></div></div>
        <div class="summary-line"><span>Grátis</span><span class="price">até 10 OS/mês</span></div>
        <div class="summary-line"><span>Entrada</span><span class="price">R$ 29,90–39,90/mês</span></div>
        <div class="summary-line"><span>Equipe</span><span class="price">R$ 49,90–89,90/mês</span></div>
      </div>
    </div>
  </div>`;
}
function bindConfig(){
  $("#form-config").addEventListener("submit",e=>{e.preventDefault();
    state.config={empresa:$("#c-empresa").value.trim()||state.config.empresa,
      cidade:$("#c-cidade").value.trim(),whats:$("#c-whats").value.trim(),
      validade:$("#c-validade").value};
    toast("Configurações salvas (protótipo: somem ao recarregar).")});
  $("#cfg-export").addEventListener("click",()=>{
    const blob=new Blob([JSON.stringify({empresa:state.config,os:state.os},null,2)],{type:"application/json"});
    const a=document.createElement("a");a.href=URL.createObjectURL(blob);
    a.download="climasul-os-export.json";a.click();URL.revokeObjectURL(a.href);
    toast("Exportação baixada em JSON.")});
}

/* ---------- render ---------- */
const RENDER={hoje:screenHoje,nova:screenNova,lista:screenLista,detalhe:screenDetalhe,
  campo:screenCampo,clientes:screenClientes,equipamento:screenEquipamento,
  financeiro:screenFinanceiro,agenda:screenAgenda,publica:screenPublica,
  comprovante:screenComprovante,config:screenConfig};
const BIND={nova:bindNova,lista:bindLista,detalhe:bindDetalhe,campo:bindCampo,
  equipamento:bindEquipamento,financeiro:bindFinanceiro,agenda:bindAgenda,
  publica:bindPublica,comprovante:bindComprovante,config:bindConfig};
function render(){
  renderNav();
  const el=$("#screen");
  el.innerHTML=RENDER[state.screen]();
  $$("[data-go2]",el).forEach(b=>b.addEventListener("click",()=>go(b.dataset.go2)));
  bindOpen(el);
  if(BIND[state.screen])BIND[state.screen]();
}
render();
/* Página aberta na virada do período (meio-dia/18h/meia-noite): saudação acompanha sem recarregar */
let saudacaoAtual=saudacao();
setInterval(()=>{const s=saudacao();
  if(s!==saudacaoAtual){saudacaoAtual=s;if(state.screen==="hoje")render()}},30000);
