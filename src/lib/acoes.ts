'use server'

import { revalidatePath } from 'next/cache'
import type { z } from 'zod'
import { criarCliente } from './supabase/server'
import { datasSemanais, formatarData, hoje } from './regras'
import * as s from './schemas'

export type Resultado = { ok?: string; erro?: string; irPara?: string }

type Cliente = Awaited<ReturnType<typeof criarCliente>>
type ErroBanco = { code?: string; message: string }

function falha(erro: ErroBanco): Resultado {
  console.error(erro)
  if (erro.code === 'P0001') return { erro: erro.message } // mensagem das nossas regras no banco
  if (erro.code === '23505') return { erro: 'Já existe um registro igual (confira o nome).' }
  return { erro: 'Não foi possível concluir a operação. Tente novamente.' }
}

/** Valida com Zod, executa e atualiza as telas. O acesso é garantido pelo RLS. */
async function executar<S extends z.ZodType>(
  schema: S,
  form: FormData,
  operacao: (dados: z.output<S>, db: Cliente) => Promise<Resultado>,
): Promise<Resultado> {
  const validado = schema.safeParse(Object.fromEntries(form))
  if (!validado.success) return { erro: validado.error.issues.map((i) => i.message).join(' ') }
  const resultado = await operacao(validado.data, await criarCliente())
  revalidatePath('/', 'layout')
  return resultado
}

async function concluir(
  consulta: PromiseLike<{ error: ErroBanco | null }>,
  ok: string,
): Promise<Resultado> {
  const { error } = await consulta
  return error ? falha(error) : { ok }
}

// ---------------------------------------------------------------- Sessão
export async function entrar(form: FormData): Promise<Resultado> {
  return executar(s.loginSchema, form, async ({ email, senha }, db) => {
    const { error } = await db.auth.signInWithPassword({ email, password: senha })
    if (!error) return { ok: 'Bem-vinda!', irPara: '/' }
    if (error.code === 'invalid_credentials') return { erro: 'E-mail ou senha incorretos.' }
    console.error(error)
    return { erro: 'Não foi possível entrar. Tente novamente em instantes.' }
  })
}

export async function sair(): Promise<Resultado> {
  const db = await criarCliente()
  await db.auth.signOut()
  revalidatePath('/', 'layout')
  return { ok: 'Você saiu.', irPara: '/login' }
}

// ---------------------------------------------------------------- Alunos
export async function criarAluno(form: FormData) {
  return executar(s.novoAlunoSchema, form, async (dados, db) => {
    // as parcelas são geradas pelo gatilho no banco, na mesma transação
    const { data, error } = await db.from('alunos').insert(dados).select('id').single()
    if (error) return falha(error)
    return { ok: 'Aluno cadastrado e parcelas geradas.', irPara: `/alunos/${data.id}` }
  })
}

export async function editarAluno(form: FormData) {
  return executar(s.editarAlunoSchema, form, async ({ id, ...dados }, db) => {
    const r = await concluir(db.from('alunos').update(dados).eq('id', id), 'Dados atualizados.')
    return r.ok ? { ...r, irPara: `/alunos/${id}` } : r
  })
}

export async function alterarStatusAluno(form: FormData) {
  return executar(s.statusAlunoSchema, form, ({ id, status }, db) =>
    concluir(
      db.from('alunos').update({ status }).eq('id', id),
      status === 'ativo' ? 'Aluno reativado.' : 'Aluno encerrado. O histórico continua disponível.',
    ),
  )
}

export async function excluirAluno(form: FormData) {
  return executar(s.idSchema, form, async ({ id }, db) => {
    const { data: arquivos, error: erroArquivos } = await db.from('materiais').select('caminho').eq('aluno_id', id)
    if (erroArquivos) return falha(erroArquivos)
    // apaga o registro primeiro: se o banco recusar, nenhum arquivo é perdido
    const { error } = await db.from('alunos').delete().eq('id', id)
    if (error) return falha(error)
    if (arquivos.length) {
      const { error: erroStorage } = await db.storage.from('materiais').remove(arquivos.map((a) => a.caminho))
      if (erroStorage) console.error(erroStorage)
    }
    return { ok: 'Aluno excluído.', irPara: '/alunos' }
  })
}

// ---------------------------------------------------------------- Parcelas
export async function editarParcela(form: FormData) {
  return executar(s.parcelaSchema, form, ({ id, ...dados }, db) =>
    concluir(db.from('parcelas').update(dados).eq('id', id), 'Parcela atualizada.'),
  )
}

export async function pagarParcela(form: FormData) {
  return executar(s.pagamentoSchema, form, async ({ id, data_pagamento }, db) => {
    if (data_pagamento > hoje()) return { erro: 'A data do pagamento não pode ser no futuro.' }
    return concluir(
      db.from('parcelas').update({ status: 'paga', data_pagamento }).eq('id', id),
      `Parcela marcada como paga em ${formatarData(data_pagamento)}.`,
    )
  })
}

