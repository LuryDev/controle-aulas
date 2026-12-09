-- Controle de Aulas: tabelas, regras, RLS e Storage.
-- Execute inteiro no SQL Editor do Supabase. Pode ser executado mais de uma vez.
-- Depois de criar o seu usuário em Authentication, libere o acesso:
--   insert into public.acesso (user_id) select id from auth.users where email = 'SEU_EMAIL';

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------- Acesso
-- Só quem está nesta tabela enxerga os dados, mesmo que alguém consiga criar uma conta.
create table if not exists public.acesso (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.acesso enable row level security; -- sem políticas: só o SQL Editor escreve aqui

create or replace function public.tem_acesso() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.acesso where user_id = (select auth.uid())) $$;

-- ---------------------------------------------------------------- Tabelas
create table if not exists public.alunos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(trim(nome)) between 1 and 120),
  telefone text,
  email text,
  observacoes text,
  status text not null default 'ativo' check (status in ('ativo', 'encerrado')),
  -- plano
  valor_mensal numeric(10, 2) not null check (valor_mensal > 0),
  quantidade_meses int not null check (quantidade_meses between 1 and 60),
  data_inicio date not null,
  duracao_min int not null default 90 check (duracao_min between 15 and 480),
  total_aulas int not null check (total_aulas between 1 and 500),
  criado_em timestamptz not null default now()
);

create table if not exists public.parcelas (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references public.alunos (id) on delete cascade,
  numero int not null check (numero > 0),
  valor numeric(10, 2) not null check (valor > 0),
  vencimento date not null,
  -- "atrasada" não é gravado: é pendente com vencimento no passado.
  status text not null default 'pendente' check (status in ('pendente', 'paga')),
  data_pagamento date,
  unique (aluno_id, numero),
  check ((status = 'paga') = (data_pagamento is not null))
);

create table if not exists public.aulas (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references public.alunos (id) on delete cascade,
  data date not null,
  horario time not null,
  duracao_min int not null default 90 check (duracao_min between 15 and 480),
  status text not null default 'agendada' check (status in ('agendada', 'dada', 'cancelada', 'reposicao')),
  unique (id, aluno_id)
);

create table if not exists public.horas_extras (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references public.alunos (id) on delete cascade,
  data date not null,
  horas numeric(5, 2) not null check (horas > 0 and horas <= 24),
  descricao text not null,
  cobrada boolean not null default false
);

create table if not exists public.pastas (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references public.alunos (id) on delete cascade,
  nome text not null check (char_length(trim(nome)) between 1 and 80),
  unique (aluno_id, nome),
  unique (id, aluno_id)
);

create table if not exists public.materiais (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references public.alunos (id) on delete cascade,
  pasta_id uuid,
  aula_id uuid,
  titulo text not null check (char_length(trim(titulo)) between 1 and 160),
  descricao text,
  nome_arquivo text not null,
  caminho text not null unique,
  tamanho bigint not null check (tamanho between 0 and 10485760),
  enviado_em timestamptz not null default now(),
  -- chaves compostas: pasta e aula precisam ser do MESMO aluno
  foreign key (pasta_id, aluno_id) references public.pastas (id, aluno_id) on delete set null (pasta_id),
  foreign key (aula_id, aluno_id) references public.aulas (id, aluno_id) on delete set null (aula_id),
  check (starts_with(caminho, 'alunos/' || aluno_id::text || '/'))
);

-- ---------------------------------------------------------------- Índices
create index if not exists alunos_nome_idx on public.alunos using gin (nome extensions.gin_trgm_ops);
create index if not exists alunos_status_idx on public.alunos (status);
create index if not exists parcelas_pendentes_idx on public.parcelas (status, vencimento);
create index if not exists parcelas_pagamento_idx on public.parcelas (data_pagamento);
create index if not exists aulas_data_idx on public.aulas (data, horario);
create index if not exists aulas_aluno_idx on public.aulas (aluno_id, data);
create index if not exists horas_aluno_idx on public.horas_extras (aluno_id, data);
create index if not exists horas_data_idx on public.horas_extras (data);
create index if not exists materiais_aluno_idx on public.materiais (aluno_id, pasta_id);
create index if not exists materiais_aula_idx on public.materiais (aula_id);
create index if not exists materiais_titulo_idx on public.materiais using gin (titulo extensions.gin_trgm_ops);

-- ---------------------------------------------------------------- Regras
-- Uma parcela por mês a partir da data de início (31/01 vira 28/02, depois 31/03).
create or replace function public.gerar_parcelas() returns trigger
language plpgsql set search_path = '' as $$
begin
  insert into public.parcelas (aluno_id, numero, valor, vencimento)
  select new.id, n, new.valor_mensal, (new.data_inicio + make_interval(months => n - 1))::date
  from generate_series(1, new.quantidade_meses) as n;
  return new;
end $$;

drop trigger if exists alunos_gerar_parcelas on public.alunos;
create trigger alunos_gerar_parcelas after insert on public.alunos
for each row execute function public.gerar_parcelas();

create or replace function public.impedir_exclusao_aluno() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.parcelas where aluno_id = old.id and status = 'paga')
     or exists (select 1 from public.aulas where aluno_id = old.id and status = 'dada') then
    raise exception 'Este aluno tem parcelas pagas ou aulas dadas e não pode ser apagado. Encerre o cadastro.';
  end if;
  return old;
end $$;

drop trigger if exists alunos_impedir_exclusao on public.alunos;
create trigger alunos_impedir_exclusao before delete on public.alunos
for each row execute function public.impedir_exclusao_aluno();

-- ---------------------------------------------------------------- RLS e permissões
do $$
declare t text;
begin
  foreach t in array array['alunos', 'parcelas', 'aulas', 'horas_extras', 'pastas', 'materiais'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists dona on public.%I', t);
    execute format(
      'create policy dona on public.%I for all to authenticated
         using ((select public.tem_acesso())) with check ((select public.tem_acesso()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

revoke all on public.acesso from anon, authenticated;
grant execute on function public.tem_acesso() to authenticated;

-- ---------------------------------------------------------------- Storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('materiais', 'materiais', false, 10485760, array[
  'application/pdf',
  'image/png', 'image/jpeg', 'image/gif', 'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/zip'
])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists materiais_dona on storage.objects;
create policy materiais_dona on storage.objects for all to authenticated
using (bucket_id = 'materiais' and (storage.foldername(name))[1] = 'alunos' and (select public.tem_acesso()))
with check (bucket_id = 'materiais' and (storage.foldername(name))[1] = 'alunos' and (select public.tem_acesso()));
