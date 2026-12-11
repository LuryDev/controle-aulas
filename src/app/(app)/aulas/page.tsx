import Link from 'next/link'
import { z } from 'zod'
import { ItemAula, NovaAula } from '@/components/Aulas'
import { SeloAula, Vazio } from '@/components/ui'
import { DIAS, diaDaSemana, formatarData, hoje, inicioDaSemana, somarDias } from '@/lib/regras'
import { criarCliente, exigir } from '@/lib/supabase/server'
import type { Aula } from '@/lib/tipos'

export default async function Agenda({
  searchParams,
}: {
  searchParams: Promise<{ ver?: string; dia?: string; periodo?: string }>
}) {
  const { ver = 'lista', dia, periodo = 'proximas' } = await searchParams
  const agora = hoje()
  const semana = inicioDaSemana(z.iso.date().safeParse(dia).data ?? agora)
  const calendario = ver === 'semana'
  const anteriores = periodo === 'anteriores'

  const db = await criarCliente()
  let consulta = db.from('aulas').select('*, alunos(nome), materiais(id, titulo, tipo, url), vinculos(cursos(nome, cor))')
  if (calendario) consulta = consulta.gte('data', semana).lte('data', somarDias(semana, 6))
  else if (anteriores) consulta = consulta.lt('data', agora)
  else consulta = consulta.gte('data', agora)
  // shortcut: a lista mostra as 100 aulas mais próximas de hoje; paginar se precisar ver além disso.
  const [respAulas, respAlunos] = await Promise.all([
    consulta
      .order('data', { ascending: calendario || !anteriores })
      .order('horario')
      .limit(100),
    // cada curso de cada aluno ativo; "Aluno — Curso" só quando precisa distinguir
    db
      .from('vinculos')
      .select('id, cursos(nome), alunos!inner(nome)')
      .eq('alunos.status', 'ativo')
      .order('nome', { referencedTable: 'alunos' }),
  ])
  const aulas = exigir<Aula[]>(respAulas)
  const vinculos = exigir<{ id: string; cursos: { nome: string } | null; alunos: { nome: string } }[]>(respAlunos).map((v) => ({
    id: v.id,
    rotulo: `${v.alunos.nome} — ${v.cursos?.nome ?? 'Plano personalizado'}`,
  }))
  const aba = (ativa: boolean) => `btn-pequeno ${ativa ? 'btn' : 'btn-secundario'}`

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Agenda</h1>
        <div className="flex gap-2">
          <Link href="/aulas" className={aba(!calendario)}>
            Lista
          </Link>
          <Link href="/aulas?ver=semana" className={aba(calendario)}>
            Semana
          </Link>
        </div>
      </div>

      <NovaAula vinculos={vinculos} />

      {calendario ? (
        <>
          <div className="flex items-center justify-between gap-2">
            <Link href={`/aulas?ver=semana&dia=${somarDias(semana, -7)}`} className="btn-secundario btn-pequeno" aria-label="Semana anterior">
              ←
            </Link>
            <p className="text-sm font-semibold">
              {formatarData(semana).slice(0, 5)} a {formatarData(somarDias(semana, 6))}
            </p>
            <Link href={`/aulas?ver=semana&dia=${somarDias(semana, 7)}`} className="btn-secundario btn-pequeno" aria-label="Próxima semana">
              →
            </Link>
          </div>
          {/* no celular os dias empilham; no computador viram colunas */}
          <div className="grid gap-2 lg:grid-cols-7">
            {Array.from({ length: 7 }, (_, i) => somarDias(semana, i)).map((data) => {
              const doDia = aulas.filter((a) => a.data === data)
              return (
                <section key={data} className={`card !p-2 ${data === agora ? 'border-teal-500' : ''}`}>
                  <h2 className="mb-2 text-sm font-semibold">
                    {DIAS[diaDaSemana(data)].slice(0, 3)} {formatarData(data).slice(0, 5)}
                  </h2>
                  {doDia.length === 0 && <p className="text-xs text-slate-400">Livre</p>}
                  <ul className="space-y-2">
                    {doDia.map((a) => (
                      <li key={a.id}>
                        <Link
                          href={`/alunos/${a.aluno_id}?aba=aulas`}
                          className="block rounded-lg bg-slate-100 p-2 text-xs hover:bg-teal-50"
                        >
                          <p className="font-bold">{a.horario.slice(0, 5)}</p>
                          <p className="mb-1 break-words">{a.alunos?.nome}</p>
                          <SeloAula status={a.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
        </>
      ) : (
        <>
          <div className="flex gap-4 text-sm">
            <Link href="/aulas" className={anteriores ? 'link' : 'font-semibold'}>
              De hoje em diante
            </Link>
            <Link href="/aulas?periodo=anteriores" className={anteriores ? 'font-semibold' : 'link'}>
              Anteriores
            </Link>
          </div>
          {aulas.length === 0 ? (
            <Vazio>Nenhuma aula neste período.</Vazio>
          ) : (
            <ul className="space-y-3">
              {aulas.map((a) => (
                <ItemAula key={a.id} aula={a} mostrarAluno mostrarCurso />
              ))}
            </ul>
          )}
        </>
      )}
    </>
  )
}
