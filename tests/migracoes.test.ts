// Cenário real: banco já em uso com o schema antigo e dados -> aplica as migrações -> desfaz -> aplica de novo.
import type { PGlite } from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { criarBanco, como as comoUsuario, DONA, INTRUSO, migracoes, sql } from './banco.ts'

let db: PGlite
const linhas = async <T = Record<string, unknown>>(q: string, p?: unknown[]) => (await db.query<T>(q, p)).rows
const como = (usuario: string, papel?: string) => comoUsuario(db, usuario, papel)
const aplicar = async (sentido: 'up' | 'down') => {
  await db.exec('reset role')
  for (const arquivo of sentido === 'up' ? migracoes('up') : migracoes('down').reverse()) await db.exec(sql(arquivo))
}
const estrutura = async () =>
  (await linhas<{ c: string }>(`select table_name || '.' || column_name || ':' || data_type || ':' || is_nullable as c
    from information_schema.columns where table_schema = 'public' order by 1`)).map((r) => r.c)

let antes: string[]
let ana: string
let bia: string

before(async () => {
  db = await criarBanco()
  await db.exec(sql('supabase/schema.sql'))
  await db.exec(`insert into acesso values ('${DONA}')`)
  // dados que já existem em produção: plano de 3 x R$ 320, uma parcela paga, uma aula dada, um arquivo
  ;[{ id: ana }, { id: bia }] = await Promise.all(
    ['Ana', 'Bia'].map(async (n) => (await db.query<{ id: string }>(
      `insert into alunos (nome, valor_mensal, quantidade_meses, data_inicio, total_aulas)
       values ($1, 320, 3, '2026-10-05', 12) returning id`, [n])).rows[0]),
  )
  await db.query(`update parcelas set status = 'paga', data_pagamento = '2026-10-05' where aluno_id = $1 and numero = 1`, [ana])
  await db.query(`insert into aulas (aluno_id, data, horario, status) values ($1, '2026-10-06', '14:00', 'dada'), ($1, '2026-10-13', '14:00', 'agendada')`, [ana])
  await db.query(`insert into horas_extras (aluno_id, data, horas, descricao) values ($1, '2026-10-06', 1.5, 'x')`, [ana])
  await db.query(`insert into materiais (aluno_id, titulo, nome_arquivo, caminho, tamanho) values ($1::uuid, 'Apostila', 'a.pdf', 'alunos/' || $1::text || '/1.pdf', 10)`, [ana])
  antes = await estrutura()
  await aplicar('up')
})

after(() => db.close())

test('os dados antigos continuam lá, agora ligados a um vínculo "sem curso"', async () => {
  assert.deepEqual(
    await linhas(`select (select count(*) from parcelas)::int p, (select count(*) from aulas)::int a,
      (select count(*) from vinculos)::int v, (select count(*) from vinculos where curso_id is null)::int sem_curso,
      (select count(*) from parcelas where status = 'paga')::int pagas, (select count(*) from aulas where status = 'dada')::int dadas`),
    [{ p: 6, a: 2, v: 2, sem_curso: 2, pagas: 1, dadas: 1 }],
  )
  const [v] = await linhas(`select valor_total::float, num_parcelas, total_aulas, data_inicio::text from vinculos where aluno_id = $1`, [ana])
  assert.deepEqual(v, { valor_total: 960, num_parcelas: 3, total_aulas: 12, data_inicio: '2026-10-05' })
  assert.equal((await linhas(`select 1 from parcelas where vinculo_id is null union all select 1 from aulas where vinculo_id is null`)).length, 0)
})

test('catálogo: seis cursos com parcela e valor por hora calculados', async () => {
  const cursos = await linhas<{ nome: string; valor_parcela: number; valor_hora: number }>(
    `select nome, valor_parcela::float, valor_hora::float from cursos order by ordem`)
  assert.equal(cursos.length, 6)
  assert.deepEqual(cursos.map((c) => [c.valor_parcela, c.valor_hora]), [[150, 25], [135, 30], [200, 33.33], [240, 40], [240, 40], [270, 45]])
  assert.equal((await linhas('select 1 from cursos')).length, 6)
})

