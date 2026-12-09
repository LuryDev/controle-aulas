import { formatarData } from '@/lib/regras'
import type { Aula, Pasta } from '@/lib/tipos'
import { Campo } from './ui'

export type Opcoes = { pastas: Pasta[]; aulas: Pick<Aula, 'id' | 'data' | 'horario'>[] }

/** Selects de pasta e aula, sempre só com itens do próprio aluno. */
export function OpcoesDeMaterial({ pastas, aulas, pastaId, aulaId }: Opcoes & { pastaId?: string | null; aulaId?: string | null }) {
  return (
    <>
      <Campo rotulo="Pasta">
        <select name="pasta_id" defaultValue={pastaId ?? ''} className="input">
          <option value="">Raiz (sem pasta)</option>
          {pastas.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Vincular a uma aula">
        <select name="aula_id" defaultValue={aulaId ?? ''} className="input">
          <option value="">Nenhuma</option>
          {aulas.map((a) => (
            <option key={a.id} value={a.id}>
              {formatarData(a.data)} às {a.horario.slice(0, 5)}
            </option>
          ))}
        </select>
      </Campo>
    </>
  )
}
