-- OPCIONAL: dados fictícios para testar. Não rode no projeto com dados reais.
-- Rode depois do schema.sql e das migrações (supabase/migrations). Os nomes começam com [TESTE].

do $$
declare
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  a uuid; b uuid; va uuid; vb uuid;
  office uuid := (select id from public.cursos where nome like 'Informática básica%');
  web uuid := (select id from public.cursos where nome like 'Desenvolvimento web%');
begin
  insert into public.alunos (nome, telefone, email) values ('[TESTE] Ana', '(11) 90000-0001', 'ana@example.com')
  returning id into a;
  insert into public.alunos (nome, telefone) values ('[TESTE] Bruno', '(11) 90000-0002') returning id into b;

  -- as parcelas são geradas pelo banco ao criar o vínculo
  insert into public.vinculos (aluno_id, curso_id, data_inicio, valor_total, num_parcelas, total_aulas)
  values (a, office, hoje - 65, 300, 2, 8) returning id into va;
  insert into public.vinculos (aluno_id, curso_id, data_inicio, valor_total, num_parcelas, total_aulas)
  values (b, web, hoje - 10, 600, 3, 12) returning id into vb;

  update public.parcelas set status = 'paga', data_pagamento = hoje where vinculo_id = va and numero = 1;

  insert into public.aulas (aluno_id, vinculo_id, data, horario, status) values
    (a, va, hoje - 7, '14:00', 'dada'),
    (a, va, hoje + 1, '14:00', 'agendada'),
    (b, vb, hoje + 3, '09:30', 'agendada');

  insert into public.horas_extras (aluno_id, data, horas, descricao, cobrada)
  values (a, hoje, 1.5, 'Revisão para prova', false);

  insert into public.pastas (aluno_id, nome) values (a, 'Apostilas'), (a, 'Exercícios');
  insert into public.plano_aulas (aluno_id, vinculo_id, numero, titulo, objetivo)
  values (a, va, 1, 'Conhecendo o computador', 'Ligar, navegar e organizar arquivos');
end $$;

-- Para apagar os dados de teste:
-- update public.parcelas set status = 'pendente', data_pagamento = null
--   where aluno_id in (select id from public.alunos where nome like '[TESTE]%');
-- update public.aulas set status = 'cancelada'
--   where aluno_id in (select id from public.alunos where nome like '[TESTE]%');
-- delete from public.alunos where nome like '[TESTE]%';
