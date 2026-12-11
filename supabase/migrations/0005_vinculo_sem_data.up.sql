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
