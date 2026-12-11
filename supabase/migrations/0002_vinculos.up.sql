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
