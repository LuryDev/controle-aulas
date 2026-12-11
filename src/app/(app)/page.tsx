import Link from 'next/link'
import { GraficoMensal } from '@/components/Grafico'
import { SeloAula, SeloCurso, Vazio } from '@/components/ui'
import {
  DIAS,
  diaDaSemana,
  formatarData,
  formatarHoras,
  hoje,
  inicioDaSemana,
  limitesDoMes,
  moeda,
  nomeDoMes,
  parcelaAtrasada,
  serieMensal,
  somar,
  somarDias,
  somarMeses,
} from '@/lib/regras'
import { criarCliente, exigir } from '@/lib/supabase/server'
import type { Aula, CorCurso, HoraExtra, Parcela } from '@/lib/tipos'

type ParcelaComAluno = Parcela & { alunos: { nome: string; status: string } }
type AulaDoPainel = Aula & { vinculos: { cursos: { nome: string; cor: CorCurso } | null } }

function Indicador({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe?: string }) {
  return (
    <div className="card">
      <p className="text-sm text-slate-500">{rotulo}</p>
      <p className="text-2xl font-bold">{valor}</p>
      {detalhe && <p className="text-xs text-slate-500">{detalhe}</p>}
    </div>
  )
}

const Lista = ({ children }: { children: React.ReactNode }) => (
  <ul className="card divide-y divide-slate-100 !py-1">{children}</ul>
)

function LinhaDeAula({ a }: { a: AulaDoPainel }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
      <span>
        <Link href={`/alunos/${a.aluno_id}?aba=aulas`} className="link">
          {a.alunos?.nome}
        </Link>{' '}
        <SeloCurso curso={a.vinculos.cursos} />
      </span>
      <span className="flex items-center gap-2">
        {DIAS[diaDaSemana(a.data)].slice(0, 3)}, {formatarData(a.data).slice(0, 5)} às {a.horario.slice(0, 5)} <SeloAula status={a.status} />
      </span>
    </li>
  )
}

