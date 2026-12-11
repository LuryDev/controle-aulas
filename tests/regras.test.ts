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
    curso_id: '',
    total_aulas: '24',
    valor_total: '1920.50',
    num_parcelas: '6',
    data_inicio: '2026-12-08',
    copiar_plano: 'on',
  }
  const ok = s.novoAlunoSchema.parse(aluno)
  assert.equal(ok.nome, 'Ana')
  assert.equal(ok.email, null)
  assert.equal(ok.valor_total, 1920.5)
  assert.equal(ok.curso_id, null) // "sem curso" = plano personalizado
  assert.equal(ok.copiar_plano, true)
  assert.equal(s.novoAlunoSchema.parse({ ...aluno, data_inicio: '' }).data_inicio, null) // sem data por enquanto

  for (const errado of [{ valor_total: '' }, { num_parcelas: '1.5' }, { curso_id: 'abc' }, { data_inicio: '32/13/2026' }, { nome: '  ' }]) {
    assert.equal(s.novoAlunoSchema.safeParse({ ...aluno, ...errado }).success, false, JSON.stringify(errado))
  }
  const material = s.materialSchema.parse({ titulo: 'x', descricao: '', pasta_id: '', aula_id: '' })
  assert.equal(material.pasta_id, null)
  assert.equal(material.aula_id, null)
})

test('cadastro só do aluno não exige curso nem plano', () => {
  const ok = s.soAlunoSchema.parse({ nome: ' Bia ', telefone: '', email: '', observacoes: '', duracao_min: '90' })
  assert.equal(ok.nome, 'Bia')
  assert.equal(s.soAlunoSchema.safeParse({ nome: '', duracao_min: '90' }).success, false)
})

test('lote: sempre "agendada" e nunca antes do início do curso', () => {
  const base = { alunoId: 'a', vinculoId: 'v', duracaoMin: 90, horario: '14:00', dia: 5, faltam: 3, ocupadas: new Set<string>() }
  // caso real: curso começa em 18/12 e a professora tentou gerar a partir de 12/12
  const cedo = r.planejarLote({ ...base, inicio: '2026-12-12', inicioDoCurso: '2026-12-18' })
  assert.ok(cedo.erro!.includes('18/12/2026'))
  const ok = r.planejarLote({ ...base, inicio: '2026-12-18', inicioDoCurso: '2026-12-18' })
  assert.deepEqual(ok.aulas!.map((a) => a.data), ['2026-12-18', '2026-12-25', '2027-01-01'])
  assert.ok(ok.aulas!.every((a) => a.status === 'agendada' && a.vinculo_id === 'v'))
  assert.match(r.planejarLote({ ...base, inicio: '2026-12-18', inicioDoCurso: null }).erro!, /Defina a data/)
  assert.match(r.planejarLote({ ...base, faltam: 0, inicio: '2026-12-18', inicioDoCurso: '2026-12-18' }).erro!, /completo/)
})

test('faixa do catálogo e meses', () => {
  assert.equal(r.faixa([12, 9, 18], (v) => `${v} h`), '9 h a 18 h')
  assert.equal(r.faixa([5], (v) => `${v}`), '5')
  assert.equal(r.faixa([], String), '—')
  assert.equal(r.somarMeses('2026-11', 3), '2027-02')
  assert.equal(r.somarMeses('2026-01', -2), '2025-11')
})

test('série mensal: recebido pela data do pagamento, a receber pelo vencimento', () => {
  const serie = r.serieMensal(
    '2026-11',
    4,
    [{ valor: 100.1, data_pagamento: '2026-11-30' }, { valor: 200.2, data_pagamento: '2026-11-02' }, { valor: 50, data_pagamento: '2027-01-05' }],
    [{ valor: 300, vencimento: '2026-12-15' }, { valor: 150, vencimento: '2026-12-31' }, { valor: 999, vencimento: '2027-03-01' }],
  )
  assert.deepEqual(serie.map((m) => m.mes), ['2026-11', '2026-12', '2027-01', '2027-02'])
  assert.deepEqual(serie.map((m) => m.recebido), [300.3, 0, 50, 0])
  assert.deepEqual(serie.map((m) => m.aReceber), [0, 450, 0, 0]) // março fica fora da janela
})
