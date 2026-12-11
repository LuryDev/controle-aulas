import { Formulario } from '@/components/Formulario'
import { Campo, Expansivel, Selo, SeloCurso, Vazio } from '@/components/ui'
import { editarParcela, estornarParcela, pagarParcela } from '@/lib/acoes'
import { formatarData, hoje, moeda, parcelaAtrasada, somar } from '@/lib/regras'
import { criarCliente, exigir } from '@/lib/supabase/server'
import type { Aluno, Parcela, Vinculo } from '@/lib/tipos'

export async function AbaParcelas({ aluno, vinculos }: { aluno: Aluno; vinculos: Vinculo[] }) {
  const db = await criarCliente()
  const parcelas = exigir<Parcela[]>(
    await db.from('parcelas').select('*').eq('aluno_id', aluno.id).order('vencimento').order('numero'),
  )
  const agora = hoje()
  const total = (lista: Parcela[], status: Parcela['status']) =>
    somar(lista.filter((p) => p.status === status).map((p) => p.valor))

  if (vinculos.length === 0) return <Vazio>Sem curso, sem parcelas. Adicione um curso ao aluno para gerar as parcelas.</Vazio>

  return (
    <>
      <p className="text-sm text-slate-600">
        Pago: <strong>{moeda(total(parcelas, 'paga'))}</strong> · Pendente: <strong>{moeda(total(parcelas, 'pendente'))}</strong>
      </p>
      {vinculos.map((v) => {
        const doCurso = parcelas.filter((p) => p.vinculo_id === v.id)
        return (
          <section key={v.id} className="space-y-3">
            {vinculos.length > 1 && (
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <SeloCurso curso={v.cursos} /> {moeda(total(doCurso, 'paga'))} pago · {moeda(total(doCurso, 'pendente'))} pendente
              </h2>
            )}
            {doCurso.length === 0 && <Vazio>Sem parcelas: defina a data de início deste curso na ficha do aluno.</Vazio>}
            <ul className="space-y-3">
              {doCurso.map((p) => (
                <li key={p.id} className="card space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold">
                        Parcela {p.numero} · {moeda(p.valor)}
                      </p>
                      <p className="text-sm text-slate-600">
                        Vence em {formatarData(p.vencimento)}
                        {p.data_pagamento && ` · paga em ${formatarData(p.data_pagamento)}`}
                      </p>
                    </div>
                    {p.status === 'paga' ? (
                      <Selo cor="verde">Paga</Selo>
                    ) : parcelaAtrasada(p, agora) ? (
                      <Selo cor="vermelho">Atrasada</Selo>
                    ) : (
                      <Selo cor="amarelo">Pendente</Selo>
                    )}
                  </div>
                  <div className="flex flex-wrap items-start gap-2">
                    {p.status === 'pendente' ? (
                      <Expansivel titulo="Marcar como paga" botao="btn btn-pequeno">
                        <Formulario acao={pagarParcela} className="flex flex-wrap items-end gap-2">
                          <input type="hidden" name="id" value={p.id} />
                          <Campo rotulo="Data do pagamento">
                            <input type="date" name="data_pagamento" required max={agora} defaultValue={agora} className="input" />
                          </Campo>
                          <button className="btn">Confirmar</button>
                        </Formulario>
                      </Expansivel>
                    ) : (
                      <Formulario acao={estornarParcela} confirmar="Desfazer o pagamento desta parcela?">
                        <input type="hidden" name="id" value={p.id} />
                        <button className="btn-secundario btn-pequeno">Desfazer pagamento</button>
                      </Formulario>
                    )}
                    <Expansivel titulo="Editar" botao="btn-secundario btn-pequeno">
                      <Formulario key={`${p.valor}${p.vencimento}`} acao={editarParcela} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="id" value={p.id} />
                        <Campo rotulo="Valor (R$)">
                          <input type="number" step="0.01" min="0.01" name="valor" required defaultValue={p.valor} className="input" />
                        </Campo>
                        <Campo rotulo="Vencimento">
                          <input type="date" name="vencimento" required defaultValue={p.vencimento} className="input" />
                        </Campo>
                        <button className="btn">Salvar</button>
                      </Formulario>
                    </Expansivel>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </>
  )
}
