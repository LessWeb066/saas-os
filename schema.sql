-- ============================================================================
-- ClimaSul OS / SaaS de ordens de servico -- schema Postgres para Supabase
-- ----------------------------------------------------------------------------
-- ESTADO: modelagem pronta para revisar e aplicar num projeto Supabase de
-- DESENVOLVIMENTO. Nenhuma conta foi conectada e nada aqui contem segredo.
--
-- Principios de seguranca (nao negociaveis):
--   1. Toda tabela de negocio tem empresa_id (multi-empresa desde o dia 1).
--   2. RLS ligado em tudo; sem policy = sem acesso (negar por padrao).
--   3. Nenhuma policy para anon. Link do cliente NAO le tabela direto:
--      passa por Edge Function com service_role chamando as funcoes
--      obter_orcamento_publico / decidir_orcamento_publico (token com hash).
--   4. Chave service_role/secret NUNCA vai pro navegador nem pro GitHub.
--      Ela ignora RLS. No front so a chave publica (anon/publishable).
--   5. FKs compostas (empresa_id, id) impedem ligar registro da empresa A
--      num cliente/equipamento/OS da empresa B, mesmo com bug no app.
--   6. Fotos/assinatura/PDF em bucket PRIVADO, caminho comecando pelo
--      empresa_id; acesso por URL assinada de curta duracao.
--   7. Dinheiro em centavos inteiros (bigint). Nunca float.
--
-- Como aplicar depois (ver README.md): SQL Editor do Supabase ou migration
-- versionada, uma vez, num projeto vazio. Depois rodar testes-ab.sql.
-- ============================================================================

create extension if not exists pgcrypto;
create extension if not exists btree_gist; -- conflito de agenda por intervalo

-- ----------------------------------------------------------------------------
-- Tipos
-- ----------------------------------------------------------------------------
create type public.papel_empresa as enum ('dono', 'admin', 'atendente', 'tecnico');

create type public.status_orcamento as enum (
  'rascunho', 'enviado', 'visualizado', 'aprovado',
  'recusado', 'alteracao_solicitada', 'expirado', 'cancelado'
);

create type public.status_os as enum (
  'aberta', 'agendada', 'em_execucao', 'aguardando_peca',
  'aguardando_cliente', 'concluida', 'cancelada'
);

create type public.status_visita as enum (
  'agendada', 'confirmada', 'realizada', 'cancelada', 'remarcada'
);

create type public.tipo_anexo as enum (
  'foto_antes', 'foto_depois', 'assinatura',
  'pdf_orcamento', 'pdf_comprovante', 'outro'
);

