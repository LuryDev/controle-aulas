export type Aluno = {
  id: string
  nome: string
  telefone: string | null
  email: string | null
  observacoes: string | null
  status: 'ativo' | 'encerrado'
  duracao_min: number
}

export type CorCurso = 'amarela' | 'verde-azulada' | 'laranja' | 'creme'

export type Curso = {
  id: string
  nome: string
  descricao: string | null
  duracao_aulas: number
  horas_totais: number
  valor_total: number
  parcelas: number
  valor_parcela: number
  valor_hora: number
  cor: CorCurso
  ativo: boolean
  ordem: number
}

/** Matrícula do aluno em um curso (ou plano personalizado, quando curso é null). */
export type Vinculo = {
  id: string
  aluno_id: string
  curso_id: string | null
  data_inicio: string | null
  valor_total: number
  num_parcelas: number
  total_aulas: number
  cursos: Pick<Curso, 'nome' | 'cor'> | null
}

export type Parcela = {
  id: string
  aluno_id: string
  vinculo_id: string
  numero: number
  valor: number
  vencimento: string
  status: 'pendente' | 'paga'
  data_pagamento: string | null
}

export type Aula = {
  id: string
  aluno_id: string
  vinculo_id: string
  data: string
  horario: string
  duracao_min: number
  status: 'agendada' | 'dada' | 'cancelada' | 'reposicao'
  materiais?: { id: string; titulo: string; tipo: Material['tipo']; url: string | null }[]
  alunos?: { nome: string }
  vinculos?: { cursos: { nome: string; cor: CorCurso } | null }
}

export type HoraExtra = {
  id: string
  aluno_id: string
  data: string
  horas: number
  descricao: string
  cobrada: boolean
  alunos?: { nome: string }
}

export type Pasta = { id: string; aluno_id: string; nome: string }

export type AulaModelo = {
  id: string
  numero: number
  titulo: string
  objetivo: string | null
  conteudo: string | null
  exercicio: string | null
  tarefa: string | null
}

export type Material = {
  id: string
  aluno_id: string
  pasta_id: string | null
  aula_id: string | null
  tipo: 'arquivo' | 'link' | 'nota'
  titulo: string
  descricao: string | null
  nome_arquivo: string | null
  caminho: string | null
  tamanho: number | null
  url: string | null
  texto: string | null
  enviado_em: string
}
