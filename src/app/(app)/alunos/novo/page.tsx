import Link from 'next/link'
import { CamposAluno } from '@/components/CamposAluno'
import { CamposVinculo, type CursoOpcao } from '@/components/CamposVinculo'
import { Formulario } from '@/components/Formulario'
import { criarAluno } from '@/lib/acoes'
import { hoje } from '@/lib/regras'
import { criarCliente, exigir } from '@/lib/supabase/server'

export default async function NovoAluno() {
  const db = await criarCliente()
  const cursos = exigir<CursoOpcao[]>(
    await db.from('cursos').select('id, nome, duracao_aulas, valor_total, parcelas').eq('ativo', true).order('ordem').order('nome'),
  )
  return (
    <>
      <h1 className="text-2xl font-bold">Novo aluno</h1>
      <Formulario acao={criarAluno} className="card grid gap-3 sm:grid-cols-2">
        <CamposAluno />
        <h2 className="mt-2 font-semibold sm:col-span-2">Curso e plano de pagamento</h2>
        <CamposVinculo cursos={cursos} dataInicio={hoje()} opcional />
        <div className="flex gap-2 sm:col-span-2">
          <button className="btn">Cadastrar</button>
          <Link href="/alunos" className="btn-secundario">
            Cancelar
          </Link>
        </div>
      </Formulario>
    </>
  )
}
