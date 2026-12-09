import Link from 'next/link'
import { CamposAluno } from '@/components/CamposAluno'
import { CamposPlano } from '@/components/CamposPlano'
import { Formulario } from '@/components/Formulario'
import { criarAluno } from '@/lib/acoes'
import { hoje } from '@/lib/regras'

export default function NovoAluno() {
  return (
    <>
      <h1 className="text-2xl font-bold">Novo aluno</h1>
      <Formulario acao={criarAluno} className="card grid gap-3 sm:grid-cols-2">
        <CamposAluno />
        <h2 className="mt-2 font-semibold sm:col-span-2">Plano</h2>
        <CamposPlano dataInicio={hoje()} />
        <p className="text-sm text-slate-500 sm:col-span-2">
          Uma parcela por mês será gerada automaticamente. Valor e vencimento podem ser ajustados depois em cada parcela.
        </p>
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
