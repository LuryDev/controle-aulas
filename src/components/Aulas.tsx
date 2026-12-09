import Link from 'next/link'
import { alterarStatusAula, criarAula, editarAula, excluirAula } from '@/lib/acoes'
import { DIAS, diaDaSemana, formatarData, hoje } from '@/lib/regras'
import { STATUS_AULA } from '@/lib/schemas'
import type { Aula } from '@/lib/tipos'
import { Formulario } from './Formulario'
import { Campo, Expansivel, SeloAula } from './ui'

function CamposDaAula({ aula, duracao = 90 }: { aula?: Aula; duracao?: number }) {
  return (
    <>
      <Campo rotulo="Data">
        <input type="date" name="data" required defaultValue={aula?.data ?? hoje()} className="input" />
      </Campo>
      <Campo rotulo="Horário">
        <input type="time" name="horario" required defaultValue={aula?.horario.slice(0, 5)} className="input" />
      </Campo>
      <Campo rotulo="Duração (min)">
        <input type="number" name="duracao_min" min={15} max={480} required defaultValue={aula?.duracao_min ?? duracao} className="input" />
      </Campo>
      <Campo rotulo="Status">
        <select name="status" defaultValue={aula?.status ?? 'agendada'} className="input">
          {Object.entries(STATUS_AULA).map(([valor, nome]) => (
            <option key={valor} value={valor}>
              {nome}
            </option>
          ))}
        </select>
      </Campo>
    </>
  )
}

/** Formulário de nova aula: com aluno fixo ou escolhendo na lista. */
export function NovaAula({
  alunoId,
  duracao,
  alunos,
}: {
  alunoId?: string
  duracao?: number
  alunos?: { id: string; nome: string }[]
}) {
  return (
    <Expansivel titulo="Nova aula" botao="btn">
      <Formulario acao={criarAula} limpar className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {alunoId ? (
          <input type="hidden" name="aluno_id" value={alunoId} />
        ) : (
          <Campo rotulo="Aluno">
            <select name="aluno_id" required className="input" defaultValue="">
              <option value="" disabled>
                Escolha…
              </option>
              {alunos?.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nome}
                </option>
              ))}
            </select>
          </Campo>
        )}
        <CamposDaAula duracao={duracao} />
        <button className="btn self-end">Salvar</button>
      </Formulario>
    </Expansivel>
  )
}

export function ItemAula({ aula, mostrarAluno }: { aula: Aula; mostrarAluno?: boolean }) {
  const pendente = aula.status === 'agendada' || aula.status === 'reposicao'
  return (
    <li className="card space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold">
            {DIAS[diaDaSemana(aula.data)].slice(0, 3)}, {formatarData(aula.data)} às {aula.horario.slice(0, 5)}
          </p>
          {mostrarAluno && (
            <Link href={`/alunos/${aula.aluno_id}?aba=aulas`} className="link text-sm">
              {aula.alunos?.nome}
            </Link>
          )}
        </div>
        <SeloAula status={aula.status} />
      </div>

      {aula.materiais && aula.materiais.length > 0 && (
        <p className="text-sm text-slate-600">
          Materiais:{' '}
          {aula.materiais.map((m, i) => (
            <span key={m.id}>
              {i > 0 && ', '}
              <a href={`/materiais/${m.id}/download`} className="link">
                {m.titulo}
              </a>
            </span>
          ))}
        </p>
      )}

      <div className="flex flex-wrap items-start gap-2">
        {pendente && (
          <>
            <Formulario acao={alterarStatusAula}>
              <input type="hidden" name="id" value={aula.id} />
              <button name="status" value="dada" className="btn btn-pequeno">
                Marcar como dada
              </button>
            </Formulario>
            <Formulario acao={alterarStatusAula} confirmar="Cancelar esta aula?">
              <input type="hidden" name="id" value={aula.id} />
              <button name="status" value="cancelada" className="btn-secundario btn-pequeno">
                Cancelar aula
              </button>
            </Formulario>
          </>
        )}
        <Expansivel titulo="Editar" botao="btn-secundario btn-pequeno">
          <Formulario
            key={`${aula.data}${aula.horario}${aula.status}${aula.duracao_min}`}
            acao={editarAula}
            className="grid gap-3 sm:grid-cols-2"
          >
            <input type="hidden" name="id" value={aula.id} />
            <CamposDaAula aula={aula} />
            <button className="btn">Salvar</button>
          </Formulario>
          <Formulario acao={excluirAula} confirmar="Excluir esta aula? Isso não pode ser desfeito." className="mt-3">
            <input type="hidden" name="id" value={aula.id} />
            <button className="btn-perigo btn-pequeno">Excluir aula</button>
          </Formulario>
        </Expansivel>
      </div>
    </li>
  )
}
