-- Desfaz 0001. Apaga o catálogo de cursos e as aulas-modelo (rode antes o down da 0002).
drop table if exists public.curso_aulas;
drop table if exists public.cursos;
