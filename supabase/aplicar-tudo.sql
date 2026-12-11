-- SÓ para banco novo ou que ainda não rodou NENHUMA migração: aplica 0001 a 0005. Não rode de novo se já rodou (dá erro de 'já existe').

-- ===== 0001_cursos.up.sql =====
-- 0001: catálogo de cursos e aulas-modelo. Não altera nenhuma tabela existente.

create table if not exists public.cursos (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique check (char_length(trim(nome)) between 1 and 120),
  descricao text,
  duracao_aulas int not null check (duracao_aulas between 1 and 500),
  horas_totais numeric(6, 2) not null check (horas_totais > 0),
  valor_total numeric(10, 2) not null check (valor_total >= 0),
  parcelas int not null check (parcelas between 1 and 60),
  valor_parcela numeric(10, 2) generated always as (round(valor_total / parcelas, 2)) stored,
  valor_hora numeric(10, 2) generated always as (round(valor_total / horas_totais, 2)) stored,
  cor text not null default 'creme' check (cor in ('amarela', 'verde-azulada', 'laranja', 'creme')),
  ativo boolean not null default true,
  ordem int not null default 0,
  criado_em timestamptz not null default now()
);

create table if not exists public.curso_aulas (
  id uuid primary key default gen_random_uuid(),
  curso_id uuid not null references public.cursos (id) on delete cascade,
  numero int not null check (numero > 0),
  titulo text not null check (char_length(trim(titulo)) between 1 and 160),
  objetivo text,
  conteudo text,
  exercicio text,
  tarefa text
);

insert into public.cursos (nome, descricao, duracao_aulas, horas_totais, valor_total, parcelas, cor, ordem) values
  ('Informática básica e Office', 'Uso do computador, internet, Word, Excel e PowerPoint.', 8, 12, 300, 2, 'amarela', 1),
  ('Cibersegurança (nível básico)', 'Senhas, golpes, privacidade e hábitos seguros no dia a dia.', 6, 9, 270, 2, 'verde-azulada', 2),
  ('Desenvolvimento web (HTML, CSS e JavaScript)', 'Do zero ao primeiro site interativo.', 12, 18, 600, 3, 'verde-azulada', 3),
  ('Back-end com Python', 'Lógica de programação, Python e criação de APIs.', 12, 18, 720, 3, 'laranja', 4),
  ('Ciência de dados', 'Análise de dados com Python, planilhas e gráficos.', 12, 18, 720, 3, 'creme', 5),
  ('Desenvolvimento multiplataforma', 'Aplicativos para celular e web com uma única base de código.', 12, 18, 810, 3, 'amarela', 6)
on conflict (nome) do nothing;

