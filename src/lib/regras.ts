// Datas são strings 'AAAA-MM-DD' (o formato do tipo date do Postgres); "hoje" é o de São Paulo.
const FUSO = 'America/Sao_Paulo'

export const hoje = (agora = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(agora)

export function somarDias(iso: string, dias: number) {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + dias)
  return d.toISOString().slice(0, 10)
}

/** 0 = domingo ... 6 = sábado */
export const diaDaSemana = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay()

/** Segunda-feira da semana da data */
export const inicioDaSemana = (iso: string) => somarDias(iso, -((diaDaSemana(iso) + 6) % 7))

export function limitesDoMes(iso: string) {
  const [ano, mes] = iso.split('-').map(Number)
  return {
    inicio: `${iso.slice(0, 7)}-01`,
    fim: new Date(Date.UTC(ano, mes, 0)).toISOString().slice(0, 10),
  }
}

/** Próximas `quantidade` datas semanais no dia escolhido, a partir de `inicio`, pulando as ocupadas. */
export function datasSemanais(inicio: string, dia: number, quantidade: number, ocupadas = new Set<string>()) {
  const datas: string[] = []
  let data = somarDias(inicio, (dia - diaDaSemana(inicio) + 7) % 7)
  while (datas.length < quantidade) {
    if (!ocupadas.has(data)) datas.push(data)
    data = somarDias(data, 7)
  }
  return datas
}

/**
 * Aulas semanais do lote. Sempre nascem "agendada" e nunca antes do início do curso do aluno.
 * Devolve erro (texto) ou as linhas prontas para inserir.
 */
export function planejarLote(p: {
  alunoId: string
  vinculoId: string
  duracaoMin: number
  horario: string
  dia: number
  inicio: string
  inicioDoCurso: string | null
  faltam: number
  ocupadas: Set<string>
}) {
  if (p.faltam <= 0) return { erro: 'O plano já está completo: não há aulas a gerar.' }
  if (!p.inicioDoCurso) return { erro: 'Defina a data de início do curso antes de gerar as aulas.' }
  if (p.inicio < p.inicioDoCurso)
    return { erro: `O curso começa em ${formatarData(p.inicioDoCurso)}. Escolha uma data a partir dela.` }
  const aulas = datasSemanais(p.inicio, p.dia, p.faltam, p.ocupadas).map((data) => ({
    aluno_id: p.alunoId,
    vinculo_id: p.vinculoId,
    data,
    horario: p.horario,
    duracao_min: p.duracaoMin,
    status: 'agendada' as const,
  }))
  return { aulas }
}

export const somarMeses = (mes: string, n: number) => {
  const [ano, m] = mes.split('-').map(Number)
  const d = new Date(Date.UTC(ano, m - 1 + n, 1))
  return d.toISOString().slice(0, 7)
}

/** Faixa "mín–máx" de um conjunto de valores ("9–18 h", "R$ 270 – R$ 810"). */
export function faixa(valores: number[], formatar: (v: number) => string) {
  if (!valores.length) return '—'
  const [min, max] = [Math.min(...valores), Math.max(...valores)]
  return min === max ? formatar(min) : `${formatar(min)} a ${formatar(max)}`
}

/** Valores por mês: recebido (pela data do pagamento) e a receber (pelo vencimento das pendentes). */
export function serieMensal(
  primeiroMes: string,
  quantidade: number,
  pagas: { valor: number; data_pagamento: string }[],
  pendentes: { valor: number; vencimento: string }[],
) {
  return Array.from({ length: quantidade }, (_, i) => {
    const mes = somarMeses(primeiroMes, i)
    return {
      mes,
      recebido: somar(pagas.filter((p) => p.data_pagamento.startsWith(mes)).map((p) => p.valor)),
      aReceber: somar(pendentes.filter((p) => p.vencimento.startsWith(mes)).map((p) => p.valor)),
    }
  })
}

export const parcelaAtrasada = (p: { status: string; vencimento: string }, referencia = hoje()) =>
  p.status === 'pendente' && p.vencimento < referencia

export const moeda = (valor: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor)

/** Soma em centavos/centésimos para não acumular erro de ponto flutuante. */
export const somar = (valores: number[]) =>
  valores.reduce((total, v) => total + Math.round(v * 100), 0) / 100

export const formatarData = (iso: string) => iso.split('-').reverse().join('/')

export const formatarDataHora = (timestamp: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, dateStyle: 'short', timeStyle: 'short' }).format(
    new Date(timestamp),
  )

export const nomeDoMes = (isoOuMes: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(
    new Date(`${isoOuMes.slice(0, 7)}-01T00:00:00Z`),
  )

export const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

export function formatarHoras(horas: number) {
  const minutos = Math.round(horas * 60)
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  if (!h) return `${m}min`
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`
}

export function formatarTamanho(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
}

export const TAMANHO_MAXIMO = 10 * 1024 * 1024

// O navegador nem sempre informa o tipo certo (ZIP no Windows, DOCX sem Office), então vale a extensão.
export const TIPOS_PERMITIDOS: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  zip: 'application/zip',
}

export const extensao = (nome: string) => nome.slice(nome.lastIndexOf('.') + 1).toLowerCase()

/** Devolve a mensagem de erro, ou null se o arquivo pode ser enviado. */
export function erroDoArquivo(arquivo: { name: string; size: number }) {
  if (!Object.hasOwn(TIPOS_PERMITIDOS, extensao(arquivo.name)))
    return `${arquivo.name}: tipo não permitido (use PDF, imagem, DOCX, PPTX, XLSX ou ZIP).`
  if (arquivo.size > TAMANHO_MAXIMO) return `${arquivo.name}: passa do limite de 10 MB.`
  return null
}

/** Escapa curingas do ILIKE para a busca tratar o texto digitado literalmente. */
export const termoDeBusca = (texto: string) => `%${texto.replace(/[\\%_]/g, '\\$&')}%`
