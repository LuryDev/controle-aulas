export type Aluno = {
  id: string
  nome: string
  telefone: string | null
  email: string | null
  observacoes: string | null
  status: 'ativo' | 'encerrado'
  valor_mensal: number
  quantidade_meses: number
  data_inicio: string
  duracao_min: number
  total_aulas: number
}

export type Parcela = {
  id: string
  aluno_id: string
  numero: number
  valor: number
  vencimento: string
  status: 'pendente' | 'paga'
  data_pagamento: string | null
}

export type Aula = {
  id: string
  aluno_id: string
  data: string
  horario: string
  duracao_min: number
  status: 'agendada' | 'dada' | 'cancelada' | 'reposicao'
  materiais?: { id: string; titulo: string }[]
  alunos?: { nome: string }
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

export type Material = {
  id: string
  aluno_id: string
  pasta_id: string | null
  aula_id: string | null
  titulo: string
  descricao: string | null
  nome_arquivo: string
  caminho: string
  tamanho: number
  enviado_em: string
}