do $$
declare t text;
begin
  foreach t in array array['cursos', 'curso_aulas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists dona on public.%I', t);
    execute format(
      'create policy dona on public.%I for all to authenticated
         using ((select public.tem_acesso())) with check ((select public.tem_acesso()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- ===== 0002_vinculos.up.sql =====
-- 0002: vínculo aluno-curso. O plano (valor, parcelas, início, nº de aulas) passa a viver no vínculo.
-- Cada aluno existente ganha um vínculo "sem curso" com os dados do plano atual; nada é apagado.

create table if not exists public.vinculos (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references public.alunos (id) on delete cascade,
  curso_id uuid references public.cursos (id) on delete restrict, -- null = plano personalizado
  data_inicio date not null,
  valor_total numeric(10, 2) not null check (valor_total > 0),
  num_parcelas int not null check (num_parcelas between 1 and 60),
  total_aulas int not null check (total_aulas between 1 and 500),
  criado_em timestamptz not null default now(),
  unique (id, aluno_id)
);

-- 1) um vínculo por aluno existente (antes do gatilho novo, para não duplicar parcelas)
insert into public.vinculos (aluno_id, data_inicio, valor_total, num_parcelas, total_aulas)
select a.id, a.data_inicio, a.valor_mensal * a.quantidade_meses, a.quantidade_meses, a.total_aulas
from public.alunos a
where not exists (select 1 from public.vinculos v where v.aluno_id = a.id);

-- 2) parcelas e aulas apontam para o vínculo (mesmo aluno, garantido pela chave composta)
alter table public.parcelas add column if not exists vinculo_id uuid;
alter table public.aulas add column if not exists vinculo_id uuid;
update public.parcelas p set vinculo_id = v.id from public.vinculos v where v.aluno_id = p.aluno_id and p.vinculo_id is null;
update public.aulas a set vinculo_id = v.id from public.vinculos v where v.aluno_id = a.aluno_id and a.vinculo_id is null;
alter table public.parcelas alter column vinculo_id set not null;
alter table public.aulas alter column vinculo_id set not null;
-- a numeração das parcelas reinicia a cada curso
alter table public.parcelas drop constraint if exists parcelas_aluno_id_numero_key;
alter table public.parcelas add constraint parcelas_vinculo_id_numero_key unique (vinculo_id, numero);
alter table public.parcelas add constraint parcelas_vinculo_fk
  foreign key (vinculo_id, aluno_id) references public.vinculos (id, aluno_id) on delete cascade;
alter table public.aulas add constraint aulas_vinculo_fk
  foreign key (vinculo_id, aluno_id) references public.vinculos (id, aluno_id) on delete cascade;

-- 3) o plano antigo em "alunos" deixa de ser obrigatório (as colunas e os dados continuam lá)
alter table public.alunos alter column valor_mensal drop not null;
alter table public.alunos alter column quantidade_meses drop not null;
alter table public.alunos alter column data_inicio drop not null;
alter table public.alunos alter column total_aulas drop not null;

-- 4) parcelas passam a ser geradas pelo vínculo; a última absorve a diferença de centavos
drop trigger if exists alunos_gerar_parcelas on public.alunos;

create or replace function public.gerar_parcelas_do_vinculo() returns trigger
language plpgsql set search_path = '' as $$
declare cada numeric(10, 2) := round(new.valor_total / new.num_parcelas, 2);
begin
  insert into public.parcelas (aluno_id, vinculo_id, numero, valor, vencimento)
  select new.aluno_id, new.id, n,
         case when n < new.num_parcelas then cada else new.valor_total - cada * (new.num_parcelas - 1) end,
         (new.data_inicio + make_interval(months => n - 1))::date
  from generate_series(1, new.num_parcelas) as n;
  return new;
end $$;

drop trigger if exists vinculos_gerar_parcelas on public.vinculos;
create trigger vinculos_gerar_parcelas after insert on public.vinculos
for each row execute function public.gerar_parcelas_do_vinculo();

create or replace function public.impedir_exclusao_vinculo() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.parcelas where vinculo_id = old.id and status = 'paga')
     or exists (select 1 from public.aulas where vinculo_id = old.id and status = 'dada') then
    raise exception 'Este curso tem parcelas pagas ou aulas dadas e não pode ser removido do aluno.';
  end if;
  return old;
end $$;

drop trigger if exists vinculos_impedir_exclusao on public.vinculos;
create trigger vinculos_impedir_exclusao before delete on public.vinculos
for each row execute function public.impedir_exclusao_vinculo();

-- 5) plano de aulas individual (cópia do modelo do curso, editável sem afetar o modelo)
create table if not exists public.plano_aulas (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references public.alunos (id) on delete cascade,
  vinculo_id uuid not null,
  numero int not null check (numero > 0),
  titulo text not null check (char_length(trim(titulo)) between 1 and 160),
  objetivo text,
  conteudo text,
  exercicio text,
  tarefa text,
  foreign key (vinculo_id, aluno_id) references public.vinculos (id, aluno_id) on delete cascade
);