test('novo vínculo gera as parcelas e a última absorve os centavos', async () => {
  const [curso] = await linhas<{ id: string }>(`select id from cursos where ordem = 1`)
  const [{ id }] = await linhas<{ id: string }>(
    `insert into vinculos (aluno_id, curso_id, data_inicio, valor_total, num_parcelas, total_aulas)
     values ($1, $2, '2026-01-31', 1000, 3, 8) returning id`, [bia, curso.id])
  assert.deepEqual(
    await linhas(`select numero, valor::float, vencimento::text from parcelas where vinculo_id = $1 order by numero`, [id]),
    [{ numero: 1, valor: 333.33, vencimento: '2026-01-31' }, { numero: 2, valor: 333.33, vencimento: '2026-02-28' }, { numero: 3, valor: 333.34, vencimento: '2026-03-31' }],
  )
  await db.query('delete from vinculos where id = $1', [id]) // sem histórico: pode remover (parcelas vão junto)
  assert.equal((await linhas('select 1 from parcelas where vinculo_id = $1', [id])).length, 0)
})

test('proteções: vínculo com pagamento, curso em uso e vínculo de outro aluno', async () => {
  const [{ id: vAna }] = await linhas<{ id: string }>(`select id from vinculos where aluno_id = $1`, [ana])
  await assert.rejects(db.query('delete from vinculos where id = $1', [vAna]), /não pode ser removido/)
  await assert.rejects(db.query('delete from alunos where id = $1', [ana]), /não pode ser apagado/)

  const [curso] = await linhas<{ id: string }>(`select id from cursos where ordem = 2`)
  await db.query(`insert into vinculos (aluno_id, curso_id, data_inicio, valor_total, num_parcelas, total_aulas) values ($1, $2, '2026-11-01', 270, 2, 6)`, [bia, curso.id])
  await assert.rejects(db.query('delete from cursos where id = $1', [curso.id]), /foreign key/)

  // aula da Bia apontando para o vínculo da Ana: recusado pela chave composta
  await assert.rejects(
    db.query(`insert into aulas (aluno_id, vinculo_id, data, horario) values ($1, $2, '2026-11-02', '10:00')`, [bia, vAna]),
    /foreign key/,
  )
  const [{ status }] = await linhas<{ status: string }>(
    `insert into aulas (aluno_id, vinculo_id, data, horario) select $1, id, '2026-11-02', '10:00' from vinculos where aluno_id = $1 limit 1 returning status`, [bia])
  assert.equal(status, 'agendada') // aula nova nasce agendada
})

test('plano base: 62 aulas-modelo, nomes "(básico)" e cópias antigas ligadas ao modelo', async () => {
  const cursos = await linhas<{ nome: string; n: number }>(
    `select c.nome, count(m.id)::int n from cursos c left join curso_aulas m on m.curso_id = c.id group by c.id order by c.ordem`)
  assert.deepEqual(cursos.map((c) => c.n), [8, 6, 12, 12, 12, 12])
  assert.deepEqual(cursos.slice(3).map((c) => c.nome), ['Back-end com Python (básico)', 'Ciência de dados (básico)', 'Desenvolvimento multiplataforma (básico)'])

  // cópia feita antes da 0006 (sem modelo_id): rodar de novo liga ao modelo, sem duplicar nada
  const [{ id: curso }] = await linhas<{ id: string }>(`select id from cursos where ordem = 1`)
  const [{ id: vinculo }] = await linhas<{ id: string }>(
    `insert into vinculos (aluno_id, curso_id, data_inicio, valor_total, num_parcelas, total_aulas) values ($1, $2, '2027-05-01', 300, 2, 8) returning id`, [bia, curso])
  await db.query(`insert into plano_aulas (aluno_id, vinculo_id, numero, titulo) select $1, $2, numero, titulo from curso_aulas where curso_id = $3 and numero = 1`, [bia, vinculo, curso])
  await db.exec(sql(migracoes('up')[5]))
  assert.equal((await linhas(`select 1 from plano_aulas where vinculo_id = $1 and modelo_id is not null`, [vinculo])).length, 1)
  assert.equal((await linhas('select 1 from curso_aulas')).length, 62)
  await db.query('delete from vinculos where id = $1', [vinculo])
})

