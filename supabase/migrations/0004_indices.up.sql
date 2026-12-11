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