do $$
declare t text;
begin
  foreach t in array array['vinculos', 'plano_aulas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists dona on public.%I', t);
    execute format(
      'create policy dona on public.%I for all to authenticated
         using ((select public.tem_acesso())) with check ((select public.tem_acesso()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- ===== 0003_materiais_tipos.up.sql =====
-- 0003: materiais passam a ter tipo: arquivo (como antes), link ou nota de texto.
alter table public.materiais
  add column if not exists tipo text not null default 'arquivo' check (tipo in ('arquivo', 'link', 'nota')),
  add column if not exists url text,
  add column if not exists texto text;

alter table public.materiais alter column nome_arquivo drop not null;
alter table public.materiais alter column caminho drop not null;
alter table public.materiais alter column tamanho drop not null;

alter table public.materiais drop constraint if exists materiais_tipo_ok;
alter table public.materiais add constraint materiais_tipo_ok check (
  (tipo = 'arquivo' and caminho is not null and nome_arquivo is not null and tamanho is not null
     and url is null and texto is null)
  or (tipo = 'link' and url ~ '^https?://[^[:space:]]+$' and char_length(url) <= 2000
     and caminho is null and nome_arquivo is null and tamanho is null and texto is null)
  or (tipo = 'nota' and char_length(trim(texto)) > 0 and char_length(texto) <= 20000
     and caminho is null and nome_arquivo is null and tamanho is null and url is null)
);

-- ===== 0004_indices.up.sql =====
-- 0004: índices para as consultas das telas (ficha do aluno, agenda, parcelas, curso).
create index if not exists aulas_aluno_data_horario_idx on public.aulas (aluno_id, data, horario);
drop index if exists public.aulas_aluno_idx; -- (aluno_id, data) é prefixo do índice acima
create index if not exists aulas_vinculo_status_idx on public.aulas (vinculo_id, status);
create index if not exists parcelas_aluno_vencimento_idx on public.parcelas (aluno_id, vencimento);
create index if not exists parcelas_vinculo_numero_idx on public.parcelas (vinculo_id, numero);
create index if not exists vinculos_aluno_idx on public.vinculos (aluno_id);
create index if not exists vinculos_curso_idx on public.vinculos (curso_id);
create index if not exists plano_aulas_vinculo_idx on public.plano_aulas (vinculo_id, numero);
create index if not exists curso_aulas_curso_idx on public.curso_aulas (curso_id, numero);

-- ===== 0005_vinculo_sem_data.up.sql =====
-- 0005: o curso do aluno pode ser cadastrado sem data de início.
-- Sem data não há parcelas; quando a data for definida, o banco gera as parcelas.

alter table public.vinculos alter column data_inicio drop not null;

create or replace function public.gerar_parcelas_do_vinculo() returns trigger
language plpgsql set search_path = '' as $$
declare cada numeric(10, 2) := round(new.valor_total / new.num_parcelas, 2);
begin
  if new.data_inicio is null then return new; end if;
  if exists (select 1 from public.parcelas where vinculo_id = new.id) then return new; end if;
  insert into public.parcelas (aluno_id, vinculo_id, numero, valor, vencimento)
  select new.aluno_id, new.id, n,
         case when n < new.num_parcelas then cada else new.valor_total - cada * (new.num_parcelas - 1) end,
         (new.data_inicio + make_interval(months => n - 1))::date
  from generate_series(1, new.num_parcelas) as n;
  return new;
end $$;

drop trigger if exists vinculos_gerar_parcelas_ao_definir on public.vinculos;
create trigger vinculos_gerar_parcelas_ao_definir after update of data_inicio on public.vinculos
for each row when (old.data_inicio is null and new.data_inicio is not null)
execute function public.gerar_parcelas_do_vinculo();

-- depois de definida, a data não volta a ficar vazia (as parcelas já existem)
create or replace function public.manter_inicio_do_vinculo() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'A data de início já foi definida e não pode ser apagada.';
end $$;

drop trigger if exists vinculos_manter_inicio on public.vinculos;
create trigger vinculos_manter_inicio before update of data_inicio on public.vinculos
for each row when (old.data_inicio is not null and new.data_inicio is null)
execute function public.manter_inicio_do_vinculo();

notify pgrst, 'reload schema';
