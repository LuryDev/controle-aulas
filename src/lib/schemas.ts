import { z } from 'zod'

const id = z.uuid('Registro inválido.')
const idOpcional = z.union([z.literal('').transform(() => null), id]).default(null)
const texto = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Texto muito longo (máximo de ${max} caracteres).`)
    .transform((v) => v || null)
    .default(null)
const textoOpcional = texto(2000)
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

// ---------------------------------------------------------------- Alunos e vínculos
const dadosDoAluno = {
  nome: z.string().trim().min(1, 'Informe o nome.').max(120, 'Nome muito longo.'),
  telefone: textoOpcional,
  email: z.union([z.literal('').transform(() => null), z.email('E-mail inválido.')]).default(null),
  observacoes: textoOpcional,
  duracao_min: duracao,
}

/** Curso do aluno: preço combinado, parcelas, início e número de aulas. */
const dadosDoVinculo = {
  curso_id: idOpcional,
  // sem data, o curso fica cadastrado e as parcelas só são geradas quando a data for definida
  data_inicio: z.union([z.literal('').transform(() => null), data('a data de início')]).default(null),
  valor_total: dinheiro,
  num_parcelas: inteiro('O número de parcelas deve ficar entre 1 e 60.', 1, 60),
  total_aulas: totalAulas,
  copiar_plano: z
    .string()
    .optional()
    .transform((v) => v === 'on'),
}

/** Cadastro só do aluno, sem curso, parcelas nem aulas (o curso pode ser adicionado depois). */
export const soAlunoSchema = z.object(dadosDoAluno)
export const novoAlunoSchema = z.object({ ...dadosDoAluno, ...dadosDoVinculo })
export const editarAlunoSchema = z.object({ id, ...dadosDoAluno })
export const statusAlunoSchema = z.object({ id, status: z.enum(['ativo', 'encerrado']) })
export const idSchema = z.object({ id })

export const vinculoSchema = z.object({ aluno_id: id, ...dadosDoVinculo })
export const inicioDoVinculoSchema = z.object({ id, data_inicio: data('a data de início') })
export const editarVinculoSchema = z.object({ id, total_aulas: totalAulas })

// ---------------------------------------------------------------- Cursos e plano de aulas
export const CORES_CURSO = {
  amarela: 'Amarela',
  'verde-azulada': 'Verde-azulada',
  laranja: 'Laranja',
  creme: 'Creme',
} as const

export const cursoSchema = z.object({
  nome: z.string().trim().min(1, 'Informe o nome do curso.').max(120, 'Nome muito longo.'),
  descricao: textoOpcional,
  duracao_aulas: inteiro('Informe a duração em aulas (1 a 500).', 1, 500),
  horas_totais: numero('Informe as horas totais.', 0.01, 9999),
  valor_total: numero('Informe o valor total do curso.', 0.01, 99_999_999),
  parcelas: inteiro('Informe o número de parcelas (1 a 60).', 1, 60),
  cor: z.enum(Object.keys(CORES_CURSO) as [keyof typeof CORES_CURSO], 'Escolha a cor do selo.'),
  ordem: inteiro('A ordem deve ser um número inteiro.', 0, 9999),
})
export const editarCursoSchema = cursoSchema.extend({ id })
export const ativoCursoSchema = z.object({ id, ativo: z.enum(['sim', 'nao']).transform((v) => v === 'sim') })

const aulaDoPlano = {
  numero: inteiro('O número da aula deve ficar entre 1 e 500.', 1, 500),
  titulo: z.string().trim().min(1, 'Informe o título da aula.').max(160, 'Título muito longo.'),
  objetivo: texto(2000),
  conteudo: texto(20000),
  exercicio: texto(20000),
  tarefa: texto(20000),
}
// ao mexer no plano base: vale só para novos alunos ou também para quem já recebeu cópia
const propagar = z.enum(['novos', 'todos']).default('novos')
export const aulaModeloSchema = z.object({ curso_id: id, ...aulaDoPlano, propagar })
export const editarAulaModeloSchema = z.object({ id, ...aulaDoPlano, propagar })
export const excluirAulaModeloSchema = z.object({ id, propagar })
export const planoAulaSchema = z.object({ vinculo_id: id, ...aulaDoPlano })
export const editarAulaDoPlanoSchema = z.object({ id, ...aulaDoPlano })
export const copiarPlanoSchema = z.object({ vinculo_id: id })

// ---------------------------------------------------------------- Parcelas
export const parcelaSchema = z.object({ id, valor: dinheiro, vencimento: data('o vencimento') })
export const pagamentoSchema = z.object({ id, data_pagamento: data('a data do pagamento') })

// ---------------------------------------------------------------- Aulas
export const STATUS_AULA = {
  agendada: 'Agendada',
  dada: 'Dada',
  cancelada: 'Cancelada',
  reposicao: 'Reposição',
} as const
const statusAula = z.enum(['agendada', 'dada', 'cancelada', 'reposicao'], 'Status inválido.')

export const aulaSchema = z.object({
  vinculo_id: z.uuid('Escolha o aluno.'),
  data: data('a data'),
  horario,
  duracao_min: duracao,
  status: statusAula,
})
export const editarAulaSchema = aulaSchema.omit({ vinculo_id: true }).extend({ id })
export const statusAulaSchema = z.object({ id, status: statusAula })
export const loteSchema = z.object({
  vinculo_id: id,
  dia: inteiro('Escolha o dia da semana.', 0, 6),
  inicio: data('a data de início'),
  horario,
})

// ---------------------------------------------------------------- Horas extras
export const horaExtraSchema = z.object({
  aluno_id: id,
  data: data('a data'),
  horas: numero('Informe as horas (entre 0 e 24).', 0.01, 24),
  descricao: z.string().trim().min(1, 'Descreva o que foi feito.').max(500, 'Descrição muito longa.'),
  cobrada: z.enum(['sim', 'nao']).transform((v) => v === 'sim'),
})
export const cobradaSchema = z.object({ id, cobrada: z.enum(['sim', 'nao']).transform((v) => v === 'sim') })

// ---------------------------------------------------------------- Pastas e materiais
const nomePasta = z.string().trim().min(1, 'Informe o nome da pasta.').max(80, 'Nome muito longo.')
export const pastaSchema = z.object({ aluno_id: id, nome: nomePasta })
export const renomearPastaSchema = z.object({ id, nome: nomePasta })

const dadosDoMaterial = {
  titulo: z.string().trim().min(1, 'Informe o título.').max(160, 'Título muito longo.'),
  descricao: textoOpcional,
  pasta_id: idOpcional,
  aula_id: idOpcional,
}
const url = z
  .url({ protocol: /^https?$/, error: 'Informe um link válido, começando com http:// ou https://.' })
  .max(2000, 'Link muito longo.')
const textoDaNota = z.string().trim().min(1, 'Escreva o texto da nota.').max(20000, 'Nota muito longa.')

export const materialSchema = z.object(dadosDoMaterial) // arquivos (validados no navegador)
export const linkSchema = z.object({ aluno_id: id, ...dadosDoMaterial, url })
export const notaSchema = z.object({ aluno_id: id, ...dadosDoMaterial, texto: textoDaNota })
export const editarMaterialSchema = z.object({ id, ...dadosDoMaterial, url: url.optional(), texto: textoDaNota.optional() })
