import { CamposAulaPlano, ListaPlano } from '@/components/PlanoDeAulas'
import { Formulario } from '@/components/Formulario'
import { Expansivel, SeloCurso, Vazio } from '@/components/ui'
import { copiarPlano, criarAulaDoPlano, editarAulaDoPlano, excluirAulaDoPlano } from '@/lib/acoes'
import { criarCliente, exigir } from '@/lib/supabase/server'
import type { Aluno, AulaModelo, Vinculo } from '@/lib/tipos'

type Linha = AulaModelo & { vinculo_id: string }

/** Plano de aulas individual: começa como cópia do modelo do curso e é editado sem afetá-lo. */
export async function AbaPlano({ aluno, vinculos }: { aluno: Aluno; vinculos: Vinculo[] }) {
  const db = await criarCliente()
  const plano = exigir<Linha[]>(
    await db
      .from('plano_aulas')
      .select('id, vinculo_id, numero, titulo, objetivo, conteudo, exercicio, tarefa')
      .eq('aluno_id', aluno.id)
      .order('numero'),
  )

  if (vinculos.length === 0) return <Vazio>Adicione um curso ao aluno para montar o plano de aulas.</Vazio>

  return (
    <>
      {vinculos.map((v) => {
        const aulas = plano.filter((p) => p.vinculo_id === v.id)
        return (
          <section key={v.id} className="space-y-3">
            <h2 className="flex items-center gap-2 font-semibold">
              <SeloCurso curso={v.cursos} />
            </h2>
            <div className="flex flex-wrap items-start gap-2">
              {v.curso_id && aulas.length === 0 && (
                <Formulario acao={copiarPlano}>
                  <input type="hidden" name="vinculo_id" value={v.id} />
                  <button className="btn btn-pequeno">Copiar plano do curso</button>
                </Formulario>
              )}
              <Expansivel titulo="Adicionar aula" botao="btn-secundario btn-pequeno">
                <Formulario acao={criarAulaDoPlano} limpar className="grid gap-3 sm:grid-cols-4">
                  <input type="hidden" name="vinculo_id" value={v.id} />
                  <CamposAulaPlano numero={(aulas.at(-1)?.numero ?? 0) + 1} />
                  <button className="btn sm:col-span-4 sm:justify-self-start">Adicionar</button>
                </Formulario>
              </Expansivel>
            </div>
            <ListaPlano aulas={aulas} editar={editarAulaDoPlano} excluir={excluirAulaDoPlano} />
          </section>
        )
      })}
    </>
  )
}
