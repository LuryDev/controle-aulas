import type { Aluno } from '@/lib/tipos'
import { Campo } from './ui'

/** Dados pessoais + o que pode mudar no plano depois de criado. */
export function CamposAluno({ aluno }: { aluno?: Aluno }) {
  return (
    <>
      <Campo rotulo="Nome" className="sm:col-span-2">
        <input name="nome" required maxLength={120} defaultValue={aluno?.nome} className="input" />
      </Campo>
      <Campo rotulo="Telefone">
        <input name="telefone" type="tel" defaultValue={aluno?.telefone ?? ''} className="input" />
      </Campo>
      <Campo rotulo="E-mail">
        <input name="email" type="email" defaultValue={aluno?.email ?? ''} className="input" />
      </Campo>
      <Campo rotulo="Observações" className="sm:col-span-2">
        <textarea name="observacoes" rows={3} defaultValue={aluno?.observacoes ?? ''} className="input" />
      </Campo>
      <Campo rotulo="Duração padrão da aula (min)">
        <input name="duracao_min" type="number" min={15} max={480} required defaultValue={aluno?.duracao_min ?? 90} className="input" />
      </Campo>
    </>
  )
}
