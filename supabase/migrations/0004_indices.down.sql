drop index if exists public.curso_aulas_curso_idx;
drop index if exists public.plano_aulas_vinculo_idx;
drop index if exists public.vinculos_curso_idx;
drop index if exists public.vinculos_aluno_idx;
drop index if exists public.parcelas_vinculo_numero_idx;
drop index if exists public.parcelas_aluno_vencimento_idx;
drop index if exists public.aulas_vinculo_status_idx;
create index if not exists aulas_aluno_idx on public.aulas (aluno_id, data);
drop index if exists public.aulas_aluno_data_horario_idx;
