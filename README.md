# ClimaSul OS — protótipo v4 (conserto geral da análise v2)

SaaS de orçamento + ordem de serviço pra microempresa de climatização do Sul.
Desktop primeiro, claro/escuro (escuro azul-marinho), mobile em cards.
**Sem login, sem banco/SQL e sem host real nesta fase** — estado salvo só
neste aparelho (localStorage), dados fictícios. O link do cliente é
**simulação local**: só abre neste navegador/aparelho; em outro celular
aparece inválido. Link externo real entra com o backend.

## O que a v4 corrigiu (análise: `~/workspace/your_files/saas-analise-v2.md`)

- **Simulação honesta**: aviso no detalhe do orçamento, na página do
  cliente e aqui. Prévia do dono (`?preview=1`) é só leitura, não marca
  visualizado e não aprova o próprio orçamento.
- **Rascunho não aprovável**: cliente só responde proposta marcada como
  enviada e dentro da validade — conferido também no clique (handler).
  Copiar link/abrir WhatsApp **não** marca enviado; botão explícito
  "Marcar como enviado" confirma. Revogar link gera token novo.
- **Versionamento de verdade**: cada versão guarda snapshot dos itens,
  desconto e total; editar gera versão + link novo sem apagar a anterior.
  OS aprovada congela os itens aprovados.
- **Expiração derivada em tudo**: lista, filtros, dashboard, atenção,
  financeiro e página do cliente tratam expirado igual.
- **Busca certa**: telefone só com 4+ dígitos; aceita `OS-1040` e
  `ORC-1042` (prefixos em toda a interface, número não colide mais).
- **Faixa 640–1023px**: sidebar de desktop fica (modo computador), mas
  listas viram cards e nada estoura; detalhe do cliente idem em 1440px.
  Mobile ganha botão **Mais** (Clientes/Financeiro/Configurações).
- **Contraste**: toast e botão de perigo legíveis no escuro; identidade
  da logo única nos dois temas; gráfico de status com cor por status;
  atraso com peso visual vermelho; métricas clicáveis.
- **Estados que não vazam**: peça chegou reagenda/abre sem sumir;
  comprovante só de OS concluída; cancelar com dinheiro recebido avisa
  da devolução; reabrir arquiva checklist/fotos/assinatura anteriores e
  começa execução limpa; estorno preserva o lançamento (ledger).
- **Persistência honesta**: erro ao salvar aparece na tela; dado
  corrompido vira backup + demonstração; outra aba sincroniza; desfazer
  é pontual (não apaga ação feita depois); export JSON sem tokens;
  CSV neutraliza fórmula; CSP no HTML.
- **Regras**: conflito de agenda por intervalo de horário, sem agendar
  no passado, desconto maior que os itens bloqueia, cliente duplicado
  por WhatsApp bloqueia, sobrescrever cadastro pede confirmação,
  checklist com "não se aplica", campo travado antes de iniciar,
  aceite digitado por teclado, upload focável, vencimento escolhido
  (não inventado), agenda com semanas anterior/próxima e atrasadas,
  rota desconhecida mostra 404, moeda com teto anti-erro de digitação.

## PDF do orçamento

No detalhe do orçamento: **Compartilhar PDF no WhatsApp**, **Baixar PDF**
e **Ver PDF** (na página do cliente também dá pra baixar). PDF A4 seco e
elegante, gerado no aparelho sem biblioteca externa: marca, cliente,
equipamento, itens, subtotal/desconto, total em destaque, validade,
garantia, condições e assinaturas. No celular, compartilhar usa o menu
do aparelho (`navigator.share` com arquivo) pra mandar o PDF no WhatsApp;
sem suporte (ex.: computador), baixa o arquivo e abre a conversa do
cliente pra anexar. Compartilhar/baixar **não** marca como enviado.

## Limites honestos

Protótipo: sem login, banco/SQL, host, nota fiscal ou WhatsApp API.
Preço R$ 49,90 é hipótese de piloto, ainda não vendido/cobrado.
Na versão real: login de provedor consolidado, permissão por
empresa/objeto conferida no servidor, token hasheado/expirável/
revogável, upload validado no servidor, backup com restore testado
(skill `ui_seguranca_saas`). Validar com donos reais antes do backend.

## Teste reproduzível

`node testes.mjs` — Chromium headless via CDP, sem dependências:
sobe servidor local, clica nos fluxos (criar rascunho → copiar não
envia → marcar enviado → preview só leitura → aprovar → OS aberta;
expirado; conflito por intervalo; comprovante bloqueado; campo
travado; reabrir; estorno) e confere overflow em
1440/1024/800/700/640/360 × claro/escuro × 7 rotas.
Resultado v4: **114 checks, 0 falhas** (+ checks de PDF: botões, arquivo
`%PDF` gerado e fallback de compartilhamento). Prints `v6-*` em `screenshots/`.
