import Link from 'next/link'
import { Progresso, Selo, SeloCurso, Vazio } from '@/components/ui'
import { termoDeBusca } from '@/lib/regras'
import { criarCliente, exigir } from '@/lib/supabase/server'
import type { Aluno, Curso, Vinculo } from '@/lib/tipos'

type Linha = Aluno & {
  vinculos: Pick<Vinculo, 'total_aulas' | 'cursos'>[]
  aulas: { count: number }[]
}

export default async function Alunos({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; curso?: string }>
}) {
  const { q = '', status = 'ativo', curso = '' } = await searchParams
  const db = await criarCliente()

  const [cursos, doCurso] = await Promise.all([
    db.from('cursos').select('id, nome').order('ordem').order('nome'),
    curso ? db.from('vinculos').select('aluno_id').eq('curso_id', curso) : null,
  ])
  const opcoes = exigir<Pick<Curso, 'id' | 'nome'>[]>(cursos)

  let consulta = db
    .from('alunos')
    .select('id, nome, telefone, status, vinculos(total_aulas, cursos(nome, cor)), aulas(count)')
    .eq('aulas.status', 'dada')
    .order('nome')
  if (q.trim()) consulta = consulta.ilike('nome', termoDeBusca(q.trim()))
  if (status === 'ativo' || status === 'encerrado') consulta = consulta.eq('status', status)
  if (doCurso) consulta = consulta.in('id', exigir<{ aluno_id: string }[]>(await doCurso).map((v) => v.aluno_id))
  const alunos = exigir<Linha[]>(await consulta)

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Alunos</h1>
        <Link href="/alunos/novo" className="btn">
          Novo aluno
        </Link>
      </div>

      <form className="grid gap-2 sm:grid-cols-[1fr_12rem_14rem_auto]">
        <input name="q" defaultValue={q} placeholder="Buscar por nome" aria-label="Buscar por nome" className="input" />
        <select name="status" defaultValue={status} aria-label="Filtrar por status" className="input">
          <option value="ativo">Ativos</option>
          <option value="encerrado">Encerrados</option>
          <option value="todos">Todos</option>
        </select>
        <select name="curso" defaultValue={curso} aria-label="Filtrar por curso" className="input">
          <option value="">Todos os cursos</option>
          {opcoes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
        <button className="btn-secundario">Filtrar</button>
      </form>

      {alunos.length === 0 ? (
        <Vazio>Nenhum aluno encontrado.</Vazio>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {alunos.map((a) => (
            <li key={a.id}>
              <Link href={`/alunos/${a.id}`} className="card block space-y-2 hover:border-teal-400">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold">{a.nome}</p>
                  <Selo cor={a.status === 'ativo' ? 'verde' : 'cinza'}>{a.status === 'ativo' ? 'Ativo' : 'Encerrado'}</Selo>
                </div>
                <div className="flex flex-wrap gap-1">
                  {a.vinculos.map((v, i) => (
                    <SeloCurso key={i} curso={v.cursos} />
                  ))}
                </div>
                {a.telefone && <p className="text-sm text-slate-600">{a.telefone}</p>}
                {a.vinculos.length > 0 ? (
                  <Progresso dadas={a.aulas[0]?.count ?? 0} total={a.vinculos.reduce((s, v) => s + v.total_aulas, 0)} />
                ) : (
                  <p className="text-sm text-slate-500">Sem curso cadastrado</p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
