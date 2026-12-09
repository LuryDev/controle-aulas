'use client'

import { useState } from 'react'
import { Campo } from './ui'

// O total de aulas acompanha "meses × 4" (uma por semana) até ser digitado à mão.
export function CamposPlano({ dataInicio }: { dataInicio: string }) {
  const [meses, setMeses] = useState('6')
  const [total, setTotal] = useState<string | null>(null)

  return (
    <>
      <Campo rotulo="Valor mensal (R$)">
        <input name="valor_mensal" type="number" step="0.01" min="0.01" required inputMode="decimal" className="input" />
      </Campo>
      <Campo rotulo="Quantidade de meses">
        <input name="quantidade_meses" type="number" min={1} max={60} required value={meses} onChange={(e) => setMeses(e.target.value)} className="input" />
      </Campo>
      <Campo rotulo="Data de início (1º vencimento)">
        <input name="data_inicio" type="date" required defaultValue={dataInicio} className="input" />
      </Campo>
      <Campo rotulo="Total de aulas do pacote">
        <input name="total_aulas" type="number" min={1} max={500} required value={total ?? String(Number(meses) * 4 || '')} onChange={(e) => setTotal(e.target.value)} className="input" />
      </Campo>
    </>
  )
}
