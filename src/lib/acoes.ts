'use server'

import { revalidatePath } from 'next/cache'
import type { z } from 'zod'
import { criarCliente } from './supabase/server'
import { formatarData, hoje, planejarLote } from './regras'
import * as s from './schemas'

export type Resultado = { ok?: string; erro?: string; irPara?: string }

type Cliente = Awaited<ReturnType<typeof criarCliente>>
type ErroBanco = { code?: string; message: string }

function falha(erro: ErroBanco): Resultado {
  console.error(erro)
  if (erro.code === 'P0001') return { erro: erro.message } // mensagem das nossas regras no banco
  if (erro.code === '23505') return { erro: 'Já existe um registro igual (confira o nome ou o número).' }
  if (erro.code === '23503') return { erro: 'Este registro está em uso e não pode ser excluído.' }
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

async function concluir(consulta: PromiseLike<{ error: ErroBanco | null }>, ok: string): Promise<Resultado> {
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
type DadosDoVinculo = Pick<
  z.output<typeof s.vinculoSchema>,
  'curso_id' | 'data_inicio' | 'valor_total' | 'num_parcelas' | 'total_aulas' | 'copiar_plano'
>

/** Copia as aulas-modelo do curso para o aluno. Devolve o erro, ou null se deu certo. */
async function copiarModelo(db: Cliente, alunoId: string, vinculoId: string, cursoId: string) {
  const modelo = await db
    .from('curso_aulas')
    .select('id, numero, titulo, objetivo, conteudo, exercicio, tarefa')
    .eq('curso_id', cursoId)
    .order('numero')
  if (modelo.error) return falha(modelo.error)
  if (!modelo.data.length) return null
  const { error } = await db
    .from('plano_aulas')
    .insert(modelo.data.map(({ id, ...aula }) => ({ ...aula, modelo_id: id, aluno_id: alunoId, vinculo_id: vinculoId })))
  return error ? falha(error) : null
}

/** Cria o vínculo (o banco gera as parcelas) e, se pedido, copia o plano de aulas do curso. */
async function criarVinculo(db: Cliente, alunoId: string, { copiar_plano, ...dados }: DadosDoVinculo) {
  const { data, error } = await db.from('vinculos').insert({ ...dados, aluno_id: alunoId }).select('id').single()
  if (error) return falha(error)
  if (copiar_plano && dados.curso_id) return copiarModelo(db, alunoId, data.id, dados.curso_id)
  return null
}

export async function criarAluno(form: FormData) {
  if (form.get('sem_plano') === 'on')
    return executar(s.soAlunoSchema, form, async (dados, db) => {
      const aluno = await db.from('alunos').insert(dados).select('id').single()
      if (aluno.error) return falha(aluno.error)
      return { ok: 'Aluno cadastrado, sem curso. Adicione um curso quando quiser.', irPara: `/alunos/${aluno.data.id}` }
    })
  return executar(s.novoAlunoSchema, form, async (dados, db) => {
    const { nome, telefone, email, observacoes, duracao_min, ...vinculo } = dados
    const aluno = await db.from('alunos').insert({ nome, telefone, email, observacoes, duracao_min }).select('id').single()
    if (aluno.error) return falha(aluno.error)
    const erro = await criarVinculo(db, aluno.data.id, vinculo)
    if (erro) {
      await db.from('alunos').delete().eq('id', aluno.data.id) // sem curso o cadastro ficaria incompleto
      return erro
    }
    return { ok: 'Aluno cadastrado e parcelas geradas.', irPara: `/alunos/${aluno.data.id}` }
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
    const { data: arquivos, error: erroArquivos } = await db
      .from('materiais')
      .select('caminho')
      .eq('aluno_id', id)
      .not('caminho', 'is', null)
    if (erroArquivos) return falha(erroArquivos)
    // apaga o registro primeiro: se o banco recusar, nenhum arquivo é perdido
    const { error } = await db.from('alunos').delete().eq('id', id)
    if (error) return falha(error)
    if (arquivos.length) {
      const { error: erroStorage } = await db.storage.from('materiais').remove(arquivos.map((a) => a.caminho as string))
      if (erroStorage) console.error(erroStorage)
    }
    return { ok: 'Aluno excluído.', irPara: '/alunos' }
  })
}

// ---------------------------------------------------------------- Vínculos (curso do aluno)
export async function adicionarVinculo(form: FormData) {
  return executar(s.vinculoSchema, form, async ({ aluno_id, ...dados }, db) => {
    const erro = await criarVinculo(db, aluno_id, dados)
    return erro ?? { ok: 'Curso adicionado e parcelas geradas.' }
  })
}

export async function editarVinculo(form: FormData) {
  return executar(s.editarVinculoSchema, form, ({ id, total_aulas }, db) =>
    concluir(db.from('vinculos').update({ total_aulas }).eq('id', id), 'Número de aulas atualizado.'),
  )
}

export async function definirInicioDoVinculo(form: FormData) {
  return executar(s.inicioDoVinculoSchema, form, ({ id, data_inicio }, db) =>
    // o banco gera as parcelas quando a data deixa de ser vazia
    concluir(db.from('vinculos').update({ data_inicio }).eq('id', id), 'Data definida e parcelas geradas.'),
  )
}

export async function removerVinculo(form: FormData) {
  return executar(s.idSchema, form, ({ id }, db) =>
    concluir(db.from('vinculos').delete().eq('id', id), 'Curso removido do aluno.'),
  )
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
  return executar(s.aulaSchema, form, async (dados, db) => {
    const vinculo = await db.from('vinculos').select('aluno_id').eq('id', dados.vinculo_id).single()
    if (vinculo.error) return falha(vinculo.error)
    return concluir(db.from('aulas').insert({ ...dados, aluno_id: vinculo.data.aluno_id }), 'Aula criada.')
  })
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
  return executar(s.loteSchema, form, async ({ vinculo_id, dia, inicio, horario }, db) => {
    const vinculo = await db
      .from('vinculos')
      .select('aluno_id, data_inicio, total_aulas, alunos(duracao_min)')
      .eq('id', vinculo_id)
      .single()
    if (vinculo.error) return falha(vinculo.error)

    // canceladas não contam para o total do plano
    const aulas = await db.from('aulas').select('data').eq('vinculo_id', vinculo_id).neq('status', 'cancelada')
    if (aulas.error) return falha(aulas.error)

    const plano = planejarLote({
      alunoId: vinculo.data.aluno_id,
      vinculoId: vinculo_id,
      duracaoMin: (vinculo.data.alunos as unknown as { duracao_min: number } | null)?.duracao_min ?? 90,
      horario,
      dia,
      inicio,
      inicioDoCurso: vinculo.data.data_inicio as string | null,
      faltam: vinculo.data.total_aulas - aulas.data.length,
      ocupadas: new Set(aulas.data.map((a) => a.data)),
    })
    if ('erro' in plano) return { erro: plano.erro }
    return concluir(db.from('aulas').insert(plano.aulas), `${plano.aulas.length} aula(s) agendada(s).`)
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

// ---------------------------------------------------------------- Cursos e plano de aulas
export async function criarCurso(form: FormData) {
  return executar(s.cursoSchema, form, async (dados, db) => {
    const { data, error } = await db.from('cursos').insert(dados).select('id').single()
    return error ? falha(error) : { ok: 'Curso criado.', irPara: `/cursos/${data.id}` }
  })
}

export async function editarCurso(form: FormData) {
  return executar(s.editarCursoSchema, form, ({ id, ...dados }, db) =>
    concluir(db.from('cursos').update(dados).eq('id', id), 'Curso atualizado.'),
  )
}

export async function alternarCurso(form: FormData) {
  return executar(s.ativoCursoSchema, form, ({ id, ativo }, db) =>
    concluir(db.from('cursos').update({ ativo }).eq('id', id), ativo ? 'Curso ativado.' : 'Curso desativado.'),
  )
}

export async function excluirCurso(form: FormData) {
  return executar(s.idSchema, form, async ({ id }, db) => {
    const { count, error } = await db.from('vinculos').select('id', { count: 'exact', head: true }).eq('curso_id', id)
    if (error) return falha(error)
    if (count) return { erro: 'Este curso já tem alunos. Desative-o em vez de excluir.' }
    const r = await concluir(db.from('cursos').delete().eq('id', id), 'Curso excluído.')
    return r.ok ? { ...r, irPara: '/cursos' } : r
  })
}

// Plano base: "novos" mexe só no modelo; "todos" também nas cópias dos alunos que já receberam o plano
// (sobrescreve o que foi editado naquela aula; alunos sem cópia do plano não ganham nada).
export async function criarAulaModelo(form: FormData) {
  return executar(s.aulaModeloSchema, form, async ({ propagar, ...dados }, db) => {
    const nova = await db.from('curso_aulas').insert(dados).select('id').single()
    if (nova.error) return falha(nova.error)
    if (propagar !== 'todos') return { ok: 'Aula-modelo adicionada (vale para novos alunos).' }

    const { curso_id, ...aula } = dados
    const vinculos = await db.from('vinculos').select('id, aluno_id, plano_aulas(count)').eq('curso_id', curso_id)
    if (vinculos.error) return falha(vinculos.error)
    const comPlano = (vinculos.data as unknown as { id: string; aluno_id: string; plano_aulas: { count: number }[] }[]).filter(
      (v) => v.plano_aulas[0]?.count > 0,
    )
    if (comPlano.length) {
      const { error } = await db
        .from('plano_aulas')
        .insert(comPlano.map((v) => ({ ...aula, modelo_id: nova.data.id, aluno_id: v.aluno_id, vinculo_id: v.id })))
      if (error) return falha(error)
    }
    return { ok: `Aula-modelo adicionada e copiada para ${comPlano.length} aluno(s).` }
  })
}

export async function editarAulaModelo(form: FormData) {
  return executar(s.editarAulaModeloSchema, form, async ({ id, propagar, ...dados }, db) => {
    const r = await concluir(db.from('curso_aulas').update(dados).eq('id', id), 'Aula-modelo atualizada (vale para novos alunos).')
    if (!r.ok || propagar !== 'todos') return r
    const copias = await db.from('plano_aulas').update(dados).eq('modelo_id', id).select('id')
    return copias.error ? falha(copias.error) : { ok: `Aula-modelo atualizada e ${copias.data.length} cópia(s) de alunos também.` }
  })
}

export async function excluirAulaModelo(form: FormData) {
  return executar(s.excluirAulaModeloSchema, form, async ({ id, propagar }, db) => {
    if (propagar === 'todos') {
      const { error } = await db.from('plano_aulas').delete().eq('modelo_id', id)
      if (error) return falha(error)
    } // sem isso, as cópias dos alunos ficam, só perdem a ligação com o modelo
    return concluir(db.from('curso_aulas').delete().eq('id', id), 'Aula-modelo excluída.')
  })
}

export async function copiarPlano(form: FormData) {
  return executar(s.copiarPlanoSchema, form, async ({ vinculo_id }, db) => {
    const vinculo = await db.from('vinculos').select('aluno_id, curso_id').eq('id', vinculo_id).single()
    if (vinculo.error) return falha(vinculo.error)
    if (!vinculo.data.curso_id) return { erro: 'Este plano não tem curso, então não há modelo para copiar.' }
    const { count } = await db.from('plano_aulas').select('id', { count: 'exact', head: true }).eq('vinculo_id', vinculo_id)
    if (count) return { erro: 'O plano deste aluno já tem aulas. Edite-as ou exclua-as antes de copiar de novo.' }
    return (await copiarModelo(db, vinculo.data.aluno_id, vinculo_id, vinculo.data.curso_id)) ?? { ok: 'Plano copiado do modelo do curso.' }
  })
}

export async function criarAulaDoPlano(form: FormData) {
  return executar(s.planoAulaSchema, form, async (dados, db) => {
    const vinculo = await db.from('vinculos').select('aluno_id').eq('id', dados.vinculo_id).single()
    if (vinculo.error) return falha(vinculo.error)
    return concluir(db.from('plano_aulas').insert({ ...dados, aluno_id: vinculo.data.aluno_id }), 'Aula adicionada ao plano.')
  })
}

export async function editarAulaDoPlano(form: FormData) {
  return executar(s.editarAulaDoPlanoSchema, form, ({ id, ...dados }, db) =>
    concluir(db.from('plano_aulas').update(dados).eq('id', id), 'Aula do plano atualizada.'),
  )
}

export async function excluirAulaDoPlano(form: FormData) {
  return executar(s.idSchema, form, ({ id }, db) =>
    concluir(db.from('plano_aulas').delete().eq('id', id), 'Aula removida do plano.'),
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

export async function criarLink(form: FormData) {
  return executar(s.linkSchema, form, (dados, db) =>
    concluir(db.from('materiais').insert({ ...dados, tipo: 'link' }), 'Link salvo.'),
  )
}

export async function criarNota(form: FormData) {
  return executar(s.notaSchema, form, (dados, db) =>
    concluir(db.from('materiais').insert({ ...dados, tipo: 'nota' }), 'Nota salva.'),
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
    if (data.caminho) {
      const { error: erroStorage } = await db.storage.from('materiais').remove([data.caminho])
      if (erroStorage) console.error(erroStorage)
    }
    return { ok: 'Material excluído.' }
  })
}
