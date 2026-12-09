import { ItemAula, NovaAula } from '@/components/Aulas'
import { Formulario } from '@/components/Formulario'
import { Campo, Expansivel, Vazio } from '@/components/ui'
import { criarAulasEmLote } from '@/lib/acoes'
import { DIAS, diaDaSemana, hoje } from '@/lib/regras'
import { criarCliente, exigir } from '@/lib/supabase/server'
import type { Aluno, Aula } from '@/lib/tipos'

export async function AbaAulas({ aluno }: { aluno: Aluno }) {
  const db = await criarCliente()
  const aulas = exigir<Aula[]>(
    await db.from('aulas').select('*, materiais(id, titulo)').eq('aluno_id', aluno.id).order('data').order('horario'),
  )
  const faltam = Math.max(aluno.total_aulas - aulas.filter((a) => a.status !== 'cancelada').length, 0)

  return (
    <>
      <div className="flex flex-wrap items-start gap-2">
        <NovaAula alunoId={aluno.id} duracao={aluno.duracao_min} />
        <Expansivel titulo="Gerar aulas em lote">
          {faltam === 0 ? (
            <p className="text-sm text-slate-600">Todas as {aluno.total_aulas} aulas do plano já foram criadas.</p>
          ) : (
            <Formulario acao={criarAulasEmLote} className="grid gap-3 sm:grid-cols-4">
              <input type="hidden" name="aluno_id" value={aluno.id} />
              <Campo rotulo="Dia da semana">
                <select name="dia" defaultValue={diaDaSemana(hoje())} className="input">
                  {DIAS.map((nome, i) => (
                    <option key={nome} value={i}>
                      {nome}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo rotulo="A partir de">
                <input type="date" name="inicio" required defaultValue={hoje()} className="input" />
              </Campo>
              <Campo rotulo="Horário">
                <input type="time" name="horario" required className="input" />
              </Campo>
              <button className="btn self-end">Gerar {faltam} aula(s)</button>
            </Formulario>
          )}
        </Expansivel>
      </div>

      {aulas.length === 0 ? (
        <Vazio>Nenhuma aula registrada.</Vazio>
      ) : (
        <ul className="space-y-3">
          {aulas.map((a) => (
            <ItemAula key={a.id} aula={a} />
          ))}
        </ul>
      )}
    </>
  )
}
