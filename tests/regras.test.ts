import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as r from '../src/lib/regras.ts'
import * as s from '../src/lib/schemas.ts'

test('"hoje" segue o fuso de São Paulo, não o UTC', () => {
  assert.equal(r.hoje(new Date('2026-03-01T02:00:00Z')), '2026-02-28')
  assert.equal(r.hoje(new Date('2026-03-01T03:00:00Z')), '2026-03-01')
})

test('semana começa na segunda e o mês termina no dia certo', () => {
  assert.equal(r.inicioDaSemana('2026-12-13'), '2026-12-07') // domingo
  assert.equal(r.inicioDaSemana('2026-12-07'), '2026-12-07')
  assert.deepEqual(r.limitesDoMes('2028-02-10'), { inicio: '2028-02-01', fim: '2028-02-29' })
})

test('lote de aulas: dia da semana escolhido, virada de ano e datas ocupadas', () => {
  // 2026-12-08 é terça; pede quintas (4)
  assert.deepEqual(r.datasSemanais('2026-12-08', 4, 4, new Set(['2026-12-17'])), [
    '2026-12-10',
    '2026-12-24',
    '2026-12-31',
    '2027-01-07',
  ])
  assert.deepEqual(r.datasSemanais('2026-12-08', 2, 1), ['2026-12-08'])
})

test('atraso, soma de dinheiro e formatação', () => {
  assert.equal(r.parcelaAtrasada({ status: 'pendente', vencimento: '2026-01-09' }, '2026-01-10'), true)
  assert.equal(r.parcelaAtrasada({ status: 'pendente', vencimento: '2026-01-10' }, '2026-01-10'), false)
  assert.equal(r.parcelaAtrasada({ status: 'paga', vencimento: '2020-01-01' }, '2026-01-10'), false)
  assert.equal(r.somar([0.1, 0.2]), 0.3)
  assert.equal(r.moeda(1234.5).replace(/\s/g, ' '), 'R$ 1.234,50')
  assert.equal(r.formatarHoras(1.5), '1h30')
  assert.equal(r.formatarData('2026-12-08'), '08/12/2026')
  assert.equal(r.termoDeBusca('50%_a'), '%50\\%\\_a%')
})

test('arquivos: tipos permitidos e limite de 10 MB', () => {
  assert.equal(r.erroDoArquivo({ name: 'Apostila.PDF', size: r.TAMANHO_MAXIMO }), null)
  assert.match(r.erroDoArquivo({ name: 'a.pdf', size: r.TAMANHO_MAXIMO + 1 })!, /10 MB/)
  assert.match(r.erroDoArquivo({ name: 'virus.exe', size: 1 })!, /não permitido/)
  assert.match(r.erroDoArquivo({ name: 'constructor', size: 1 })!, /não permitido/)
})

test('formulários: campos vazios e valores inválidos são recusados em português', () => {
  const aluno = {
    nome: ' Ana ',
    telefone: '',
    email: '',
    observacoes: '',
    duracao_min: '90',
    total_aulas: '24',
    valor_mensal: '320.50',
    quantidade_meses: '6',
    data_inicio: '2026-12-08',
  }
  const ok = s.novoAlunoSchema.parse(aluno)
  assert.equal(ok.nome, 'Ana')
  assert.equal(ok.email, null)
  assert.equal(ok.valor_mensal, 320.5)

  for (const errado of [{ valor_mensal: '' }, { quantidade_meses: '1.5' }, { data_inicio: '' }, { nome: '  ' }]) {
    assert.equal(s.novoAlunoSchema.safeParse({ ...aluno, ...errado }).success, false, JSON.stringify(errado))
  }
  const material = s.materialSchema.parse({ titulo: 'x', descricao: '', pasta_id: '', aula_id: '' })
  assert.equal(material.pasta_id, null)
  assert.equal(material.aula_id, null)
})
