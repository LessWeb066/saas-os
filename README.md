# ClimaSul OS — protótipo v2 (visual da referência)

SaaS de ordem de serviço pra microempresa de climatização do Sul.
Desktop primeiro: sidebar agrupada (Menu/Operação/Gestão), topbar com busca,
cards de métrica com delta, gráfico de barras, donut de status, tabela de OS.
**Modo claro e escuro** (segue o aparelho, botão Claro/Escuro na sidebar e na
topbar, escolha salva). Celular: menu inferior + folha "Mais" com as 12 telas.
**Sem login, banco ou host real** — dados fictícios em memória, somem ao recarregar.
Versão anterior guardada em `backup-v1/`.

## Como abrir
Abrir `index.html` no navegador (offline, sem CDN). Atalho `/` foca a busca.

## 12 telas funcionais
Hoje (dashboard) · Nova OS/orçamento · Ordens de serviço · Agenda ·
Detalhe da OS · Execução em campo · Clientes · Equipamento · Financeiro ·
Página do cliente · Comprovante · Configurações

## Fluxos que funcionam clicando
- Busca global filtra a lista; filtros por status; linha abre detalhe
- Nova OS: validação junto do campo sem apagar digitado, total automático,
  cria orçamento e abre a página do cliente
- Página do cliente: aprovar agenda a visita, alterar registra, recusar cancela
- Campo: checklist + foto antes/depois + assinatura desenhada;
  concluir bloqueia sem checklist/assinatura e gera comprovante
- Financeiro: marcar recebido baixa o total · Agenda: reagendar com histórico
- Configurações: salvar + exportar JSON · Comprovante: WhatsApp + imprimir/PDF

## Teste (2026-12-24)
Chromium headless clicando de verdade: 12 telas × desktop 1440 e mobile 360
× claro e escuro = 48 checks de overflow (scrollWidth == innerWidth, zero
corte) + 12 checks de fluxo = **60 checks, 0 falhas**. Prints `screenshots/v2-*`
conferidos visualmente (claro, escuro, mobile, lista, campo, página do cliente).

## Fora desta fase
Login, banco, host, nota fiscal, estoque, GPS, WhatsApp API, app nativo.
Quando entrar: skill `ui_seguranca_saas` (auth consolidada, permissão no
servidor anti-IDOR, cookie Secure/HttpOnly/SameSite, backup testado).