test('curso sem data de início: sem parcelas até a data ser definida', async () => {
  const [{ id }] = await linhas<{ id: string }>(
    `insert into vinculos (aluno_id, data_inicio, valor_total, num_parcelas, total_aulas) values ($1, null, 600, 3, 12) returning id`, [bia])
  assert.equal((await linhas('select 1 from parcelas where vinculo_id = $1', [id])).length, 0)
  await db.query(`update vinculos set data_inicio = '2027-02-10' where id = $1`, [id])
  assert.deepEqual(
    await linhas(`select numero, vencimento::text from parcelas where vinculo_id = $1 order by numero`, [id]),
    [{ numero: 1, vencimento: '2027-02-10' }, { numero: 2, vencimento: '2027-03-10' }, { numero: 3, vencimento: '2027-04-10' }],
  )
  await db.query(`update vinculos set total_aulas = 13 where id = $1`, [id]) // outra edição não duplica
  assert.equal((await linhas('select 1 from parcelas where vinculo_id = $1', [id])).length, 3)
  await assert.rejects(db.query('update vinculos set data_inicio = null where id = $1', [id]), /não pode ser apagada/)
  await db.query('delete from vinculos where id = $1', [id])
})

test('materiais: arquivo, link e nota válidos; o resto é recusado', async () => {
  const ins = (campos: string, valores: unknown[]) =>
    db.query(`insert into materiais (aluno_id, titulo, ${campos}) values ($1, 't', ${valores.slice(1).map((_, i) => `$${i + 2}`).join(', ')})`, valores)
  await ins('tipo, url', [ana, 'link', 'https://exemplo.com/a?b=1'])
  await ins('tipo, texto', [ana, 'nota', 'Lembrar de revisar atalhos'])
  for (const [campos, v] of [
    ['tipo, url', [ana, 'link', 'javascript:alert(1)']],
    ['tipo, url', [ana, 'link', 'ftp://exemplo.com']],
    ['tipo, url', [ana, 'link', 'https://a.com/com espaço']],
    ['tipo, texto', [ana, 'nota', '   ']],
    ['tipo', [ana, 'arquivo']], // arquivo sem caminho
    ['tipo, url, texto', [ana, 'link', 'https://a.com', 'misturado']],
  ] as const) await assert.rejects(ins(campos, [...v]), /check constraint/, campos + JSON.stringify(v))
  assert.equal((await linhas(`select 1 from materiais where tipo = 'arquivo'`)).length, 1) // o antigo segue intacto
})

test('só o usuário liberado enxerga cursos, vínculos e plano', async () => {
  await como(INTRUSO)
  for (const t of ['cursos', 'curso_aulas', 'vinculos', 'plano_aulas']) assert.equal((await linhas(`select * from ${t}`)).length, 0, t)
  await como('', 'anon')
  await assert.rejects(db.query('select * from cursos'), /permission denied/)
  await como(DONA)
  assert.equal((await linhas('select * from cursos')).length, 6)
})

test('seed opcional roda e a limpeza comentada funciona', async () => {
  await db.exec('reset role')
  const seed = sql('supabase/seed.sql')
  await db.exec(seed)
  assert.equal((await linhas(`select 1 from parcelas p join alunos a on a.id = p.aluno_id where a.nome like '[TESTE]%'`)).length, 5)
  await db.exec(seed.slice(seed.indexOf('-- Para apagar')).split('\n').slice(1).map((l) => l.replace(/^-- ?/, '')).join('\n'))
  assert.equal((await linhas(`select 1 from alunos where nome like '[TESTE]%'`)).length, 0)
})

test('desfazer: volta ao esquema antigo sem perder o que existia; refazer funciona', async () => {
  await db.exec('reset role')
  await db.query(`delete from materiais where tipo <> 'arquivo'`) // o down também apagaria
  await aplicar('down')
  assert.deepEqual(await estrutura(), antes)
  assert.deepEqual(
    await linhas(`select nome, valor_mensal::float, quantidade_meses, total_aulas from alunos where id = $1`, [ana]),
    [{ nome: 'Ana', valor_mensal: 320, quantidade_meses: 3, total_aulas: 12 }],
  )
  assert.equal((await linhas(`select 1 from parcelas where aluno_id = $1 and status = 'paga'`, [ana])).length, 1)
  // a Bia tinha dois cursos (3 + 2 parcelas): voltam numeradas de 1 a 5, sem perder nenhuma
  assert.deepEqual((await linhas<{ numero: number }>(`select numero from parcelas where aluno_id = $1 order by numero`, [bia])).map((r) => r.numero), [1, 2, 3, 4, 5])
  assert.equal((await linhas(`select 1 from materiais`)).length, 1)
  await aplicar('up')
  assert.equal((await linhas('select 1 from vinculos')).length >= 2, true)
})
