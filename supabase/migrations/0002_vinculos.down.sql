-- Desfaz 0002. Volta o plano para a tabela "alunos" (usa o primeiro vínculo de cada aluno).
-- Perde: vínculos além do primeiro, o curso escolhido e o plano de aulas individual.
-- Parcelas e aulas continuam, agora ligadas só ao aluno.
-- Se o "set not null" falhar, existe aluno sem vínculo: crie um vínculo para ele ou apague o cadastro.

update public.alunos a
set valor_mensal = round(v.valor_total / v.num_parcelas, 2),
    quantidade_meses = v.num_parcelas,
    data_inicio = v.data_inicio,
    total_aulas = v.total_aulas
from (select distinct on (aluno_id) * from public.vinculos order by aluno_id, data_inicio, criado_em) v
where v.aluno_id = a.id and a.valor_mensal is null;

alter table public.alunos alter column valor_mensal set not null;
alter table public.alunos alter column quantidade_meses set not null;
alter table public.alunos alter column data_inicio set not null;
alter table public.alunos alter column total_aulas set not null;

-- numeração única por aluno de novo (alunos com mais de um curso são renumerados por vencimento)
alter table public.parcelas drop constraint if exists parcelas_vinculo_id_numero_key;
update public.parcelas p set numero = r.n
from (select id, row_number() over (partition by aluno_id order by vencimento, numero) as n from public.parcelas) r
where r.id = p.id and p.numero <> r.n;
alter table public.parcelas add constraint parcelas_aluno_id_numero_key unique (aluno_id, numero);

drop trigger if exists vinculos_gerar_parcelas on public.vinculos;
drop trigger if exists vinculos_impedir_exclusao on public.vinculos;
drop table if exists public.plano_aulas;
alter table public.parcelas drop column if exists vinculo_id;
alter table public.aulas drop column if exists vinculo_id;
drop table if exists public.vinculos;
drop function if exists public.gerar_parcelas_do_vinculo();
drop function if exists public.impedir_exclusao_vinculo();

create trigger alunos_gerar_parcelas after insert on public.alunos
for each row execute function public.gerar_parcelas();
