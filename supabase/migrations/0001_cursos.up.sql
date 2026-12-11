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
