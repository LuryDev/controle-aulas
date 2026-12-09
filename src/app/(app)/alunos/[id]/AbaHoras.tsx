import { Formulario } from '@/components/Formulario'
import { Campo, Expansivel, Selo, Vazio } from '@/components/ui'
import { alterarCobranca, criarHoraExtra, excluirHoraExtra } from '@/lib/acoes'
import { formatarData, formatarHoras, hoje, nomeDoMes, somar } from '@/lib/regras'
import { criarCliente, exigir } from '@/lib/supabase/server'
import type { Aluno, HoraExtra } from '@/lib/tipos'

export async function AbaHoras({ aluno }: { aluno: Aluno }) {
  const db = await criarCliente()
  const horas = exigir<HoraExtra[]>(
    await db.from('horas_extras').select('*').eq('aluno_id', aluno.id).order('data', { ascending: false }),
  )
  const meses = Object.entries(Object.groupBy(horas, (h) => h.data.slice(0, 7))) as [string, HoraExtra[]][]
  const total = (lista: HoraExtra[]) => formatarHoras(somar(lista.map((h) => h.horas)))

  return (
    <>
      <p className="text-sm text-slate-600">
        Total do aluno: <strong>{total(horas)}</strong> · Não cobradas:{' '}
        <strong>{total(horas.filter((h) => !h.cobrada))}</strong>
      </p>

      <Expansivel titulo="Registrar horas extras" botao="btn">
        <Formulario acao={criarHoraExtra} limpar className="grid gap-3 sm:grid-cols-3">
          <input type="hidden" name="aluno_id" value={aluno.id} />
          <Campo rotulo="Data">
            <input type="date" name="data" required defaultValue={hoje()} className="input" />
          </Campo>
          <Campo rotulo="Horas (ex.: 1,5)">
            <input type="number" name="horas" step="0.01" min="0.01" max="24" required inputMode="decimal" className="input" />
          </Campo>
          <Campo rotulo="Cobrada?">
            <select name="cobrada" defaultValue="nao" className="input">
              <option value="nao">Não</option>
              <option value="sim">Sim</option>
            </select>
          </Campo>
          <Campo rotulo="Descrição" className="sm:col-span-3">
            <input name="descricao" required maxLength={500} className="input" />
          </Campo>
          <button className="btn">Salvar</button>
        </Formulario>
      </Expansivel>

      {horas.length === 0 && <Vazio>Nenhuma hora extra registrada.</Vazio>}

      {meses.map(([mes, lista]) => (
        <section key={mes} className="space-y-2">
          <h2 className="font-semibold first-letter:uppercase">
            {nomeDoMes(mes)} — {total(lista)}
          </h2>
          <ul className="space-y-2">
            {lista.map((h) => (
              <li key={h.id} className="card flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium">
                    {formatarData(h.data)} · {formatarHoras(h.horas)}
                  </p>
                  <p className="text-sm text-slate-600">{h.descricao}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Selo cor={h.cobrada ? 'verde' : 'amarelo'}>{h.cobrada ? 'Cobrada' : 'Não cobrada'}</Selo>
                  <Formulario acao={alterarCobranca}>
                    <input type="hidden" name="id" value={h.id} />
                    <button name="cobrada" value={h.cobrada ? 'nao' : 'sim'} className="btn-secundario btn-pequeno">
                      {h.cobrada ? 'Desmarcar' : 'Marcar cobrada'}
                    </button>
                  </Formulario>
                  <Formulario acao={excluirHoraExtra} confirmar="Excluir este registro de horas extras?">
                    <input type="hidden" name="id" value={h.id} />
                    <button className="btn-perigo btn-pequeno">Excluir</button>
                  </Formulario>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
