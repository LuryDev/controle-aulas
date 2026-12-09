import Link from 'next/link'
import { SeloAula, Vazio } from '@/components/ui'
import { formatarData, formatarHoras, hoje, limitesDoMes, moeda, nomeDoMes, parcelaAtrasada, somar, somarDias } from '@/lib/regras'
import { criarCliente, exigir } from '@/lib/supabase/server'
import type { Aula, HoraExtra, Parcela } from '@/lib/tipos'

type ParcelaComAluno = Parcela & { alunos: { nome: string; status: string } }

function Indicador({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe?: string }) {
  return (
    <div className="card">
      <p className="text-sm text-slate-500">{rotulo}</p>
      <p className="text-2xl font-bold">{valor}</p>
      {detalhe && <p className="text-xs text-slate-500">{detalhe}</p>}
    </div>
  )
}

export default async function Painel() {
  const agora = hoje()
  const mes = limitesDoMes(agora)
  const db = await criarCliente()
  // shortcut: o PostgREST devolve no máximo 1000 linhas por consulta; somar no banco se passar disso.
  const [respPagas, respPendentes, respAulas, respHoras] = await Promise.all([
    db.from('parcelas').select('valor').eq('status', 'paga').gte('data_pagamento', mes.inicio).lte('data_pagamento', mes.fim),
    db.from('parcelas').select('*, alunos(nome, status)').eq('status', 'pendente').order('vencimento'),
    db
      .from('aulas')
      .select('*, alunos!inner(nome, status)')
      .eq('alunos.status', 'ativo')
      .in('status', ['agendada', 'reposicao'])
      .gte('data', agora)
      .lte('data', somarDias(agora, 7))
      .order('data')
      .order('horario'),
    db
      .from('horas_extras')
      .select('*, alunos(nome)')
      .eq('cobrada', false)
      .gte('data', mes.inicio)
      .lte('data', mes.fim)
      .order('data'),
  ])

  const recebido = somar(exigir<{ valor: number }[]>(respPagas).map((p) => p.valor))
  const pendentes = exigir<ParcelaComAluno[]>(respPendentes)
  const atrasadas = pendentes.filter((p) => parcelaAtrasada(p, agora))
  // parcelas futuras de quem já encerrou não entram na previsão; as vencidas continuam devidas
  const aReceber = pendentes.filter((p) => p.alunos.status === 'ativo' || parcelaAtrasada(p, agora))
  const aulas = exigir<Aula[]>(respAulas)
  const horas = exigir<HoraExtra[]>(respHoras)

  return (
    <>
      <h1 className="text-2xl font-bold">Painel</h1>
      <div className="grid gap-3 sm:grid-cols-3">
        <Indicador rotulo={`Recebido em ${nomeDoMes(agora)}`} valor={moeda(recebido)} />
        <Indicador
          rotulo="A receber (total)"
          valor={moeda(somar(aReceber.map((p) => p.valor)))}
          detalhe={`${moeda(somar(aReceber.filter((p) => p.vencimento >= mes.inicio && p.vencimento <= mes.fim).map((p) => p.valor)))} com vencimento neste mês`}
        />
        <Indicador rotulo="Em atraso" valor={moeda(somar(atrasadas.map((p) => p.valor)))} detalhe={`${atrasadas.length} parcela(s)`} />
      </div>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Parcelas atrasadas</h2>
        {atrasadas.length === 0 ? (
          <Vazio>Nenhuma parcela atrasada.</Vazio>
        ) : (
          <ul className="card divide-y divide-slate-100 !py-1">
            {atrasadas.map((p) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                <Link href={`/alunos/${p.aluno_id}`} className="link">
                  {p.alunos.nome}
                </Link>
                <span>
                  venceu em {formatarData(p.vencimento)} · <strong className="text-red-700">{moeda(p.valor)}</strong>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Aulas nos próximos 7 dias</h2>
        {aulas.length === 0 ? (
          <Vazio>Nenhuma aula agendada.</Vazio>
        ) : (
          <ul className="card divide-y divide-slate-100 !py-1">
            {aulas.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <Link href={`/alunos/${a.aluno_id}?aba=aulas`} className="link">
                  {a.alunos?.nome}
                </Link>
                <span className="flex items-center gap-2">
                  {formatarData(a.data)} às {a.horario.slice(0, 5)} <SeloAula status={a.status} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">
          Horas extras do mês não cobradas — {formatarHoras(somar(horas.map((h) => h.horas)))}
        </h2>
        {horas.length === 0 ? (
          <Vazio>Nada pendente de cobrança neste mês.</Vazio>
        ) : (
          <ul className="card divide-y divide-slate-100 !py-1">
            {horas.map((h) => (
              <li key={h.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                <Link href={`/alunos/${h.aluno_id}?aba=horas`} className="link">
                  {h.alunos?.nome}
                </Link>
                <span>
                  {formatarData(h.data)} · {formatarHoras(h.horas)} · {h.descricao}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