export async function estornarParcela(form: FormData) {
  return executar(s.idSchema, form, ({ id }, db) =>
    concluir(
      db.from('parcelas').update({ status: 'pendente', data_pagamento: null }).eq('id', id),
      'Pagamento desfeito.',
    ),
  )
}

// ---------------------------------------------------------------- Aulas
export async function criarAula(form: FormData) {
  return executar(s.aulaSchema, form, (dados, db) =>
    concluir(db.from('aulas').insert(dados), 'Aula criada.'),
  )
}

export async function editarAula(form: FormData) {
  return executar(s.editarAulaSchema, form, ({ id, ...dados }, db) =>
    concluir(db.from('aulas').update(dados).eq('id', id), 'Aula atualizada.'),
  )
}

export async function alterarStatusAula(form: FormData) {
  return executar(s.statusAulaSchema, form, ({ id, status }, db) =>
    concluir(
      db.from('aulas').update({ status }).eq('id', id),
      `Aula marcada como ${s.STATUS_AULA[status].toLowerCase()}.`,
    ),
  )
}

export async function excluirAula(form: FormData) {
  return executar(s.idSchema, form, ({ id }, db) =>
    concluir(db.from('aulas').delete().eq('id', id), 'Aula excluída.'),
  )
}

export async function criarAulasEmLote(form: FormData) {
  return executar(s.loteSchema, form, async ({ aluno_id, dia, inicio, horario }, db) => {
    const aluno = await db.from('alunos').select('total_aulas, duracao_min').eq('id', aluno_id).single()
    if (aluno.error) return falha(aluno.error)

    // canceladas não contam para o total do plano
    const aulas = await db.from('aulas').select('data').eq('aluno_id', aluno_id).neq('status', 'cancelada')
    if (aulas.error) return falha(aulas.error)

    const faltam = aluno.data.total_aulas - aulas.data.length
    if (faltam <= 0) return { erro: 'O plano já está completo: não há aulas a gerar.' }

    const novas = datasSemanais(inicio, dia, faltam, new Set(aulas.data.map((a) => a.data))).map((data) => ({
      aluno_id,
      data,
      horario,
      duracao_min: aluno.data.duracao_min,
    }))
    return concluir(db.from('aulas').insert(novas), `${novas.length} aula(s) agendada(s).`)
  })
}

// ---------------------------------------------------------------- Horas extras
export async function criarHoraExtra(form: FormData) {
  return executar(s.horaExtraSchema, form, (dados, db) =>
    concluir(db.from('horas_extras').insert(dados), 'Horas extras registradas.'),
  )
}

export async function alterarCobranca(form: FormData) {
  return executar(s.cobradaSchema, form, ({ id, cobrada }, db) =>
    concluir(
      db.from('horas_extras').update({ cobrada }).eq('id', id),
      cobrada ? 'Marcada como cobrada.' : 'Marcada como não cobrada.',
    ),
  )
}

export async function excluirHoraExtra(form: FormData) {
  return executar(s.idSchema, form, ({ id }, db) =>
    concluir(db.from('horas_extras').delete().eq('id', id), 'Registro excluído.'),
  )
}

// ---------------------------------------------------------------- Pastas e materiais
export async function criarPasta(form: FormData) {
  return executar(s.pastaSchema, form, (dados, db) =>
    concluir(db.from('pastas').insert(dados), 'Pasta criada.'),
  )
}

export async function renomearPasta(form: FormData) {
  return executar(s.renomearPastaSchema, form, ({ id, nome }, db) =>
    concluir(db.from('pastas').update({ nome }).eq('id', id), 'Pasta renomeada.'),
  )
}

export async function excluirPasta(form: FormData) {
  return executar(s.idSchema, form, ({ id }, db) =>
    concluir(db.from('pastas').delete().eq('id', id), 'Pasta excluída. Os materiais foram para a raiz.'),
  )
}

export async function editarMaterial(form: FormData) {
  return executar(s.editarMaterialSchema, form, ({ id, ...dados }, db) =>
    concluir(db.from('materiais').update(dados).eq('id', id), 'Material atualizado.'),
  )
}

export async function excluirMaterial(form: FormData) {
  return executar(s.idSchema, form, async ({ id }, db) => {
    const { data, error } = await db.from('materiais').delete().eq('id', id).select('caminho').single()
    if (error) return falha(error)
    const { error: erroStorage } = await db.storage.from('materiais').remove([data.caminho])
    if (erroStorage) console.error(erroStorage)
    return { ok: 'Material excluído.' }
  })
}
