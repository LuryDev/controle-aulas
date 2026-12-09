// Roda supabase/schema.sql e seed.sql num Postgres em memória, com o mínimo de auth/storage do Supabase.
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, test } from 'node:test'

const DONA = '00000000-0000-0000-0000-000000000001'
const INTRUSO = '00000000-0000-0000-0000-000000000002'
const sql = (arquivo: string) => readFileSync(new URL(`../supabase/${arquivo}`, import.meta.url), 'utf8')

let db: PGlite
const linhas = async <T = Record<string, unknown>>(q: string, p?: unknown[]) => (await db.query<T>(q, p)).rows

async function como(usuario: string, papel = 'authenticated') {
  await db.exec(`reset role; set request.jwt.sub = '${usuario}'; set role ${papel};`)
}

async function novoAluno(nome: string, inicio = '2026-01-31', meses = 3) {
  const [{ id }] = await linhas<{ id: string }>(
    `insert into alunos (nome, valor_mensal, quantidade_meses, data_inicio, total_aulas)
     values ($1, 300, $2, $3, 12) returning id`,
    [nome, meses, inicio],
  )
  return id
}

before(async () => {
  db = new PGlite({ extensions: { pg_trgm } })
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create schema storage;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (bucket_id text, name text);
    alter table storage.objects enable row level security;
    create function storage.foldername(name text) returns text[] language sql immutable as
      $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
    grant usage on schema public, auth, storage to anon, authenticated;
    grant all on storage.objects to anon, authenticated;
    insert into auth.users values ('${DONA}', 'dona@example.com'), ('${INTRUSO}', 'x@example.com');
  `)
  await db.exec(sql('schema.sql'))
  await db.exec(sql('schema.sql')) // precisa poder rodar de novo
  await db.exec(`insert into acesso values ('${DONA}')`)
  await como(DONA)
})

after(() => db.close())

test('gera uma parcela por mês, respeitando o fim de mês', async () => {
  const id = await novoAluno('Parcelas')
  const parcelas = await linhas(
    'select numero, valor::float, vencimento::text, status from parcelas where aluno_id = $1 order by numero',
    [id],
  )
  assert.deepEqual(parcelas, [
    { numero: 1, valor: 300, vencimento: '2026-01-31', status: 'pendente' },
    { numero: 2, valor: 300, vencimento: '2026-02-28', status: 'pendente' },
    { numero: 3, valor: 300, vencimento: '2026-03-31', status: 'pendente' },
  ])
  await assert.rejects(db.query(`update parcelas set status = 'paga' where aluno_id = $1`, [id]), /check constraint/)
})

test('não apaga aluno com parcela paga ou aula dada; apaga sem histórico', async () => {
  const pagou = await novoAluno('Pagou')
  await db.query(`update parcelas set status = 'paga', data_pagamento = '2026-02-01' where aluno_id = $1 and numero = 1`, [pagou])
  const assistiu = await novoAluno('Assistiu')
  await db.query(`insert into aulas (aluno_id, data, horario, status) values ($1, '2026-02-01', '10:00', 'dada')`, [assistiu])
  for (const id of [pagou, assistiu]) {
    await assert.rejects(db.query('delete from alunos where id = $1', [id]), /não pode ser apagado/)
  }
  const novo = await novoAluno('Novo')
  await db.query('delete from alunos where id = $1', [novo])
  assert.equal((await linhas('select 1 from parcelas where aluno_id = $1', [novo])).length, 0)
})

test('material não atravessa para pasta, aula ou caminho de outro aluno', async () => {
  const a = await novoAluno('A')
  const b = await novoAluno('B')
  const [pastaB] = await linhas<{ id: string }>(`insert into pastas (aluno_id, nome) values ($1, 'Apostilas') returning id`, [b])
  const [aulaB] = await linhas<{ id: string }>(`insert into aulas (aluno_id, data, horario) values ($1, '2026-02-02', '10:00') returning id`, [b])
  const inserir = (aluno: string, caminho: string, pasta: string | null = null, aula: string | null = null) =>
    db.query(
      `insert into materiais (aluno_id, pasta_id, aula_id, titulo, nome_arquivo, caminho, tamanho)
       values ($1, $2, $3, 't', 'a.pdf', $4, 10)`,
      [aluno, pasta, aula, caminho],
    )

  await assert.rejects(inserir(a, `alunos/${a}/1.pdf`, pastaB.id), /foreign key/)
  await assert.rejects(inserir(a, `alunos/${a}/2.pdf`, null, aulaB.id), /foreign key/)
  await assert.rejects(inserir(a, `alunos/${b}/3.pdf`), /check constraint/)

  await inserir(b, `alunos/${b}/4.pdf`, pastaB.id, aulaB.id)
  // excluir pasta e aula leva o material para a raiz, sem apagá-lo nem perder o aluno
  await db.query('delete from pastas where id = $1', [pastaB.id])
  await db.query('delete from aulas where id = $1', [aulaB.id])
  assert.deepEqual(await linhas('select aluno_id, pasta_id, aula_id from materiais where aluno_id = $1', [b]), [
    { aluno_id: b, pasta_id: null, aula_id: null },
  ])
})

test('só o usuário liberado lê e grava, inclusive no Storage', async () => {
  await db.query(`insert into storage.objects values ('materiais', 'alunos/x/a.pdf')`)
  await assert.rejects(db.query(`insert into storage.objects values ('materiais', 'fora/a.pdf')`), /row-level security/)

  await como(INTRUSO) // conta autenticada, mas fora da tabela "acesso"
  for (const tabela of ['alunos', 'parcelas', 'aulas', 'horas_extras', 'pastas', 'materiais', 'storage.objects']) {
    assert.equal((await linhas(`select * from ${tabela}`)).length, 0, tabela)
  }
  await assert.rejects(novoAluno('Invasor'), /row-level security/)
  await assert.rejects(db.query(`insert into acesso values ('${INTRUSO}')`), /permission denied/)

  await como('', 'anon')
  await assert.rejects(db.query('select * from alunos'), /permission denied/)
  await como(DONA)
})

test('seed opcional roda e os comandos de limpeza comentados funcionam', async () => {
  await db.exec('reset role')
  const seed = sql('seed.sql')
  await db.exec(seed)
  const limpeza = seed.slice(seed.indexOf('-- Para apagar')).split('\n').slice(1)
  await db.exec(limpeza.map((l) => l.replace(/^-- ?/, '')).join('\n'))
  assert.equal((await linhas(`select 1 from alunos where nome like '[TESTE]%'`)).length, 0)
})
