-- Desfaz 0006: remove a ligação cópia -> modelo e volta os três nomes.
-- As aulas-modelo semeadas FICAM (não dá para separar o que você editou do que veio pronto);
-- apague-as na tela do curso se não quiser.
drop index if exists public.plano_aulas_modelo_idx;
alter table public.plano_aulas drop column if exists modelo_id;

update public.cursos c set nome = left(c.nome, length(c.nome) - length(' (básico)'))
where c.nome in ('Back-end com Python (básico)', 'Ciência de dados (básico)', 'Desenvolvimento multiplataforma (básico)')
  and not exists (select 1 from public.cursos x where x.nome = left(c.nome, length(c.nome) - length(' (básico)')));
