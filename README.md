# ClimaSul OS — protótipo v3 (correções da análise de 5 agentes)

SaaS de orçamento + ordem de serviço pra microempresa de climatização do Sul.
Desktop primeiro, claro/escuro, mobile em cards. Sem login/banco/host reais
nesta fase: estado salvo no aparelho (localStorage), dados fictícios.

## O que a v3 corrigiu (análise: `~/workspace/your_files/saas-analise-5-agentes.md`)

- **Orçamento ≠ OS**: proposta tem ciclo próprio (rascunho → enviado →
  visualizado → aprovado/recusado/alteração/expirado). Só aprovação cria OS,
  e ela nasce **aberta**, nunca agendada sozinha. Recusar não cancela nada.
- **Página do cliente isolada**: `#/o/<token>` sem menu, busca ou dados da
  empresa — só aquela proposta, com aprovar/recusar/pedir alteração (texto
  obrigatório). Link visível, copiar e enviar no WhatsApp do cliente
  (telefone obrigatório e validado).
- **Tudo amarrado ao ID certo**: detalhe, campo, comprovante e equipamento
  só abrem a partir do registro; menu tem 7 telas de trabalho.
- **Campo por OS**: checklist por tipo de serviço, foto antes/depois
  (re-encodada no aparelho, sem EXIF/GPS) e assinatura salvos **naquela OS**;
  cliente ausente com motivo; concluir bloqueado sem checklist/fotos/aceite.
- **Financeiro honesto**: "a receber" é só dívida real (concluída/vencida);
  proposta e serviço futuro separados. Pagamento parcial, estorno, cobrar no
  WhatsApp com Pix, confirmação e **desfazer** nas ações destrutivas.
- **Moeda em centavos**: parser aceita `289,90`, `289.90`, `1.190,00`;
  negativo e lixo recusados. Datas ISO reais, agenda 7 dias com conflito
  de técnico detectado.
- **Mobile de verdade**: listas viram cards (sem tabela rolando), toque
  ≥44px, input 16px, contraste AA no claro e no escuro, preço nunca corta.
- **Negócio**: plano piloto R$ 49,90/mês, teste 14 dias, sem grátis
  permanente; exportação CSV/JSON; equipamento com próxima limpeza
  sugerida (motor de retorno).

## Limites honestos

Protótipo: sem login, banco, host, nota fiscal ou WhatsApp API. Token do
link é demonstrativo — em produção: token hasheado no servidor, expiração,
revogação, permissão por empresa/objeto, upload validado no servidor,
backup testado (skill `ui_seguranca_saas`).

## Teste

Chromium headless clicando nos fluxos (criar orçamento → link → aprovar →
agendar → campo com fotos/assinatura → concluir → comprovante; parcial +
desfazer; alteração com texto; 8 rotas mobile 360 escuro sem overflow;
800px modo computador com sidebar): **42/42 checks**. Prints `v4-*` em
`screenshots/`.
