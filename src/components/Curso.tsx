import { formatarHoras, moeda } from '@/lib/regras'
import { CORES_CURSO } from '@/lib/schemas'
import type { Curso } from '@/lib/tipos'
import { Campo } from './ui'

/** Faixa visual com carga horária, preço e valor por hora. */
export function FaixaCurso({ curso }: { curso: Curso }) {
  const itens = [
    ['Carga', `${formatarHoras(curso.horas_totais)} · ${curso.duracao_aulas} aulas`],
    ['Preço', `${moeda(curso.valor_total)} (${curso.parcelas}× ${moeda(curso.valor_parcela)})`],
    ['Valor/hora', moeda(curso.valor_hora)],
  ]
  return (
    <dl className="grid grid-cols-3 divide-x divide-slate-200 rounded-lg border border-slate-200 bg-slate-50 text-center">
      {itens.map(([nome, valor]) => (
        <div key={nome} className="px-1 py-2">
          <dt className="text-[11px] tracking-wide text-slate-500 uppercase">{nome}</dt>
          <dd className="text-xs font-semibold sm:text-sm">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}

export function CamposCurso({ curso }: { curso?: Curso }) {
  return (
    <>
      <Campo rotulo="Nome" className="sm:col-span-2">
        <input name="nome" required maxLength={120} defaultValue={curso?.nome} className="input" />
      </Campo>
      <Campo rotulo="Descrição curta" className="sm:col-span-2">
        <input name="descricao" maxLength={2000} defaultValue={curso?.descricao ?? ''} className="input" />
      </Campo>
      <Campo rotulo="Duração (aulas)">
        <input name="duracao_aulas" type="number" min={1} max={500} required defaultValue={curso?.duracao_aulas} className="input" />
      </Campo>
      <Campo rotulo="Horas totais">
        <input name="horas_totais" type="number" step="0.5" min="0.5" required defaultValue={curso?.horas_totais} className="input" />
      </Campo>
      <Campo rotulo="Valor total (R$)">
        <input name="valor_total" type="number" step="0.01" min="0.01" required defaultValue={curso?.valor_total} className="input" />
      </Campo>
      <Campo rotulo="Parcelas">
        <input name="parcelas" type="number" min={1} max={60} required defaultValue={curso?.parcelas ?? 2} className="input" />
      </Campo>
      <Campo rotulo="Cor do selo">
        <select name="cor" defaultValue={curso?.cor ?? 'creme'} className="input">
          {Object.entries(CORES_CURSO).map(([valor, nome]) => (
            <option key={valor} value={valor}>
              {nome}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Ordem na lista">
        <input name="ordem" type="number" min={0} max={9999} required defaultValue={curso?.ordem ?? 0} className="input" />
      </Campo>
    </>
  )
}
