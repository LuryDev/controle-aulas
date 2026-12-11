import Link from 'next/link'
import { Formulario } from '@/components/Formulario'
import { OpcoesDeMaterial } from '@/components/OpcoesDeMaterial'
import { Campo, Expansivel, Vazio } from '@/components/ui'
import { Upload } from '@/components/Upload'
import { criarLink, criarNota, criarPasta, editarMaterial, excluirMaterial, excluirPasta, renomearPasta } from '@/lib/acoes'
import { extensao, formatarData, formatarDataHora, formatarTamanho, termoDeBusca } from '@/lib/regras'
import { criarCliente, exigir } from '@/lib/supabase/server'
import type { Aluno, Aula, Material, Pasta } from '@/lib/tipos'

const PLANILHAS = ['xlsx', 'xls', 'csv']
const rotuloDoTipo = (m: Material) =>
  m.tipo === 'link' ? 'Link' : m.tipo === 'nota' ? 'Nota' : PLANILHAS.includes(extensao(m.nome_arquivo ?? '')) ? 'Planilha' : 'Arquivo'

export async function AbaMateriais({ aluno, busca = '', pasta = '' }: { aluno: Aluno; busca?: string; pasta?: string }) {
  const db = await criarCliente()
  const [respPastas, respAulas] = await Promise.all([
    db.from('pastas').select('*').eq('aluno_id', aluno.id).order('nome'),
    db.from('aulas').select('id, data, horario').eq('aluno_id', aluno.id).order('data', { ascending: false }),
  ])
  const pastas = exigir<Pasta[]>(respPastas)
  const aulas = exigir<Pick<Aula, 'id' | 'data' | 'horario'>[]>(respAulas)
  const atual = pastas.find((p) => p.id === pasta)

  let consulta = db.from('materiais').select('*').eq('aluno_id', aluno.id).order('enviado_em', { ascending: false })
  if (busca.trim()) consulta = consulta.ilike('titulo', termoDeBusca(busca.trim()))
  if (pasta === 'raiz') consulta = consulta.is('pasta_id', null)
  else if (atual) consulta = consulta.eq('pasta_id', atual.id)
  const materiais = exigir<Material[]>(await consulta)

  return (
    <>
      <p className="text-sm text-slate-600">Área exclusiva de {aluno.nome}.</p>

      <div className="flex flex-wrap items-start gap-2">
        <Expansivel titulo="Enviar materiais" botao="btn">
          <Upload key={atual?.id} alunoId={aluno.id} pastas={pastas} aulas={aulas} pastaAtual={atual?.id} />
        </Expansivel>
        <Expansivel titulo="Adicionar link">
          <Formulario acao={criarLink} limpar className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="aluno_id" value={aluno.id} />
            <Campo rotulo="Título">
              <input name="titulo" required maxLength={160} className="input" />
            </Campo>
            <Campo rotulo="Endereço (https://…)">
              <input name="url" type="url" required maxLength={2000} placeholder="https://" className="input" />
            </Campo>
            <Campo rotulo="Descrição (opcional)" className="sm:col-span-2">
              <input name="descricao" maxLength={2000} className="input" />
            </Campo>
            <OpcoesDeMaterial pastas={pastas} aulas={aulas} pastaId={atual?.id} />
            <button className="btn sm:justify-self-start">Salvar link</button>
          </Formulario>
        </Expansivel>
        <Expansivel titulo="Escrever nota">
          <Formulario acao={criarNota} limpar className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="aluno_id" value={aluno.id} />
            <Campo rotulo="Título" className="sm:col-span-2">
              <input name="titulo" required maxLength={160} className="input" />
            </Campo>
            <Campo rotulo="Texto" className="sm:col-span-2">
              <textarea name="texto" required rows={6} maxLength={20000} className="input" />
            </Campo>
            <Campo rotulo="Descrição (opcional)" className="sm:col-span-2">
              <input name="descricao" maxLength={2000} className="input" />
            </Campo>
            <OpcoesDeMaterial pastas={pastas} aulas={aulas} pastaId={atual?.id} />
            <button className="btn sm:justify-self-start">Salvar nota</button>
          </Formulario>
        </Expansivel>
        <Expansivel titulo="Pastas">
          <Formulario acao={criarPasta} limpar className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="aluno_id" value={aluno.id} />
            <Campo rotulo="Nova pasta">
              <input name="nome" required maxLength={80} placeholder="Ex.: Apostilas" className="input" />
            </Campo>
            <button className="btn">Criar</button>
          </Formulario>
          <ul className="mt-3 space-y-2">
            {pastas.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-2">
                <Formulario key={p.nome} acao={renomearPasta} className="flex flex-1 gap-2">
                  <input type="hidden" name="id" value={p.id} />
                  <input name="nome" required maxLength={80} defaultValue={p.nome} aria-label={`Nome da pasta ${p.nome}`} className="input" />
                  <button className="btn-secundario">Renomear</button>
                </Formulario>
                <Formulario acao={excluirPasta} confirmar={`Excluir a pasta "${p.nome}"? Os materiais dela vão para a raiz.`}>
                  <input type="hidden" name="id" value={p.id} />
                  <button className="btn-perigo">Excluir</button>
                </Formulario>
              </li>
            ))}
          </ul>
        </Expansivel>
      </div>

      <form className="flex flex-col gap-2 sm:flex-row">
        <input type="hidden" name="aba" value="materiais" />
        <input key={busca} name="q" defaultValue={busca} placeholder="Buscar por título" aria-label="Buscar por título" className="input sm:flex-1" />
        <select key={pasta} name="pasta" defaultValue={pasta} aria-label="Filtrar por pasta" className="input sm:w-52">
          <option value="">Todas as pastas</option>
          <option value="raiz">Raiz (sem pasta)</option>
          {pastas.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>
        <button className="btn-secundario">Filtrar</button>
        {(busca || pasta) && (
          <Link href={`/alunos/${aluno.id}?aba=materiais`} className="btn-secundario">
            Limpar
          </Link>
        )}
      </form>

      {materiais.length === 0 ? (
        <Vazio>Nenhum material encontrado.</Vazio>
      ) : (
        <ul className="space-y-3">
          {materiais.map((m) => {
            const aula = aulas.find((a) => a.id === m.aula_id)
            return (
              <li key={m.id} className="card space-y-2">
                <div>
                  <p className="font-semibold break-words">{m.titulo}</p>
                  {m.descricao && <p className="text-sm text-slate-600">{m.descricao}</p>}
                  {m.tipo === 'nota' && <p className="text-sm whitespace-pre-wrap">{m.texto}</p>}
                  <p className="text-xs break-words text-slate-500">
                    {rotuloDoTipo(m)} · {pastas.find((p) => p.id === m.pasta_id)?.nome ?? 'Raiz'}
                    {m.tipo === 'arquivo' && ` · ${formatarTamanho(m.tamanho ?? 0)}`} · em {formatarDataHora(m.enviado_em)}
                    {m.nome_arquivo && ` · ${m.nome_arquivo}`}
                    {aula && ` · aula de ${formatarData(aula.data)}`}
                  </p>
                </div>
                <div className="flex flex-wrap items-start gap-2">
                  {m.tipo === 'arquivo' && (
                    <a href={`/materiais/${m.id}/download`} className="btn btn-pequeno">
                      Baixar
                    </a>
                  )}
                  {m.tipo === 'link' && m.url && (
                    <a href={m.url} target="_blank" rel="noopener noreferrer" className="btn btn-pequeno">
                      Abrir link
                    </a>
                  )}
                  <Expansivel titulo="Editar" botao="btn-secundario btn-pequeno">
                    <Formulario
                      key={`${m.titulo}${m.descricao}${m.pasta_id}${m.aula_id}${m.url}${m.texto}`}
                      acao={editarMaterial}
                      className="grid gap-3 sm:grid-cols-2"
                    >
                      <input type="hidden" name="id" value={m.id} />
                      <Campo rotulo="Título">
                        <input name="titulo" required maxLength={160} defaultValue={m.titulo} className="input" />
                      </Campo>
                      <Campo rotulo="Descrição">
                        <input name="descricao" maxLength={2000} defaultValue={m.descricao ?? ''} className="input" />
                      </Campo>
                      {m.tipo === 'link' && (
                        <Campo rotulo="Endereço">
                          <input name="url" type="url" required maxLength={2000} defaultValue={m.url ?? ''} className="input" />
                        </Campo>
                      )}
                      {m.tipo === 'nota' && (
                        <Campo rotulo="Texto" className="sm:col-span-2">
                          <textarea name="texto" required rows={6} maxLength={20000} defaultValue={m.texto ?? ''} className="input" />
                        </Campo>
                      )}
                      <OpcoesDeMaterial pastas={pastas} aulas={aulas} pastaId={m.pasta_id} aulaId={m.aula_id} />
                      <button className="btn">Salvar</button>
                    </Formulario>
                  </Expansivel>
                  <Formulario acao={excluirMaterial} confirmar={`Excluir o material "${m.titulo}"? Isso não pode ser desfeito.`}>
                    <input type="hidden" name="id" value={m.id} />
                    <button className="btn-perigo btn-pequeno">Excluir</button>
                  </Formulario>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
