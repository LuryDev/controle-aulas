-- OPCIONAL: dados fictícios para testar. Não rode no projeto com dados reais.
-- Rode depois do schema.sql, no SQL Editor. Os nomes começam com [TESTE].

do $$
declare
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  a uuid;
  b uuid;
begin
  insert into public.alunos (nome, telefone, email, valor_mensal, quantidade_meses, data_inicio, total_aulas)
  values ('[TESTE] Ana', '(11) 90000-0001', 'ana@example.com', 320, 6, hoje - 65, 24)
  returning id into a;

  insert into public.alunos (nome, telefone, valor_mensal, quantidade_meses, data_inicio, total_aulas)
  values ('[TESTE] Bruno', '(11) 90000-0002', 280, 3, hoje - 10, 12)
  returning id into b;

  -- Ana: primeira parcela paga, as outras vencidas aparecem como atrasadas
  update public.parcelas set status = 'paga', data_pagamento = hoje where aluno_id = a and numero = 1;

  insert into public.aulas (aluno_id, data, horario, status) values
    (a, hoje - 7, '14:00', 'dada'),
    (a, hoje + 1, '14:00', 'agendada'),
    (b, hoje + 3, '09:30', 'agendada');

  insert into public.horas_extras (aluno_id, data, horas, descricao, cobrada)
  values (a, hoje, 1.5, 'Revisão para prova', false);

  insert into public.pastas (aluno_id, nome) values (a, 'Apostilas'), (a, 'Exercícios');
end $$;

-- Para apagar os dados de teste:
-- update public.parcelas set status = 'pendente', data_pagamento = null
--   where aluno_id in (select id from public.alunos where nome like '[TESTE]%');
-- update public.aulas set status = 'cancelada'
--   where aluno_id in (select id from public.alunos where nome like '[TESTE]%');
-- delete from public.alunos where nome like '[TESTE]%';
