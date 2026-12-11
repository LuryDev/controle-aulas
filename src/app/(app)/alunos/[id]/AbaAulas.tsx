import { ItemAula, NovaAula } from '@/components/Aulas'
import { Formulario } from '@/components/Formulario'
import { Campo, Expansivel, Vazio } from '@/components/ui'
import { criarAulasEmLote } from '@/lib/acoes'
import { DIAS, diaDaSemana, formatarData, hoje } from '@/lib/regras'
import { criarCliente, exigir } from '@/lib/supabase/server'
import type { Aluno, Aula, Vinculo } from '@/lib/tipos'
import { rotuloDoVinculo } from './carregar'

export async function AbaAulas({ aluno, vinculos }: { aluno: Aluno; vinculos: Vinculo[] }) {
  const db = await criarCliente()
  const aulas = exigir<Aula[]>(
    await db
      .from('aulas')
      .select('*, materiais(id, titulo, tipo, url), vinculos(cursos(nome, cor))')
      .eq('aluno_id', aluno.id)
      .order('data')
      .order('horario'),
  )
  const varios = vinculos.length > 1
  const agora = hoje()

  if (vinculos.length === 0) return <Vazio>Adicione um curso ao aluno para poder registrar aulas.</Vazio>

  return (
    <>
      <div className="flex flex-wrap items-start gap-2">
        <NovaAula vinculos={vinculos.map((v) => ({ id: v.id, rotulo: rotuloDoVinculo(v) }))} duracao={aluno.duracao_min} />
        {vinculos.map((v) => {
          const faltam = Math.max(v.total_aulas - aulas.filter((a) => a.vinculo_id === v.id && a.status !== 'cancelada').length, 0)
          const minimo = v.data_inicio && v.data_inicio > agora ? v.data_inicio : agora
          return (
            <Expansivel key={v.id} titulo={varios ? `Gerar aulas em lote — ${rotuloDoVinculo(v)}` : 'Gerar aulas em lote'}>
              {!v.data_inicio ? (
                <p className="text-sm text-slate-600">Defina a data de início do curso (aba da ficha, no topo) para gerar aulas em lote.</p>
              ) : faltam === 0 ? (
                <p className="text-sm text-slate-600">Todas as {v.total_aulas} aulas do plano já foram criadas.</p>
              ) : (
                <Formulario acao={criarAulasEmLote} className="grid gap-3 sm:grid-cols-4">
                  <input type="hidden" name="vinculo_id" value={v.id} />
                  <Campo rotulo="Dia da semana">
                    <select name="dia" defaultValue={diaDaSemana(minimo)} className="input">
                      {DIAS.map((nome, i) => (
                        <option key={nome} value={i}>
                          {nome}
                        </option>
                      ))}
                    </select>
                  </Campo>
                  <Campo rotulo="A partir de">
                    <input type="date" name="inicio" required min={v.data_inicio ?? undefined} defaultValue={minimo} className="input" />
                  </Campo>
                  <Campo rotulo="Horário">
                    <input type="time" name="horario" required className="input" />
                  </Campo>
                  <button className="btn self-end">Gerar {faltam} aula(s)</button>
                  <p className="text-xs text-slate-500 sm:col-span-4">
                    As aulas nascem como “Agendada” e nunca antes do início do curso ({v.data_inicio && formatarData(v.data_inicio)}).
                  </p>
                </Formulario>
              )}
            </Expansivel>
          )
        })}
      </div>

      {aulas.length === 0 ? (
        <Vazio>Nenhuma aula registrada.</Vazio>
      ) : (
        <ul className="space-y-3">
          {aulas.map((a) => (
            <ItemAula key={a.id} aula={a} mostrarCurso={varios} />
          ))}
        </ul>
      )}
    </>
  )
}