-- ----------------------------------------------------------------------------
-- Empresas e membros (auth.users e a tabela de login do Supabase Auth;
-- senha nunca fica nas nossas tabelas -- quem guarda hash e o Supabase Auth)
-- ----------------------------------------------------------------------------
create table public.empresas (
  id                    uuid primary key default gen_random_uuid(),
  nome                  text not null check (char_length(btrim(nome)) between 2 and 120),
  cidade                text,
  whatsapp              text check (whatsapp is null or whatsapp ~ '^[0-9]{10,15}$'),
  pix_chave             text,
  garantia_padrao_dias  integer not null default 90
                          check (garantia_padrao_dias between 0 and 730),
  criado_por            uuid references auth.users (id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create table public.usuarios_empresa (
  empresa_id    uuid not null references public.empresas (id) on delete cascade,
  user_id       uuid not null references auth.users (id) on delete cascade,
  papel         public.papel_empresa not null default 'tecnico',
  nome_exibicao text,
  ativo         boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  primary key (empresa_id, user_id)
);
create index usuarios_empresa_user_idx on public.usuarios_empresa (user_id) where ativo;

-- Contadores de numeracao ORC-/OS- por empresa (atribuidos por trigger).
create table public.empresa_contadores (
  empresa_id        uuid primary key references public.empresas (id) on delete cascade,
  proximo_orcamento bigint not null default 1 check (proximo_orcamento > 0),
  proximo_os        bigint not null default 1 check (proximo_os > 0)
);

-- Convite pra entrar numa empresa. So o HASH do token fica no banco.
create table public.convites_empresa (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references public.empresas (id) on delete cascade,
  email       text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  papel       public.papel_empresa not null default 'tecnico',
  token_hash  text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expira_em   timestamptz not null,
  aceito_em   timestamptz,
  criado_por  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (empresa_id, id)
);
create index convites_empresa_empresa_idx on public.convites_empresa (empresa_id, expira_em);

-- ----------------------------------------------------------------------------
-- Clientes e equipamentos
-- ----------------------------------------------------------------------------
create table public.clientes (
  id                uuid primary key default gen_random_uuid(),
  empresa_id        uuid not null references public.empresas (id) on delete cascade,
  nome              text not null check (char_length(btrim(nome)) between 2 and 160),
  telefone_whatsapp text check (telefone_whatsapp is null
                                  or telefone_whatsapp ~ '^[0-9]{10,15}$'),
  email             text check (email is null or email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  endereco          text,
  observacoes       text,
  arquivado_em      timestamptz,
  criado_por        uuid references auth.users (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (empresa_id, id)
);
-- Mesmo WhatsApp duas vezes na mesma empresa = cadastro duplicado.
create unique index clientes_empresa_telefone_uidx
  on public.clientes (empresa_id, telefone_whatsapp)
  where telefone_whatsapp is not null and arquivado_em is null;
create index clientes_empresa_nome_idx on public.clientes (empresa_id, nome);

create table public.equipamentos (
  id                 uuid primary key default gen_random_uuid(),
  empresa_id         uuid not null,
  cliente_id         uuid not null,
  descricao          text not null check (char_length(btrim(descricao)) between 2 and 200),
  marca              text,
  modelo             text,
  numero_serie       text,
  btus               integer check (btus is null or btus between 1000 and 200000),
  local_instalacao   text,
  proxima_limpeza_em date,
  arquivado_em       timestamptz,
  criado_por         uuid references auth.users (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (empresa_id, id),
  foreign key (empresa_id, cliente_id)
    references public.clientes (empresa_id, id) on delete cascade
);
create index equipamentos_empresa_cliente_idx
  on public.equipamentos (empresa_id, cliente_id);
create index equipamentos_empresa_limpeza_idx
  on public.equipamentos (empresa_id, proxima_limpeza_em)
  where proxima_limpeza_em is not null and arquivado_em is null;

-- ----------------------------------------------------------------------------
-- Orcamentos: ciclo comercial separado da OS.
-- Versao enviada e imutavel (snapshot); editar gera versao nova + token novo.
-- ----------------------------------------------------------------------------
create table public.orcamentos (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null,
  numero          bigint, -- atribuido por trigger; app nao manda numero
  cliente_id      uuid not null,
  equipamento_id  uuid,
  servico_tipo    text not null,
  descricao       text,
  status          public.status_orcamento not null default 'rascunho',
  versao_atual    integer not null default 1 check (versao_atual > 0),
  validade_dias   integer not null default 7 check (validade_dias between 1 and 90),
  garantia_dias   integer not null default 90 check (garantia_dias between 0 and 730),
  enviado_em      timestamptz,
  visualizado_em  timestamptz,
  decidido_em     timestamptz,
  expira_em       timestamptz,
  -- Link publico do cliente: guarda SO o hash SHA-256 do token.
  -- Token cru (32+ bytes aleatorios) so existe no link enviado.
  token_hash      text unique check (token_hash is null or token_hash ~ '^[0-9a-f]{64}$'),
  token_expira_em timestamptz,
  token_revogado_em timestamptz,
  criado_por      uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, numero),
  foreign key (empresa_id, cliente_id)
    references public.clientes (empresa_id, id) on delete restrict,
  foreign key (empresa_id, equipamento_id)
    references public.equipamentos (empresa_id, id) on delete set null (equipamento_id)
);
create index orcamentos_empresa_status_idx
  on public.orcamentos (empresa_id, status, created_at desc);
create index orcamentos_empresa_cliente_idx
  on public.orcamentos (empresa_id, cliente_id);

create table public.orcamento_versoes (
  id                uuid primary key default gen_random_uuid(),
  empresa_id        uuid not null,
  orcamento_id      uuid not null,
  versao            integer not null check (versao > 0),
  subtotal_centavos bigint not null default 0 check (subtotal_centavos >= 0),
  desconto_centavos bigint not null default 0
                      check (desconto_centavos >= 0
                             and desconto_centavos <= subtotal_centavos),
  total_centavos    bigint not null default 0
                      check (total_centavos = subtotal_centavos - desconto_centavos),
  fechada_em        timestamptz, -- preenchido ao enviar: vira imutavel
  criado_por        uuid references auth.users (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (empresa_id, id),
  unique (orcamento_id, versao),
  foreign key (empresa_id, orcamento_id)
    references public.orcamentos (empresa_id, id) on delete cascade
);

create table public.orcamento_itens (
  id                       uuid primary key default gen_random_uuid(),
  empresa_id               uuid not null,
  versao_id                uuid not null,
  ordem                    integer not null default 1 check (ordem > 0),
  descricao                text not null check (char_length(btrim(descricao)) between 1 and 300),
  quantidade               integer not null default 1 check (quantidade > 0),
  valor_unitario_centavos  bigint not null check (valor_unitario_centavos >= 0),
  total_centavos           bigint generated always as
                             (quantidade * valor_unitario_centavos) stored,
  created_at               timestamptz not null default now(),
  unique (empresa_id, id),
  foreign key (empresa_id, versao_id)
    references public.orcamento_versoes (empresa_id, id) on delete cascade
);
create index orcamento_itens_versao_idx on public.orcamento_itens (versao_id, ordem);

-- Decisao do cliente (aprovou / recusou / pediu alteracao), append-only.
create table public.orcamento_decisoes (
  id           uuid primary key default gen_random_uuid(),
  empresa_id   uuid not null,
  orcamento_id uuid not null,
  versao_id    uuid not null,
  decisao      text not null check (decisao in ('aprovado', 'recusado', 'alteracao')),
  mensagem     text check (mensagem is null or char_length(mensagem) <= 1000),
  -- Sem guardar IP cru: hash com sal do servidor, so pra auditoria/rate limit.
  ip_hash      text,
  created_at   timestamptz not null default now(),
  unique (empresa_id, id),
  foreign key (empresa_id, orcamento_id)
    references public.orcamentos (empresa_id, id) on delete cascade,
  foreign key (empresa_id, versao_id)
    references public.orcamento_versoes (empresa_id, id) on delete cascade,
  check (decisao <> 'alteracao' or char_length(btrim(coalesce(mensagem, ''))) >= 3)
);

-- ----------------------------------------------------------------------------
-- Ordens de servico: ciclo operacional. Nasce da aprovacao (snapshot
-- congelado) ou de retorno de garantia. Aprovar NAO agenda sozinho.
-- ----------------------------------------------------------------------------
create table public.ordens_servico (
  id                       uuid primary key default gen_random_uuid(),
  empresa_id               uuid not null,
  numero                   bigint, -- atribuido por trigger
  orcamento_id             uuid,
  orcamento_versao_id      uuid,
  cliente_id               uuid not null,
  equipamento_id           uuid,
  retorno_de_os_id         uuid,
  retorno_garantia         boolean not null default false,
  servico_tipo             text not null,
  descricao                text,
  itens_snapshot           jsonb not null default '[]'::jsonb,
  desconto_snapshot_centavos bigint not null default 0
                             check (desconto_snapshot_centavos >= 0),
  valor_centavos           bigint not null default 0 check (valor_centavos >= 0),
  status                   public.status_os not null default 'aberta',
  garantia_dias            integer not null default 90
                             check (garantia_dias between 0 and 730),
  garantia_ate             date,
  vencimento               date,
  peca_nota                text,
  concluida_em             timestamptz,
  cancelada_em             timestamptz,
  cancelamento_motivo      text,
  criado_por               uuid references auth.users (id) on delete set null,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, numero),
  -- Uma OS por orcamento aprovado (aprovar 2x nao duplica).
  unique (orcamento_id),
  foreign key (empresa_id, cliente_id)
    references public.clientes (empresa_id, id) on delete restrict,
  foreign key (empresa_id, equipamento_id)
    references public.equipamentos (empresa_id, id) on delete set null (equipamento_id),
  foreign key (empresa_id, orcamento_id)
    references public.orcamentos (empresa_id, id) on delete set null (orcamento_id),
  foreign key (empresa_id, orcamento_versao_id)
    references public.orcamento_versoes (empresa_id, id) on delete set null (orcamento_versao_id),
  foreign key (empresa_id, retorno_de_os_id)
    references public.ordens_servico (empresa_id, id) on delete set null (retorno_de_os_id),
  check (status <> 'cancelada' or cancelada_em is not null),
  check (status <> 'concluida' or concluida_em is not null)
);
create index ordens_empresa_status_idx
  on public.ordens_servico (empresa_id, status, created_at desc);
create index ordens_empresa_cliente_idx
  on public.ordens_servico (empresa_id, cliente_id);
create index ordens_empresa_vencimento_idx
  on public.ordens_servico (empresa_id, vencimento)
  where vencimento is not null and status <> 'cancelada';

-- Agenda: visitas com inicio/fim reais. O banco recusa dois atendimentos
-- sobrepostos pro mesmo tecnico (nao e so horario igual: intervalo inteiro).
create table public.visitas (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null,
  os_id          uuid not null,
  tecnico_user_id uuid,
  inicio         timestamptz not null,
  fim            timestamptz not null,
  status         public.status_visita not null default 'agendada',
  observacoes    text,
  criado_por     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (empresa_id, id),
  check (fim > inicio),
  foreign key (empresa_id, os_id)
    references public.ordens_servico (empresa_id, id) on delete cascade,
  foreign key (empresa_id, tecnico_user_id)
    references public.usuarios_empresa (empresa_id, user_id) on delete set null (tecnico_user_id),
  exclude using gist (
    empresa_id with =,
    tecnico_user_id with =,
    tstzrange(inicio, fim) with &&
  ) where (tecnico_user_id is not null and status in ('agendada', 'confirmada'))
);
create index visitas_empresa_inicio_idx on public.visitas (empresa_id, inicio);
create index visitas_empresa_os_idx on public.visitas (empresa_id, os_id);

-- Execucao em campo POR OS e POR TENTATIVA: reabrir arquiva a anterior e
-- comeca limpa; checklist/foto/assinatura nunca vazam pra outra OS.
create table public.execucoes (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null,
  os_id           uuid not null,
  tentativa       integer not null default 1 check (tentativa > 0),
  status          text not null default 'em_andamento'
                    check (status in ('em_andamento', 'concluida', 'arquivada')),
  iniciada_em     timestamptz not null default now(),
  concluida_em    timestamptz,
  observacoes     text,
  cliente_ausente boolean not null default false,
  ausente_motivo  text,
  aceite_tipo     text check (aceite_tipo is null or aceite_tipo in
                    ('assinatura', 'aceite_digitado', 'cliente_ausente')),
  aceite_nome     text,
  aceite_em       timestamptz,
  tecnico_user_id uuid,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (empresa_id, id),
  unique (os_id, tentativa),
  foreign key (empresa_id, os_id)
    references public.ordens_servico (empresa_id, id) on delete cascade,
  foreign key (empresa_id, tecnico_user_id)
    references public.usuarios_empresa (empresa_id, user_id) on delete set null (tecnico_user_id),
  check (not cliente_ausente
         or char_length(btrim(coalesce(ausente_motivo, ''))) >= 3)
);
create index execucoes_empresa_os_idx on public.execucoes (empresa_id, os_id);

create table public.checklist_execucao (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null,
  execucao_id uuid not null,
  ordem       integer not null default 1 check (ordem > 0),
  rotulo      text not null check (char_length(btrim(rotulo)) between 1 and 200),
  estado      text not null default 'pendente'
                check (estado in ('pendente', 'feito', 'nao_aplica')),
  marcado_em  timestamptz,
  marcado_por uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (empresa_id, id),
  foreign key (empresa_id, execucao_id)
    references public.execucoes (empresa_id, id) on delete cascade
);
create index checklist_execucao_idx on public.checklist_execucao (execucao_id, ordem);

-- Financeiro: lancamento preservado. Estorno marca, nunca apaga.
-- "A receber" = OS concluida/vencida com saldo; orcamento nao e divida.
create table public.pagamentos (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null,
  os_id          uuid not null,
  valor_centavos bigint not null check (valor_centavos > 0),
  forma          text not null default 'Pix',
  recebido_em    date not null default current_date,
  estornado_em   timestamptz,
  estorno_motivo text,
  criado_por     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (empresa_id, id),
  foreign key (empresa_id, os_id)
    references public.ordens_servico (empresa_id, id) on delete restrict,
  check (estornado_em is null
         or char_length(btrim(coalesce(estorno_motivo, ''))) >= 3)
);
create index pagamentos_empresa_os_idx on public.pagamentos (empresa_id, os_id);

-- Arquivos: o binario mora no Storage privado; aqui fica o registro.
-- Caminho obrigatorio: <empresa_id>/<os_id>/<tipo>-<uuid>.<ext>
create table public.anexos (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null,
  os_id          uuid,
  execucao_id    uuid,
  orcamento_id   uuid,
  tipo           public.tipo_anexo not null,
  storage_bucket text not null default 'os-anexos'
                   check (storage_bucket = 'os-anexos'),
  storage_path   text not null unique,
  mime_type      text not null check (mime_type in
                   ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  tamanho_bytes  bigint not null check (tamanho_bytes > 0 and tamanho_bytes <= 10485760),
  criado_por     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  unique (empresa_id, id),
  check (storage_path like empresa_id::text || '/%'),
  check (os_id is not null or orcamento_id is not null),
  foreign key (empresa_id, os_id)
    references public.ordens_servico (empresa_id, id) on delete cascade,
  foreign key (empresa_id, execucao_id)
    references public.execucoes (empresa_id, id) on delete cascade,
  foreign key (empresa_id, orcamento_id)
    references public.orcamentos (empresa_id, id) on delete cascade
);
create index anexos_empresa_os_idx on public.anexos (empresa_id, os_id, tipo);

-- Historico/auditoria append-only (sem update, sem delete via RLS).
create table public.eventos (
  id            uuid primary key default gen_random_uuid(),
  empresa_id    uuid not null references public.empresas (id) on delete cascade,
  entidade_tipo text not null check (entidade_tipo in
                  ('empresa', 'cliente', 'equipamento', 'orcamento', 'os',
                   'visita', 'execucao', 'pagamento', 'anexo')),
  entidade_id   uuid not null,
  acao          text not null,
  detalhes      jsonb not null default '{}'::jsonb,
  ator_user_id  uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now()
);
create index eventos_empresa_entidade_idx
  on public.eventos (empresa_id, entidade_tipo, entidade_id, created_at desc);

-- ----------------------------------------------------------------------------
-- Funcoes de apoio. security definer + search_path fixo; so leem auth.uid().
-- Sao o coracao das policies: membro ativo daquela empresa, ou nada.
-- ----------------------------------------------------------------------------
create or replace function public.eh_membro(p_empresa_id uuid)
returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.usuarios_empresa ue
    where ue.empresa_id = p_empresa_id
      and ue.user_id = (select auth.uid())
      and ue.ativo
  );
$$;

create or replace function public.tem_papel(
  p_empresa_id uuid, p_papeis public.papel_empresa[])
returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.usuarios_empresa ue
    where ue.empresa_id = p_empresa_id
      and ue.user_id = (select auth.uid())
      and ue.ativo
      and ue.papel = any (p_papeis)
  );
$$;

revoke all on function public.eh_membro(uuid) from public, anon;
revoke all on function public.tem_papel(uuid, public.papel_empresa[]) from public, anon;
grant execute on function public.eh_membro(uuid) to authenticated;
grant execute on function public.tem_papel(uuid, public.papel_empresa[]) to authenticated;

-- Criar empresa + dono + contador numa transacao so. Insert direto em
-- empresas nao tem policy (negado); o caminho oficial e esta funcao.
create or replace function public.criar_empresa(
  p_nome text, p_cidade text default null, p_whatsapp text default null)
returns uuid
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_empresa_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'precisa estar logado' using errcode = '42501';
  end if;
  insert into public.empresas (nome, cidade, whatsapp, criado_por)
  values (btrim(p_nome), p_cidade, p_whatsapp, (select auth.uid()))
  returning id into v_empresa_id;
  insert into public.usuarios_empresa (empresa_id, user_id, papel)
  values (v_empresa_id, (select auth.uid()), 'dono');
  return v_empresa_id;
end;
$$;
revoke all on function public.criar_empresa(text, text, text) from public, anon;
grant execute on function public.criar_empresa(text, text, text) to authenticated;

-- Aceitar convite: token cru so no link; banco compara hash, email do login
-- precisa bater com o email convidado, prazo e uso unico conferidos.
create or replace function public.aceitar_convite(p_token text)
returns uuid
language plpgsql security definer set search_path = public, extensions, pg_temp
as $$
declare
  v_convite public.convites_empresa%rowtype;
  v_email   text := lower(coalesce((select auth.jwt()) ->> 'email', ''));
begin
  if (select auth.uid()) is null then
    raise exception 'precisa estar logado' using errcode = '42501';
  end if;
  select * into v_convite from public.convites_empresa
  where token_hash = encode(digest(p_token, 'sha256'), 'hex')
  for update;
  if not found or v_convite.aceito_em is not null
     or v_convite.expira_em <= now() then
    raise exception 'convite invalido ou vencido' using errcode = '42501';
  end if;
  if lower(v_convite.email) <> v_email then
    raise exception 'convite e pra outro email' using errcode = '42501';
  end if;
  insert into public.usuarios_empresa (empresa_id, user_id, papel)
  values (v_convite.empresa_id, (select auth.uid()), v_convite.papel)
  on conflict (empresa_id, user_id)
    do update set ativo = true, papel = excluded.papel;
  update public.convites_empresa set aceito_em = now() where id = v_convite.id;
  return v_convite.empresa_id;
end;
$$;
revoke all on function public.aceitar_convite(text) from public, anon;
grant execute on function public.aceitar_convite(text) to authenticated;

-- ----------------------------------------------------------------------------
-- Triggers genericos
-- ----------------------------------------------------------------------------
create or replace function public.tocar_updated_at()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin new.updated_at := now(); return new; end;
$$;

-- Registro nunca muda de empresa (nem entre duas empresas do mesmo dono).
create or replace function public.bloquear_troca_empresa()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.empresa_id is distinct from old.empresa_id then
    raise exception 'empresa_id nao pode mudar' using errcode = '42501';
  end if;
  return new;
end;
$$;

create or replace function public.criar_contador_empresa()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
begin
  insert into public.empresa_contadores (empresa_id) values (new.id)
  on conflict (empresa_id) do nothing;
  return new;
end;
$$;
create trigger empresas_criar_contador
  after insert on public.empresas
  for each row execute function public.criar_contador_empresa();

-- Numeracao ORC-/OS- atomica por empresa.
create or replace function public.atribuir_numero()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
begin
  if new.numero is not null then return new; end if;
  insert into public.empresa_contadores (empresa_id) values (new.empresa_id)
  on conflict (empresa_id) do nothing;
  if tg_table_name = 'orcamentos' then
    update public.empresa_contadores
       set proximo_orcamento = proximo_orcamento + 1
     where empresa_id = new.empresa_id
     returning proximo_orcamento - 1 into new.numero;
  else
    update public.empresa_contadores
       set proximo_os = proximo_os + 1
     where empresa_id = new.empresa_id
     returning proximo_os - 1 into new.numero;
  end if;
  return new;
end;
$$;
create trigger orcamentos_numero before insert on public.orcamentos
  for each row execute function public.atribuir_numero();
create trigger ordens_numero before insert on public.ordens_servico
  for each row execute function public.atribuir_numero();

-- Versao fechada (enviada) e imutavel, itens idem.
create or replace function public.proteger_versao_fechada()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if old.fechada_em is not null then
    raise exception 'versao enviada e imutavel; crie uma versao nova'
      using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger orcamento_versoes_imutavel
  before update or delete on public.orcamento_versoes
  for each row execute function public.proteger_versao_fechada();

create or replace function public.proteger_item_versao_fechada()
returns trigger language plpgsql set search_path = public, pg_temp as $$
declare v_fechada timestamptz;
begin
  select fechada_em into v_fechada from public.orcamento_versoes
   where id = coalesce(new.versao_id, old.versao_id);
  if v_fechada is not null then
    raise exception 'item de versao enviada e imutavel' using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger orcamento_itens_imutavel
  before insert or update or delete on public.orcamento_itens
  for each row execute function public.proteger_item_versao_fechada();

-- Tecnico executa, mas nao mexe em valor/cliente da OS.
create or replace function public.proteger_campos_os()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
begin
  if public.tem_papel(old.empresa_id, array['tecnico']::public.papel_empresa[])
     and not public.tem_papel(old.empresa_id,
             array['dono','admin','atendente']::public.papel_empresa[])
     and (new.valor_centavos is distinct from old.valor_centavos
          or new.cliente_id is distinct from old.cliente_id
          or new.orcamento_id is distinct from old.orcamento_id) then
    raise exception 'tecnico nao altera valor/cliente da OS'
      using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger ordens_proteger_campos
  before update on public.ordens_servico
  for each row execute function public.proteger_campos_os();

-- Empresa nunca fica sem dono ativo.
create or replace function public.proteger_ultimo_dono()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
begin
  if old.papel = 'dono' and old.ativo
     and (tg_op = 'DELETE' or not new.ativo or new.papel <> 'dono')
     and not exists (
       select 1 from public.usuarios_empresa ue
       where ue.empresa_id = old.empresa_id and ue.papel = 'dono'
         and ue.ativo and ue.user_id <> old.user_id) then
    raise exception 'empresa precisa de pelo menos um dono ativo'
      using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger usuarios_proteger_ultimo_dono
  before update or delete on public.usuarios_empresa
  for each row execute function public.proteger_ultimo_dono();

-- updated_at + bloquear troca de empresa em todas as tabelas de negocio.
do $$
declare t text;
begin
  foreach t in array array[
    'empresas','usuarios_empresa','clientes','equipamentos','orcamentos',
    'orcamento_versoes','ordens_servico','visitas','execucoes',
    'checklist_execucao','pagamentos']
  loop
    execute format(
      'create trigger %I before update on public.%I '
      'for each row execute function public.tocar_updated_at()',
      t || '_updated_at', t);
  end loop;
  foreach t in array array[
    'usuarios_empresa','convites_empresa','clientes','equipamentos',
    'orcamentos','orcamento_versoes','orcamento_itens','orcamento_decisoes',
    'ordens_servico','visitas','execucoes','checklist_execucao',
    'pagamentos','anexos','eventos']
  loop
    execute format(
      'create trigger %I before update on public.%I '
      'for each row execute function public.bloquear_troca_empresa()',
      t || '_empresa_fixa', t);
  end loop;
end;
$$;

-- ----------------------------------------------------------------------------
-- Link publico do cliente: NENHUM acesso anon direto as tabelas.
-- A Edge Function (servidor, chave service_role) recebe o token do link,
-- aplica rate limit e chama estas funcoes. So service_role pode executar.
-- Retorno e DTO minimo: nada de custo interno, outra OS ou dado da empresa
-- alem do necessario pra proposta.
-- ----------------------------------------------------------------------------
create or replace function public.obter_orcamento_publico(p_token text)
returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp
as $$
declare
  v_orc public.orcamentos%rowtype;
  v_ver public.orcamento_versoes%rowtype;
  v_resultado jsonb;
begin
  if p_token is null or char_length(p_token) < 32 then return null; end if;
  select * into v_orc from public.orcamentos
   where token_hash = encode(digest(p_token, 'sha256'), 'hex')
   for update;
  if not found or v_orc.token_revogado_em is not null
     or (v_orc.token_expira_em is not null and v_orc.token_expira_em <= now())
     or v_orc.status in ('rascunho', 'cancelado') then
    return null;
  end if;
  if v_orc.status = 'enviado' then
    update public.orcamentos
       set status = 'visualizado', visualizado_em = coalesce(visualizado_em, now())
     where id = v_orc.id returning * into v_orc;
  end if;
  select * into v_ver from public.orcamento_versoes
   where orcamento_id = v_orc.id and versao = v_orc.versao_atual;
  select jsonb_build_object(
    'numero', v_orc.numero,
    'versao', v_orc.versao_atual,
    'status', case when v_orc.status in ('enviado','visualizado')
                    and v_orc.expira_em is not null and v_orc.expira_em <= now()
                   then 'expirado' else v_orc.status::text end,
    'servico_tipo', v_orc.servico_tipo,
    'descricao', v_orc.descricao,
    'validade_dias', v_orc.validade_dias,
    'garantia_dias', v_orc.garantia_dias,
    'expira_em', v_orc.expira_em,
    'empresa', jsonb_build_object('nome', e.nome, 'cidade', e.cidade,
                                  'whatsapp', e.whatsapp,
                                  -- Pix so depois de aprovado.
                                  'pix_chave', case when v_orc.status = 'aprovado'
                                                    then e.pix_chave end),
    'cliente', jsonb_build_object('nome', c.nome),
    'equipamento', eq.descricao,
    'itens', coalesce((select jsonb_agg(jsonb_build_object(
                          'descricao', i.descricao, 'quantidade', i.quantidade,
                          'valor_unitario_centavos', i.valor_unitario_centavos,
                          'total_centavos', i.total_centavos)
                        order by i.ordem)
                       from public.orcamento_itens i where i.versao_id = v_ver.id),
                      '[]'::jsonb),
    'subtotal_centavos', v_ver.subtotal_centavos,
    'desconto_centavos', v_ver.desconto_centavos,
    'total_centavos', v_ver.total_centavos
  ) into v_resultado
  from public.empresas e
  join public.clientes c on c.id = v_orc.cliente_id
  left join public.equipamentos eq on eq.id = v_orc.equipamento_id
  where e.id = v_orc.empresa_id;
  return v_resultado;
end;
$$;

create or replace function public.decidir_orcamento_publico(
  p_token text, p_decisao text, p_mensagem text default null,
  p_ip_hash text default null)
returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp
as $$
declare
  v_orc public.orcamentos%rowtype;
  v_ver public.orcamento_versoes%rowtype;
  v_os  public.ordens_servico%rowtype;
begin
  if p_token is null or char_length(p_token) < 32
     or p_decisao not in ('aprovado', 'recusado', 'alteracao') then
    return null;
  end if;
  if p_decisao = 'alteracao'
     and char_length(btrim(coalesce(p_mensagem, ''))) < 3 then
    raise exception 'descreva a alteracao pedida' using errcode = '22023';
  end if;
  select * into v_orc from public.orcamentos
   where token_hash = encode(digest(p_token, 'sha256'), 'hex')
   for update;
  if not found or v_orc.token_revogado_em is not null
     or (v_orc.token_expira_em is not null and v_orc.token_expira_em <= now())
     or v_orc.status not in ('enviado', 'visualizado')
     or (v_orc.expira_em is not null and v_orc.expira_em <= now()) then
    return null; -- invalido, vencido ou ja decidido: nao decide de novo
  end if;
  select * into v_ver from public.orcamento_versoes
   where orcamento_id = v_orc.id and versao = v_orc.versao_atual;
  if not found then return null; end if;

  insert into public.orcamento_decisoes
    (empresa_id, orcamento_id, versao_id, decisao, mensagem, ip_hash)
  values (v_orc.empresa_id, v_orc.id, v_ver.id, p_decisao,
          nullif(btrim(coalesce(p_mensagem, '')), ''), p_ip_hash);

  if p_decisao = 'aprovado' then
    update public.orcamento_versoes set fechada_em = coalesce(fechada_em, now())
     where id = v_ver.id;
    update public.orcamentos
       set status = 'aprovado', decidido_em = now()
     where id = v_orc.id;
    insert into public.ordens_servico (
      empresa_id, orcamento_id, orcamento_versao_id, cliente_id,
      equipamento_id, servico_tipo, descricao, itens_snapshot,
      desconto_snapshot_centavos, valor_centavos, status, garantia_dias)
    values (
      v_orc.empresa_id, v_orc.id, v_ver.id, v_orc.cliente_id,
      v_orc.equipamento_id, v_orc.servico_tipo, v_orc.descricao,
      coalesce((select jsonb_agg(jsonb_build_object(
                    'descricao', i.descricao, 'quantidade', i.quantidade,
                    'valor_unitario_centavos', i.valor_unitario_centavos,
                    'total_centavos', i.total_centavos) order by i.ordem)
                from public.orcamento_itens i where i.versao_id = v_ver.id),
               '[]'::jsonb),
      v_ver.desconto_centavos, v_ver.total_centavos, 'aberta',
      v_orc.garantia_dias)
    on conflict (orcamento_id) do nothing
    returning * into v_os;
    if v_os.id is null then
      select * into v_os from public.ordens_servico
       where orcamento_id = v_orc.id;
    end if;
    return jsonb_build_object('status', 'aprovado', 'os_numero', v_os.numero);
  elsif p_decisao = 'recusado' then
    update public.orcamentos
       set status = 'recusado', decidido_em = now(), token_revogado_em = now()
     where id = v_orc.id;
    return jsonb_build_object('status', 'recusado');
  else
    -- Alteracao: token antigo morre; versao nova ganha token novo ao enviar.
    update public.orcamentos
       set status = 'alteracao_solicitada', decidido_em = now(),
           token_revogado_em = now()
     where id = v_orc.id;
    return jsonb_build_object('status', 'alteracao_solicitada');
  end if;
end;
$$;

revoke all on function public.obter_orcamento_publico(text)
  from public, anon, authenticated;
revoke all on function public.decidir_orcamento_publico(text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.obter_orcamento_publico(text) to service_role;
grant execute on function public.decidir_orcamento_publico(text, text, text, text)
  to service_role;

-- ----------------------------------------------------------------------------
-- RLS: ligado em tudo, negar por padrao, zero policy pra anon.
-- authenticated so enxerga empresa da qual e membro ativo; financeiro e
-- orcamento nao sao pro papel tecnico. Sem policy de update/delete =
-- append-only (decisoes, eventos) ou proibido (pagamento nao se apaga).
-- ----------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'empresas','usuarios_empresa','empresa_contadores','convites_empresa',
    'clientes','equipamentos','orcamentos','orcamento_versoes',
    'orcamento_itens','orcamento_decisoes','ordens_servico','visitas',
    'execucoes','checklist_execucao','pagamentos','anexos','eventos']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon', t);
    execute format(
      'grant select, insert, update, delete on table public.%I to authenticated', t);
  end loop;
end;
$$;

-- Empresas / membros / convites / contadores
create policy empresas_select on public.empresas for select to authenticated
  using (public.eh_membro(id));
create policy empresas_update on public.empresas for update to authenticated
  using (public.tem_papel(id, array['dono','admin']::public.papel_empresa[]))
  with check (public.tem_papel(id, array['dono','admin']::public.papel_empresa[]));
-- insert so via criar_empresa(); delete: nenhuma policy = negado.

create policy usuarios_select on public.usuarios_empresa for select to authenticated
  using (public.eh_membro(empresa_id));
create policy usuarios_insert on public.usuarios_empresa for insert to authenticated
  with check (public.tem_papel(empresa_id,
              array['dono','admin']::public.papel_empresa[]));
create policy usuarios_update on public.usuarios_empresa for update to authenticated
  using (public.tem_papel(empresa_id, array['dono','admin']::public.papel_empresa[]))
  with check (public.tem_papel(empresa_id,
              array['dono','admin']::public.papel_empresa[]));
create policy usuarios_delete on public.usuarios_empresa for delete to authenticated
  using (public.tem_papel(empresa_id, array['dono','admin']::public.papel_empresa[]));

create policy contadores_select on public.empresa_contadores
  for select to authenticated using (public.eh_membro(empresa_id));
-- escrita so pelo trigger (security definer).

create policy convites_tudo on public.convites_empresa for all to authenticated
  using (public.tem_papel(empresa_id, array['dono','admin']::public.papel_empresa[]))
  with check (public.tem_papel(empresa_id,
              array['dono','admin']::public.papel_empresa[]));

-- Clientes / equipamentos: membro trabalha, apagar e so dono/admin.
create policy clientes_select on public.clientes for select to authenticated
  using (public.eh_membro(empresa_id));
create policy clientes_insert on public.clientes for insert to authenticated
  with check (public.eh_membro(empresa_id));
create policy clientes_update on public.clientes for update to authenticated
  using (public.eh_membro(empresa_id))
  with check (public.eh_membro(empresa_id));
create policy clientes_delete on public.clientes for delete to authenticated
  using (public.tem_papel(empresa_id, array['dono','admin']::public.papel_empresa[]));

create policy equipamentos_select on public.equipamentos for select to authenticated
  using (public.eh_membro(empresa_id));
create policy equipamentos_insert on public.equipamentos for insert to authenticated
  with check (public.eh_membro(empresa_id));
create policy equipamentos_update on public.equipamentos for update to authenticated
  using (public.eh_membro(empresa_id))
  with check (public.eh_membro(empresa_id));
create policy equipamentos_delete on public.equipamentos for delete to authenticated
  using (public.tem_papel(empresa_id, array['dono','admin']::public.papel_empresa[]));

-- Orcamentos e versoes: dono/admin/atendente. Tecnico nao ve preco de proposta.
create policy orcamentos_select on public.orcamentos for select to authenticated
  using (public.tem_papel(empresa_id,
         array['dono','admin','atendente']::public.papel_empresa[]));
create policy orcamentos_insert on public.orcamentos for insert to authenticated
  with check (public.tem_papel(empresa_id,
              array['dono','admin','atendente']::public.papel_empresa[]));
create policy orcamentos_update on public.orcamentos for update to authenticated
  using (public.tem_papel(empresa_id,
         array['dono','admin','atendente']::public.papel_empresa[]))
  with check (public.tem_papel(empresa_id,
              array['dono','admin','atendente']::public.papel_empresa[]));
create policy orcamentos_delete on public.orcamentos for delete to authenticated
  using (status = 'rascunho' and public.tem_papel(empresa_id,
         array['dono','admin']::public.papel_empresa[]));

create policy versoes_select on public.orcamento_versoes for select to authenticated
  using (public.tem_papel(empresa_id,
         array['dono','admin','atendente']::public.papel_empresa[]));
create policy versoes_insert on public.orcamento_versoes for insert to authenticated
  with check (public.tem_papel(empresa_id,
              array['dono','admin','atendente']::public.papel_empresa[]));
create policy versoes_update on public.orcamento_versoes for update to authenticated
  using (public.tem_papel(empresa_id,
         array['dono','admin','atendente']::public.papel_empresa[]))
  with check (public.tem_papel(empresa_id,
              array['dono','admin','atendente']::public.papel_empresa[]));
create policy versoes_delete on public.orcamento_versoes for delete to authenticated
  using (public.tem_papel(empresa_id,
         array['dono','admin','atendente']::public.papel_empresa[]));

create policy itens_orc_select on public.orcamento_itens for select to authenticated
  using (public.tem_papel(empresa_id,
         array['dono','admin','atendente']::public.papel_empresa[]));
create policy itens_orc_insert on public.orcamento_itens for insert to authenticated
  with check (public.tem_papel(empresa_id,
              array['dono','admin','atendente']::public.papel_empresa[]));
create policy itens_orc_update on public.orcamento_itens for update to authenticated
  using (public.tem_papel(empresa_id,
         array['dono','admin','atendente']::public.papel_empresa[]))
  with check (public.tem_papel(empresa_id,
              array['dono','admin','atendente']::public.papel_empresa[]));
create policy itens_orc_delete on public.orcamento_itens for delete to authenticated
  using (public.tem_papel(empresa_id,
         array['dono','admin','atendente']::public.papel_empresa[]));

create policy decisoes_select on public.orcamento_decisoes for select to authenticated
  using (public.tem_papel(empresa_id,
         array['dono','admin','atendente']::public.papel_empresa[]));
create policy decisoes_insert on public.orcamento_decisoes for insert to authenticated
  with check (public.tem_papel(empresa_id,
              array['dono','admin','atendente']::public.papel_empresa[]));
-- update/delete: nenhuma policy = append-only.

-- OS / agenda / campo: membro ve e executa; criar/apagar e papel de escritorio.
create policy ordens_select on public.ordens_servico for select to authenticated
  using (public.eh_membro(empresa_id));
create policy ordens_insert on public.ordens_servico for insert to authenticated
  with check (public.tem_papel(empresa_id,
              array['dono','admin','atendente']::public.papel_empresa[]));
create policy ordens_update on public.ordens_servico for update to authenticated
  using (public.eh_membro(empresa_id))
  with check (public.eh_membro(empresa_id));
create policy ordens_delete on public.ordens_servico for delete to authenticated
  using (public.tem_papel(empresa_id, array['dono','admin']::public.papel_empresa[]));

create policy visitas_select on public.visitas for select to authenticated
  using (public.eh_membro(empresa_id));
create policy visitas_insert on public.visitas for insert to authenticated
  with check (public.eh_membro(empresa_id));
create policy visitas_update on public.visitas for update to authenticated
  using (public.eh_membro(empresa_id))
  with check (public.eh_membro(empresa_id));
create policy visitas_delete on public.visitas for delete to authenticated
  using (public.tem_papel(empresa_id,
         array['dono','admin','atendente']::public.papel_empresa[]));

create policy execucoes_select on public.execucoes for select to authenticated
  using (public.eh_membro(empresa_id));
create policy execucoes_insert on public.execucoes for insert to authenticated
  with check (public.eh_membro(empresa_id));
create policy execucoes_update on public.execucoes for update to authenticated
  using (public.eh_membro(empresa_id))
  with check (public.eh_membro(empresa_id));
create policy execucoes_delete on public.execucoes for delete to authenticated
  using (public.tem_papel(empresa_id, array['dono','admin']::public.papel_empresa[]));

create policy checklist_select on public.checklist_execucao for select to authenticated
  using (public.eh_membro(empresa_id));
create policy checklist_insert on public.checklist_execucao for insert to authenticated
  with check (public.eh_membro(empresa_id));
create policy checklist_update on public.checklist_execucao for update to authenticated
  using (public.eh_membro(empresa_id))
  with check (public.eh_membro(empresa_id));
create policy checklist_delete on public.checklist_execucao for delete to authenticated
  using (public.tem_papel(empresa_id, array['dono','admin']::public.papel_empresa[]));

-- Pagamentos: tecnico nao ve financeiro; apagar nao existe (estorna).
create policy pagamentos_select on public.pagamentos for select to authenticated
  using (public.tem_papel(empresa_id,
         array['dono','admin','atendente']::public.papel_empresa[]));
create policy pagamentos_insert on public.pagamentos for insert to authenticated
  with check (public.tem_papel(empresa_id,
              array['dono','admin','atendente']::public.papel_empresa[]));
create policy pagamentos_update on public.pagamentos for update to authenticated
  using (public.tem_papel(empresa_id,
         array['dono','admin','atendente']::public.papel_empresa[]))
  with check (public.tem_papel(empresa_id,
              array['dono','admin','atendente']::public.papel_empresa[]));

create policy anexos_select on public.anexos for select to authenticated
  using (public.eh_membro(empresa_id));
create policy anexos_insert on public.anexos for insert to authenticated
  with check (public.eh_membro(empresa_id));
create policy anexos_update on public.anexos for update to authenticated
  using (public.eh_membro(empresa_id))
  with check (public.eh_membro(empresa_id));
create policy anexos_delete on public.anexos for delete to authenticated
  using (public.tem_papel(empresa_id,
         array['dono','admin','atendente']::public.papel_empresa[]));

create policy eventos_select on public.eventos for select to authenticated
  using (public.eh_membro(empresa_id));
create policy eventos_insert on public.eventos for insert to authenticated
  with check (public.eh_membro(empresa_id)
              and ator_user_id = (select auth.uid()));
-- update/delete: nenhuma policy = append-only.

-- ----------------------------------------------------------------------------
-- Storage privado de fotos/assinatura/PDF.
-- Caminho: <empresa_id>/<os_id>/<tipo>-<uuid>.<ext>
-- A policy le o empresa_id do primeiro trecho do caminho e confere membro.
-- Sem policy pra anon: cliente final so recebe URL assinada curta ou o PDF.
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('os-anexos', 'os-anexos', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

alter table storage.objects enable row level security;

drop policy if exists os_anexos_select on storage.objects;
create policy os_anexos_select on storage.objects for select to authenticated
  using (
    bucket_id = 'os-anexos'
    and case when name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
             then public.eh_membro(split_part(name, '/', 1)::uuid)
             else false end
  );

drop policy if exists os_anexos_insert on storage.objects;
create policy os_anexos_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'os-anexos'
    and case when name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
             then public.eh_membro(split_part(name, '/', 1)::uuid)
             else false end
  );

drop policy if exists os_anexos_update on storage.objects;
create policy os_anexos_update on storage.objects for update to authenticated
  using (
    bucket_id = 'os-anexos'
    and case when name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
             then public.eh_membro(split_part(name, '/', 1)::uuid)
             else false end
  )
  with check (
    bucket_id = 'os-anexos'
    and case when name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
             then public.eh_membro(split_part(name, '/', 1)::uuid)
             else false end
  );

drop policy if exists os_anexos_delete on storage.objects;
create policy os_anexos_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'os-anexos'
    and case when name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
             then public.tem_papel(split_part(name, '/', 1)::uuid,
                    array['dono','admin','atendente']::public.papel_empresa[])
             else false end
  );

-- Conferencia rapida depois de aplicar (rodar separado, nao faz parte da
-- migration): toda tabela publica tem que aparecer com rowsecurity = true.
-- select tablename, rowsecurity from pg_tables where schemaname = 'public';
