import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { CamposCurso, FaixaCurso } from '@/components/Curso'
import { Formulario } from '@/components/Formulario'
import { CamposAulaPlano, ListaPlano, Propagar } from '@/components/PlanoDeAulas'
import { Expansivel, Selo, SeloCurso } from '@/components/ui'
import {
  alternarCurso,
  criarAulaModelo,
  editarAulaModelo,
  editarCurso,
  excluirAulaModelo,
  excluirCurso,
} from '@/lib/acoes'
import { criarCliente, exigir } from '@/lib/supabase/server'
import type { AulaModelo, Curso } from '@/lib/tipos'

export default async function DetalheCurso({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const db = await criarCliente()
  const [curso, aulas, alunos] = await Promise.all([
    db.from('cursos').select('*').eq('id', id).maybeSingle(),
    db.from('curso_aulas').select('id, numero, titulo, objetivo, conteudo, exercicio, tarefa').eq('curso_id', id).order('numero'),
    db.from('vinculos').select('id', { count: 'exact', head: true }).eq('curso_id', id),
  ])
  const c = exigir<Curso | null>(curso)
  if (!c) notFound()
  const modelo = exigir<AulaModelo[]>(aulas)
  const emUso = alunos.count ?? 0

  return (
    <>
      <Link href="/cursos" className="link text-sm">
        ← Cursos
      </Link>
      <section className="card space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold">{c.nome}</h1>
          <SeloCurso curso={c} />
          {!c.ativo && <Selo cor="cinza">Inativo</Selo>}
        </div>
        <FaixaCurso curso={c} />
        <p className="text-sm text-slate-600">
          {emUso} aluno(s) com este curso. Mudar preço ou aulas aqui não altera quem já está matriculado.
        </p>
        <div className="flex flex-wrap items-start gap-2">
          <Expansivel titulo="Editar curso" botao="btn-secundario btn-pequeno">
            <Formulario key={JSON.stringify(c)} acao={editarCurso} className="grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="id" value={c.id} />
              <CamposCurso curso={c} />
              <button className="btn sm:col-span-2 sm:justify-self-start">Salvar</button>
            </Formulario>
          </Expansivel>
          <Formulario acao={alternarCurso}>
            <input type="hidden" name="id" value={c.id} />
            <button name="ativo" value={c.ativo ? 'nao' : 'sim'} className="btn-secundario btn-pequeno">
              {c.ativo ? 'Desativar' : 'Reativar'}
            </button>
          </Formulario>
          {emUso === 0 && (
            <Formulario acao={excluirCurso} confirmar="Excluir este curso e o plano de aulas modelo? Isso não pode ser desfeito.">
              <input type="hidden" name="id" value={c.id} />
              <button className="btn-perigo btn-pequeno">Excluir</button>
            </Formulario>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Plano de aulas (modelo)</h2>
        <p className="text-sm text-slate-600">
          Ao matricular um aluno você pode copiar este plano para ele; a cópia é editável sem alterar o modelo.
          Ao mexer aqui, você escolhe se vale só para novos alunos ou também para quem já recebeu a cópia.
        </p>
        <Expansivel titulo="Adicionar aula ao modelo" botao="btn btn-pequeno">
          <Formulario acao={criarAulaModelo} limpar className="grid gap-3 sm:grid-cols-4">
            <input type="hidden" name="curso_id" value={c.id} />
            <CamposAulaPlano numero={(modelo.at(-1)?.numero ?? 0) + 1} />
            <Propagar />
            <button className="btn sm:col-span-4 sm:justify-self-start">Adicionar</button>
          </Formulario>
        </Expansivel>
        <ListaPlano aulas={modelo} editar={editarAulaModelo} excluir={excluirAulaModelo} base />
      </section>
    </>
  )
}
