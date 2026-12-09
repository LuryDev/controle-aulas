import Link from 'next/link'
import { Progresso, Selo, Vazio } from '@/components/ui'
import { moeda, termoDeBusca } from '@/lib/regras'
import { criarCliente, exigir } from '@/lib/supabase/server'
import type { Aluno } from '@/lib/tipos'

export default async function Alunos({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const { q = '', status = 'ativo' } = await searchParams
  const db = await criarCliente()
  let consulta = db.from('alunos').select('*, aulas(count)').eq('aulas.status', 'dada').order('nome')
  if (q.trim()) consulta = consulta.ilike('nome', termoDeBusca(q.trim()))
  if (status === 'ativo' || status === 'encerrado') consulta = consulta.eq('status', status)
  const alunos = exigir<(Aluno & { aulas: { count: number }[] })[]>(await consulta)

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Alunos</h1>
        <Link href="/alunos/novo" className="btn">
          Novo aluno
        </Link>
      </div>

      <form className="flex flex-col gap-2 sm:flex-row">
        <input name="q" defaultValue={q} placeholder="Buscar por nome" aria-label="Buscar por nome" className="input sm:flex-1" />
        <select name="status" defaultValue={status} aria-label="Filtrar por status" className="input sm:w-44">
          <option value="ativo">Ativos</option>
          <option value="encerrado">Encerrados</option>
          <option value="todos">Todos</option>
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
                <p className="text-sm text-slate-600">
                  {moeda(a.valor_mensal)}/mês{a.telefone && ` · ${a.telefone}`}
                </p>
                <Progresso dadas={a.aulas[0]?.count ?? 0} total={a.total_aulas} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
