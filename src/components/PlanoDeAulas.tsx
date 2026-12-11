import type { Resultado } from '@/lib/acoes'
import type { AulaModelo } from '@/lib/tipos'
import { Formulario } from './Formulario'
import { Campo, Expansivel, Vazio } from './ui'

type Acao = (form: FormData) => Promise<Resultado>

export function CamposAulaPlano({ aula, numero }: { aula?: AulaModelo; numero?: number }) {
  return (
    <>
      <Campo rotulo="Nº da aula">
        <input name="numero" type="number" min={1} max={500} required defaultValue={aula?.numero ?? numero} className="input" />
      </Campo>
      <Campo rotulo="Título" className="sm:col-span-3">
        <input name="titulo" required maxLength={160} defaultValue={aula?.titulo} className="input" />
      </Campo>
      <Campo rotulo="Objetivo" className="sm:col-span-4">
        <textarea name="objetivo" rows={2} defaultValue={aula?.objetivo ?? ''} className="input" />
      </Campo>
      <Campo rotulo="Conteúdo (texto ou markdown)" className="sm:col-span-4">
        <textarea name="conteudo" rows={5} defaultValue={aula?.conteudo ?? ''} className="input font-mono" />
      </Campo>
      <Campo rotulo="Exercício" className="sm:col-span-2">
        <textarea name="exercicio" rows={3} defaultValue={aula?.exercicio ?? ''} className="input" />
      </Campo>
      <Campo rotulo="Tarefa de casa" className="sm:col-span-2">
        <textarea name="tarefa" rows={3} defaultValue={aula?.tarefa ?? ''} className="input" />
      </Campo>
    </>
  )
}

/** Escolha ao mexer no plano base: só novos alunos ou também quem já recebeu a cópia. */
export function Propagar({ className = 'sm:col-span-4' }: { className?: string }) {
  return (
    <Campo rotulo="Aplicar a" className={className}>
      <select name="propagar" defaultValue="novos" className="input">
        <option value="novos">Só para novos alunos</option>
        <option value="todos">Também para alunos que já receberam este plano (sobrescreve a aula deles)</option>
      </select>
    </Campo>
  )
}

const SECOES = [
  ['conteudo', 'Conteúdo'],
  ['exercicio', 'Exercício'],
  ['tarefa', 'Tarefa'],
] as const

/** Lista de aulas de um plano (modelo do curso ou plano do aluno), com editar e excluir. */
export function ListaPlano({
  aulas,
  editar,
  excluir,
  base,
}: {
  aulas: AulaModelo[]
  editar: Acao
  excluir: Acao
  /** plano base do curso: pergunta se a mudança vale também para os alunos atuais */
  base?: boolean
}) {
  if (!aulas.length) return <Vazio>Nenhuma aula no plano ainda.</Vazio>
  return (
    <ul className="space-y-3">
      {aulas.map((a) => (
        <li key={a.id} className="card space-y-2">
          <p className="font-semibold">
            {a.numero}. {a.titulo}
          </p>
          {a.objetivo && <p className="text-sm text-slate-600">{a.objetivo}</p>}
          {SECOES.some(([k]) => a[k]) && (
            <details className="text-sm">
              <summary className="link cursor-pointer">Ver conteúdo, exercício e tarefa</summary>
              <div className="mt-2 space-y-2">
                {SECOES.map(([k, nome]) =>
                  a[k] ? (
                    <div key={k}>
                      <p className="font-medium">{nome}</p>
                      <p className="whitespace-pre-wrap text-slate-600">{a[k]}</p>
                    </div>
                  ) : null,
                )}
              </div>
            </details>
          )}
          <div className="flex flex-wrap items-start gap-2">
            <Expansivel titulo="Editar" botao="btn-secundario btn-pequeno">
              <Formulario key={`${a.numero}${a.titulo}${a.objetivo}${a.conteudo}${a.exercicio}${a.tarefa}`} acao={editar} className="grid gap-3 sm:grid-cols-4">
                <input type="hidden" name="id" value={a.id} />
                <CamposAulaPlano aula={a} />
                {base && <Propagar />}
                <button className="btn sm:col-span-4 sm:justify-self-start">Salvar</button>
              </Formulario>
            </Expansivel>
            <Formulario
              acao={excluir}
              confirmar={base ? 'Excluir esta aula do plano base? Isso não pode ser desfeito.' : 'Excluir esta aula do plano? Isso não pode ser desfeito.'}
              className="flex flex-wrap items-center gap-2"
            >
              <input type="hidden" name="id" value={a.id} />
              {base && (
                <select name="propagar" defaultValue="novos" aria-label="Aplicar a" className="input !min-h-9 !w-auto !py-1 !text-sm">
                  <option value="novos">Excluir só do modelo</option>
                  <option value="todos">Excluir também dos alunos</option>
                </select>
              )}
              <button className="btn-perigo btn-pequeno">Excluir</button>
            </Formulario>
          </div>
        </li>
      ))}
    </ul>
  )
}
