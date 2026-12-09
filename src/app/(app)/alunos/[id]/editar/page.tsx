import Link from 'next/link'
import { CamposAluno } from '@/components/CamposAluno'
import { Formulario } from '@/components/Formulario'
import { Campo } from '@/components/ui'
import { editarAluno } from '@/lib/acoes'
import { carregarAluno } from '../carregar'

export default async function EditarAluno({ params }: { params: Promise<{ id: string }> }) {
  const { aluno } = await carregarAluno((await params).id)
  return (
    <>
      <h1 className="text-2xl font-bold">Editar aluno</h1>
      <Formulario acao={editarAluno} className="card grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="id" value={aluno.id} />
        <CamposAluno aluno={aluno} />
        <Campo rotulo="Total de aulas do pacote">
          <input name="total_aulas" type="number" min={1} max={500} required defaultValue={aluno.total_aulas} className="input" />
        </Campo>
        <p className="text-sm text-slate-500 sm:col-span-2">
          Valor, meses e data de início ficam fixos depois do cadastro. Para ajustar cobranças, edite as parcelas.
        </p>
        <div className="flex gap-2 sm:col-span-2">
          <button className="btn">Salvar</button>
          <Link href={`/alunos/${aluno.id}`} className="btn-secundario">
            Voltar
          </Link>
        </div>
      </Formulario>
    </>
  )
}
