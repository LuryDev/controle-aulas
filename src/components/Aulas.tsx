import Link from 'next/link'
import { alterarStatusAula, criarAula, editarAula, excluirAula } from '@/lib/acoes'
import { DIAS, diaDaSemana, formatarData, hoje } from '@/lib/regras'
import { STATUS_AULA } from '@/lib/schemas'
import type { Aula } from '@/lib/tipos'
import { Formulario } from './Formulario'
import { Campo, Expansivel, SeloAula, SeloCurso } from './ui'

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

/** Formulário de nova aula. Cada opção é um curso de um aluno ("Ana — Cibersegurança"); com uma só, fica fixa. */
export function NovaAula({ vinculos, duracao }: { vinculos: { id: string; rotulo: string }[]; duracao?: number }) {
  return (
    <Expansivel titulo="Nova aula" botao="btn">
      <Formulario acao={criarAula} limpar className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {vinculos.length === 1 ? (
          <input type="hidden" name="vinculo_id" value={vinculos[0].id} />
        ) : (
          <Campo rotulo="Aluno e curso">
            <select name="vinculo_id" required className="input" defaultValue="">
              <option value="" disabled>
                Escolha…
              </option>
              {vinculos.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.rotulo}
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

export function ItemAula({ aula, mostrarAluno, mostrarCurso }: { aula: Aula; mostrarAluno?: boolean; mostrarCurso?: boolean }) {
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
        <div className="flex flex-wrap items-center gap-1">
          {mostrarCurso && aula.vinculos && <SeloCurso curso={aula.vinculos.cursos} />}
          <SeloAula status={aula.status} />
        </div>
      </div>

      {aula.materiais && aula.materiais.length > 0 && (
        <p className="text-sm text-slate-600">
          Materiais:{' '}
          {aula.materiais.map((m, i) => (
            <span key={m.id}>
              {i > 0 && ', '}
              <a
                href={m.tipo === 'arquivo' ? `/materiais/${m.id}/download` : m.tipo === 'link' && m.url ? m.url : `/alunos/${aula.aluno_id}?aba=materiais`}
                {...(m.tipo === 'link' ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                className="link"
              >
                {m.titulo}
              </a>
            </span>
          ))}
        </p>
      )}

      <div className="flex flex-wrap items-start gap-2">
        {pendente && (
          <Formulario acao={alterarStatusAula}>
            <input type="hidden" name="id" value={aula.id} />
            <button name="status" value="dada" className="btn btn-pequeno">
              Marcar como dada
            </button>
          </Formulario>
        )}
        {/* Excluir é a ação principal para tirar uma aula; cancelar mantém o registro no histórico */}
        <Formulario acao={excluirAula} confirmar="Excluir esta aula? Isso não pode ser desfeito.">
          <input type="hidden" name="id" value={aula.id} />
          <button className="btn-perigo btn-pequeno">Excluir</button>
        </Formulario>
        {pendente && (
          <Formulario acao={alterarStatusAula} confirmar="Cancelar esta aula? Ela continua no histórico como cancelada.">
            <input type="hidden" name="id" value={aula.id} />
            <button name="status" value="cancelada" className="btn-secundario btn-pequeno">
              Cancelar aula
            </button>
          </Formulario>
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
        </Expansivel>
      </div>
    </li>
  )
}
