'use client'

import { useState } from 'react'
import { moeda } from '@/lib/regras'
import type { Curso } from '@/lib/tipos'
import { Campo } from './ui'

export type CursoOpcao = Pick<Curso, 'id' | 'nome' | 'duracao_aulas' | 'valor_total' | 'parcelas'>

/** Curso do aluno. Escolher um curso do catálogo preenche valor, parcelas e aulas, que continuam editáveis. */
export function CamposVinculo({ cursos, dataInicio, opcional }: { cursos: CursoOpcao[]; dataInicio: string; opcional?: boolean }) {
  const [semPlano, setSemPlano] = useState(false)
  const [cursoId, setCursoId] = useState('')
  const [valor, setValor] = useState('')
  const [parcelas, setParcelas] = useState('1')
  const [aulas, setAulas] = useState('8')
  const [inicio, setInicio] = useState(dataInicio)

  function escolher(id: string) {
    setCursoId(id)
    const c = cursos.find((c) => c.id === id)
    if (!c) return
    setValor(String(c.valor_total))
    setParcelas(String(c.parcelas))
    setAulas(String(c.duracao_aulas))
  }
  const porParcela = Number(valor) / Number(parcelas)

  return (
    <>
      {opcional && (
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="sem_plano" checked={semPlano} onChange={(e) => setSemPlano(e.target.checked)} /> Cadastrar só o aluno, sem
          curso, parcelas nem aulas por enquanto
        </label>
      )}
      {!semPlano && (
        <>
      <Campo rotulo="Curso" className="sm:col-span-2">
        <select name="curso_id" value={cursoId} onChange={(e) => escolher(e.target.value)} className="input">
          <option value="">Sem curso do catálogo (plano personalizado)</option>
          {cursos.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Valor combinado (R$)">
        <input name="valor_total" type="number" step="0.01" min="0.01" required inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} className="input" />
      </Campo>
      <Campo rotulo="Número de parcelas">
        <input name="num_parcelas" type="number" min={1} max={60} required value={parcelas} onChange={(e) => setParcelas(e.target.value)} className="input" />
      </Campo>
      <Campo rotulo="Data de início (1º vencimento) — pode ficar vazia">
        <input name="data_inicio" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} className="input" />
      </Campo>
      <Campo rotulo="Número de aulas">
        <input name="total_aulas" type="number" min={1} max={500} required value={aulas} onChange={(e) => setAulas(e.target.value)} className="input" />
      </Campo>
      {!inicio ? (
        <p className="text-sm text-amber-700 sm:col-span-2 dark:text-amber-300">
          Sem data de início, nenhuma parcela é gerada agora. Defina a data na ficha do aluno quando souber.
        </p>
      ) : (
        Number.isFinite(porParcela) &&
        porParcela > 0 && (
          <p className="text-sm text-slate-500 sm:col-span-2">
            Cerca de {moeda(porParcela)} por parcela, uma por mês. Valor e vencimento podem ser ajustados depois em cada parcela.
          </p>
        )
      )}
      {cursoId && (
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="copiar_plano" defaultChecked /> Copiar o plano de aulas do curso para este aluno (pode ser editado sem mexer no modelo)
        </label>
      )}
        </>
      )}
    </>
  )
}
