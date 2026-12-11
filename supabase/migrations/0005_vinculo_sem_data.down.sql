-- Desfaz 0005. Vínculos sem data de início ficam com a data de hoje, SEM gerar parcelas
-- (rode antes de reativar qualquer coisa que dependa delas). Nenhum registro é apagado.
drop trigger if exists vinculos_gerar_parcelas_ao_definir on public.vinculos;
drop trigger if exists vinculos_manter_inicio on public.vinculos;
drop function if exists public.manter_inicio_do_vinculo();

update public.vinculos set data_inicio = (now() at time zone 'America/Sao_Paulo')::date where data_inicio is null;
alter table public.vinculos alter column data_inicio set not null;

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
