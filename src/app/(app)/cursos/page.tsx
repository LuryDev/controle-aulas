import Link from 'next/link'
import { CamposCurso, FaixaCurso } from '@/components/Curso'
import { Formulario } from '@/components/Formulario'
import { Expansivel, Selo, SeloCurso, Vazio } from '@/components/ui'
import { criarCurso } from '@/lib/acoes'
import { faixa, formatarHoras, moeda } from '@/lib/regras'
import { criarCliente, exigir } from '@/lib/supabase/server'
import type { Curso } from '@/lib/tipos'

export default async function Cursos({ searchParams }: { searchParams: Promise<{ inativos?: string }> }) {
  const { inativos } = await searchParams
  const db = await criarCliente()
  const cursos = exigir<(Curso & { vinculos: { count: number }[] })[]>(
    await db.from('cursos').select('*, vinculos(count)').order('ordem').order('nome'),
  )
  const ativos = cursos.filter((c) => c.ativo)
  const lista = inativos ? cursos : ativos

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Cursos</h1>
        <Link href={inativos ? '/cursos' : '/cursos?inativos=1'} className="link text-sm">
          {inativos ? 'Ocultar inativos' : `Mostrar inativos (${cursos.length - ativos.length})`}
        </Link>
      </div>

      {ativos.length > 0 && (
        <section className="card grid gap-2 text-sm sm:grid-cols-3" aria-label="Faixa do catálogo">
          <p>
            <span className="block text-xs text-slate-500">Carga horária</span>
            <strong>{faixa(ativos.map((c) => c.horas_totais), formatarHoras)}</strong>
          </p>
          <p>
            <span className="block text-xs text-slate-500">Preço do curso</span>
            <strong>{faixa(ativos.map((c) => c.valor_total), moeda)}</strong>
          </p>
          <p>
            <span className="block text-xs text-slate-500">Valor por hora</span>
            <strong>{faixa(ativos.map((c) => c.valor_hora), moeda)}</strong>
          </p>
        </section>
      )}

      <Expansivel titulo="Novo curso" botao="btn">
        <Formulario acao={criarCurso} className="grid gap-3 sm:grid-cols-2">
          <CamposCurso />
          <button className="btn sm:col-span-2 sm:justify-self-start">Criar curso</button>
        </Formulario>
      </Expansivel>

      {lista.length === 0 ? (
        <Vazio>Nenhum curso cadastrado.</Vazio>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {lista.map((c) => (
            <li key={c.id}>
              <Link href={`/cursos/${c.id}`} className="card block space-y-3 hover:border-teal-400">
                <div className="flex flex-wrap items-center gap-2">
                  <SeloCurso curso={c} />
                  {!c.ativo && <Selo cor="cinza">Inativo</Selo>}
                  <span className="ml-auto text-xs text-slate-500">{c.vinculos[0]?.count ?? 0} aluno(s)</span>
                </div>
                {c.descricao && <p className="text-sm text-slate-600">{c.descricao}</p>}
                <FaixaCurso curso={c} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
