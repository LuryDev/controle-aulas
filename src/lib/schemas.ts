import { z } from 'zod'

const id = z.uuid('Registro inválido.')
const idOpcional = z.union([z.literal('').transform(() => null), id]).default(null)
const textoOpcional = z
  .string()
  .trim()
  .max(2000, 'Texto muito longo (máximo de 2000 caracteres).')
  .transform((v) => v || null)
  .default(null)
const data = (campo: string) => z.iso.date(`Informe ${campo}.`)
const horario = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Informe o horário.')
const numero = (mensagem: string, min: number, max: number) =>
  z.coerce.number(mensagem).min(min, mensagem).max(max, mensagem)
const inteiro = (mensagem: string, min: number, max: number) => numero(mensagem, min, max).int(mensagem)
const dinheiro = numero('Informe um valor maior que zero.', 0.01, 99_999_999)
const duracao = inteiro('A duração deve ficar entre 15 e 480 minutos.', 15, 480)
const totalAulas = inteiro('O total de aulas deve ficar entre 1 e 500.', 1, 500)

export const loginSchema = z.object({
  email: z.email('Informe um e-mail válido.'),
  senha: z.string().min(1, 'Informe a senha.'),
})

const dadosDoAluno = {
  nome: z.string().trim().min(1, 'Informe o nome.').max(120, 'Nome muito longo.'),
  telefone: textoOpcional,
  email: z.union([z.literal('').transform(() => null), z.email('E-mail inválido.')]).default(null),
  observacoes: textoOpcional,
  duracao_min: duracao,
  total_aulas: totalAulas,
}

export const novoAlunoSchema = z.object({
  ...dadosDoAluno,
  valor_mensal: dinheiro,
  quantidade_meses: inteiro('A quantidade de meses deve ficar entre 1 e 60.', 1, 60),
  data_inicio: data('a data de início'),
})

export const editarAlunoSchema = z.object({ id, ...dadosDoAluno })
export const statusAlunoSchema = z.object({ id, status: z.enum(['ativo', 'encerrado']) })
export const idSchema = z.object({ id })

export const parcelaSchema = z.object({ id, valor: dinheiro, vencimento: data('o vencimento') })
export const pagamentoSchema = z.object({ id, data_pagamento: data('a data do pagamento') })

export const STATUS_AULA = {
  agendada: 'Agendada',
  dada: 'Dada',
  cancelada: 'Cancelada',
  reposicao: 'Reposição',
} as const
const statusAula = z.enum(['agendada', 'dada', 'cancelada', 'reposicao'], 'Status inválido.')

export const aulaSchema = z.object({
  aluno_id: z.uuid('Escolha o aluno.'),
  data: data('a data'),
  horario,
  duracao_min: duracao,
  status: statusAula,
})
export const editarAulaSchema = aulaSchema.omit({ aluno_id: true }).extend({ id })
export const statusAulaSchema = z.object({ id, status: statusAula })
export const loteSchema = z.object({
  aluno_id: id,
  dia: inteiro('Escolha o dia da semana.', 0, 6),
  inicio: data('a data de início'),
  horario,
})

export const horaExtraSchema = z.object({
  aluno_id: id,
  data: data('a data'),
  horas: numero('Informe as horas (entre 0 e 24).', 0.01, 24),
  descricao: z.string().trim().min(1, 'Descreva o que foi feito.').max(500, 'Descrição muito longa.'),
  cobrada: z.enum(['sim', 'nao']).transform((v) => v === 'sim'),
})
export const cobradaSchema = z.object({ id, cobrada: z.enum(['sim', 'nao']).transform((v) => v === 'sim') })

const nomePasta = z.string().trim().min(1, 'Informe o nome da pasta.').max(80, 'Nome muito longo.')
export const pastaSchema = z.object({ aluno_id: id, nome: nomePasta })
export const renomearPastaSchema = z.object({ id, nome: nomePasta })

export const materialSchema = z.object({
  titulo: z.string().trim().min(1, 'Informe o título.').max(160, 'Título muito longo.'),
  descricao: textoOpcional,
  pasta_id: idOpcional,
  aula_id: idOpcional,
})
export const editarMaterialSchema = materialSchema.extend({ id })