export default async function Painel({ searchParams }: { searchParams: Promise<{ curso?: string }> }) {
  const { curso = '' } = await searchParams
  const agora = hoje()
  const mes = limitesDoMes(agora)
  const semana = inicioDaSemana(agora)
  const primeiroMes = somarMeses(agora.slice(0, 7), -6) // janela de 12 meses: 6 para trás, o atual e 5 à frente
  const db = await criarCliente()

  // Filtro por curso: junção "inner" só quando há curso escolhido (senão o PostgREST faria trabalho à toa).
  const j = curso ? '!inner' : ''
  const noCurso = <T,>(consulta: T, coluna = 'vinculos.curso_id') => (curso ? (consulta as any).eq(coluna, curso) : consulta) as T

  // shortcut: o PostgREST devolve no máximo 1000 linhas por consulta; somar no banco se passar disso.
  const [pagas, pendentes, daSemana, proximas, horas, porCurso, cursos] = await Promise.all([
    noCurso(
      db.from('parcelas').select(`valor, data_pagamento, vinculos${j}(curso_id)`).eq('status', 'paga').gte('data_pagamento', `${primeiroMes}-01`),
    ),
    noCurso(
      db.from('parcelas').select(`id, aluno_id, valor, vencimento, status, alunos(nome, status), vinculos${j}(curso_id)`).eq('status', 'pendente').order('vencimento'),
    ),
    noCurso(
      db
        .from('aulas')
        .select(`id, aluno_id, data, horario, status, alunos!inner(nome, status), vinculos${j}(curso_id, cursos(nome, cor))`)
        .eq('alunos.status', 'ativo')
        .neq('status', 'cancelada')
        .gte('data', semana)
        .lte('data', somarDias(semana, 6))
        .order('data')
        .order('horario'),
    ),
    noCurso(
      db
        .from('aulas')
        .select(`id, aluno_id, data, horario, status, alunos!inner(nome, status), vinculos${j}(curso_id, cursos(nome, cor))`)
        .eq('alunos.status', 'ativo')
        .in('status', ['agendada', 'reposicao'])
        .gt('data', somarDias(semana, 6))
        .order('data')
        .order('horario')
        .limit(6),
    ),
    noCurso(
      db
        .from('horas_extras')
        .select(`id, aluno_id, data, horas, descricao, alunos!inner(nome${curso ? ', vinculos!inner(curso_id)' : ''})`)
        .eq('cobrada', false)
        .order('data')
        .limit(100),
      'alunos.vinculos.curso_id',
    ),
    db.from('vinculos').select('curso_id, alunos!inner(status)').eq('alunos.status', 'ativo'),
    db.from('cursos').select('id, nome, cor, ativo').order('ordem').order('nome'),
  ])

  const pagasLista = exigir<{ valor: number; data_pagamento: string }[]>(pagas)
  const pendentesLista = exigir<ParcelaComAluno[]>(pendentes)
  const atrasadas = pendentesLista.filter((p) => parcelaAtrasada(p, agora))
  // parcelas futuras de quem já encerrou não entram na previsão; as vencidas continuam devidas
  const aReceber = pendentesLista.filter((p) => p.alunos.status === 'ativo' || parcelaAtrasada(p, agora))
  const recebido = somar(pagasLista.filter((p) => p.data_pagamento >= mes.inicio && p.data_pagamento <= mes.fim).map((p) => p.valor))
  const meses = serieMensal(primeiroMes, 12, pagasLista, aReceber)
  const horasLista = exigir<(HoraExtra & { alunos: { nome: string } })[]>(horas)
  const catalogo = exigir<{ id: string; nome: string; cor: CorCurso; ativo: boolean }[]>(cursos)
  const ativosPorCurso = Object.groupBy(exigir<{ curso_id: string | null }[]>(porCurso), (v) => v.curso_id ?? 'sem')
  const linhasDeCurso = [
    ...catalogo.filter((c) => c.ativo || ativosPorCurso[c.id]).map((c) => ({ id: c.id, curso: c, qtd: ativosPorCurso[c.id]?.length ?? 0 })),
    ...(ativosPorCurso.sem ? [{ id: 'sem', curso: null, qtd: ativosPorCurso.sem.length }] : []),
  ]

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Painel</h1>
        <form className="flex gap-2">
          <select name="curso" defaultValue={curso} aria-label="Filtrar por curso" className="input w-56">
            <option value="">Todos os cursos</option>
            {catalogo.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
          <button className="btn-secundario">Filtrar</button>
        </form>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Indicador rotulo={`Recebido em ${nomeDoMes(agora)}`} valor={moeda(recebido)} />
        <Indicador
          rotulo="A receber (total)"
          valor={moeda(somar(aReceber.map((p) => p.valor)))}
          detalhe={`${moeda(somar(aReceber.filter((p) => p.vencimento >= mes.inicio && p.vencimento <= mes.fim).map((p) => p.valor)))} com vencimento neste mês`}
        />
        <Indicador rotulo="Em atraso" valor={moeda(somar(atrasadas.map((p) => p.valor)))} detalhe={`${atrasadas.length} parcela(s)`} />
      </div>

      <GraficoMensal meses={meses} atual={agora.slice(0, 7)} />

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Aulas desta semana</h2>
        {exigir<AulaDoPainel[]>(daSemana).length === 0 ? (
          <Vazio>Nenhuma aula nesta semana.</Vazio>
        ) : (
          <Lista>
            {exigir<AulaDoPainel[]>(daSemana).map((a) => (
              <LinhaDeAula key={a.id} a={a} />
            ))}
          </Lista>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Próximas aulas</h2>
        {exigir<AulaDoPainel[]>(proximas).length === 0 ? (
          <Vazio>Nenhuma aula agendada depois desta semana.</Vazio>
        ) : (
          <Lista>
            {exigir<AulaDoPainel[]>(proximas).map((a) => (
              <LinhaDeAula key={a.id} a={a} />
            ))}
          </Lista>
        )}
      </section>

      {!curso && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Alunos ativos por curso</h2>
          {linhasDeCurso.length === 0 ? (
            <Vazio>Nenhum aluno ativo.</Vazio>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {linhasDeCurso.map((l) => (
                <li key={l.id}>
                  <Link href={l.id === 'sem' ? '/alunos' : `/alunos?curso=${l.id}`} className="card flex items-center justify-between gap-2 hover:border-teal-400">
                    <SeloCurso curso={l.curso} />
                    <strong className="text-lg">{l.qtd}</strong>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Horas extras não cobradas — {formatarHoras(somar(horasLista.map((h) => h.horas)))}</h2>
        {horasLista.length === 0 ? (
          <Vazio>Nada pendente de cobrança.</Vazio>
        ) : (
          <Lista>
            {horasLista.map((h) => (
              <li key={h.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                <Link href={`/alunos/${h.aluno_id}?aba=horas`} className="link">
                  {h.alunos.nome}
                </Link>
                <span>
                  {formatarData(h.data)} · {formatarHoras(h.horas)} · {h.descricao}
                </span>
              </li>
            ))}
          </Lista>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Parcelas atrasadas</h2>
        {atrasadas.length === 0 ? (
          <Vazio>Nenhuma parcela atrasada.</Vazio>
        ) : (
          <Lista>
            {atrasadas.map((p) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                <Link href={`/alunos/${p.aluno_id}`} className="link">
                  {p.alunos.nome}
                </Link>
                <span>
                  venceu em {formatarData(p.vencimento)} · <strong className="text-red-700 dark:text-red-400">{moeda(p.valor)}</strong>
                </span>
              </li>
            ))}
          </Lista>
        )}
      </section>
    </>
  )
}
