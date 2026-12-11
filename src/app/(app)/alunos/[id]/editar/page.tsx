import Link from 'next/link'
import { CamposAluno } from '@/components/CamposAluno'
import { Formulario } from '@/components/Formulario'
import { editarAluno } from '@/lib/acoes'
import { carregarFicha } from '../carregar'

export default async function EditarAluno({ params }: { params: Promise<{ id: string }> }) {
  const { aluno } = await carregarFicha((await params).id)
  return (
    <>
      <h1 className="text-2xl font-bold">Editar aluno</h1>
      <Formulario acao={editarAluno} className="card grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="id" value={aluno.id} />
        <CamposAluno aluno={aluno} />
        <p className="text-sm text-slate-500 sm:col-span-2">
          Cursos, valores e número de aulas ficam na ficha do aluno. Para ajustar cobranças, edite as parcelas.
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
