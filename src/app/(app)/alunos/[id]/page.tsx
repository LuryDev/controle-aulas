import Link from 'next/link'
import { CamposVinculo, type CursoOpcao } from '@/components/CamposVinculo'
import { Campo, Expansivel, Progresso, Selo, SeloCurso } from '@/components/ui'
import { Formulario } from '@/components/Formulario'
import { adicionarVinculo, alterarStatusAluno, definirInicioDoVinculo, editarVinculo, excluirAluno, removerVinculo } from '@/lib/acoes'
import { formatarData, formatarHoras, hoje, moeda } from '@/lib/regras'
import { criarCliente, exigir } from '@/lib/supabase/server'
import { AbaAulas } from './AbaAulas'
import { AbaHoras } from './AbaHoras'
import { AbaMateriais } from './AbaMateriais'
import { AbaParcelas } from './AbaParcelas'
import { AbaPlano } from './AbaPlano'
import { carregarFicha } from './carregar'

const ABAS = { parcelas: 'Parcelas', aulas: 'Aulas', plano: 'Plano de aulas', horas: 'Horas extras', materiais: 'Materiais' }

async function Cabecalho({ id }: { id: string }) {
  const { aluno, vinculos } = await carregarFicha(id)
  const db = await criarCliente()
  const [dadas, catalogo] = await Promise.all([
    db.from('aulas').select('vinculo_id').eq('aluno_id', id).eq('status', 'dada'),
    db.from('cursos').select('id, nome, duracao_aulas, valor_total, parcelas').eq('ativo', true).order('ordem').order('nome'),
  ])
  const feitas = exigir<{ vinculo_id: string }[]>(dadas)
  const cursos = exigir<CursoOpcao[]>(catalogo)
  const ativo = aluno.status === 'ativo'

  return (
    <section className="card space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold">{aluno.nome}</h1>
        <Selo cor={ativo ? 'verde' : 'cinza'}>{ativo ? 'Ativo' : 'Encerrado'}</Selo>
      </div>
      <p className="text-sm text-slate-600">
        {[aluno.telefone, aluno.email].filter(Boolean).join(' · ') || 'Sem contato cadastrado'} · aulas de{' '}
        {formatarHoras(aluno.duracao_min / 60)}
      </p>
      {aluno.observacoes && <p className="text-sm whitespace-pre-wrap">{aluno.observacoes}</p>}

      {vinculos.length === 0 && <p className="text-sm text-slate-500">Sem curso cadastrado: nada de parcelas nem aulas por enquanto.</p>}
      <div className="space-y-3">
        {vinculos.map((v) => (
          <div key={v.id} className="space-y-2 rounded-lg border border-slate-200 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <SeloCurso curso={v.cursos} />
              <span className="text-sm text-slate-600">
                {moeda(v.valor_total)} em {v.num_parcelas}×
                {v.data_inicio ? ` · desde ${formatarData(v.data_inicio)}` : ' · sem data de início (parcelas ainda não geradas)'}
              </span>
            </div>
            <Progresso dadas={feitas.filter((f) => f.vinculo_id === v.id).length} total={v.total_aulas} />
            <div className="flex flex-wrap items-start gap-2">
              {!v.data_inicio && (
                <Expansivel titulo="Definir data de início" botao="btn btn-pequeno">
                  <Formulario acao={definirInicioDoVinculo} className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="id" value={v.id} />
                    <Campo rotulo="Data de início (1º vencimento)">
                      <input name="data_inicio" type="date" required defaultValue={hoje()} className="input" />
                    </Campo>
                    <button className="btn">Definir e gerar parcelas</button>
                  </Formulario>
                </Expansivel>
              )}
              <Expansivel titulo="Ajustar nº de aulas" botao="btn-secundario btn-pequeno">
                <Formulario key={v.total_aulas} acao={editarVinculo} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="id" value={v.id} />
                  <Campo rotulo="Total de aulas">
                    <input name="total_aulas" type="number" min={1} max={500} required defaultValue={v.total_aulas} className="input" />
                  </Campo>
                  <button className="btn">Salvar</button>
                </Formulario>
              </Expansivel>
              {vinculos.length > 1 && (
                <Formulario
                  acao={removerVinculo}
                  confirmar="Remover este curso do aluno, com as parcelas e aulas dele? Só é possível se não houver pagamento nem aula dada."
                >
                  <input type="hidden" name="id" value={v.id} />
                  <button className="btn-perigo btn-pequeno">Remover curso</button>
                </Formulario>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-start gap-2">
        <Expansivel titulo="Adicionar curso" botao="btn-secundario btn-pequeno">
          <Formulario acao={adicionarVinculo} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="aluno_id" value={aluno.id} />
            <CamposVinculo cursos={cursos} dataInicio={hoje()} />
            <button className="btn sm:col-span-2 sm:justify-self-start">Adicionar</button>
          </Formulario>
        </Expansivel>
        <Link href={`/alunos/${aluno.id}/editar`} className="btn-secundario btn-pequeno">
          Editar dados
        </Link>
        <Formulario
          acao={alterarStatusAluno}
          confirmar={ativo ? 'Encerrar este aluno? O histórico continua disponível.' : undefined}
        >
          <input type="hidden" name="id" value={aluno.id} />
          <button name="status" value={ativo ? 'encerrado' : 'ativo'} className="btn-secundario btn-pequeno">
            {ativo ? 'Encerrar' : 'Reativar'}
          </button>
        </Formulario>
        <Formulario
          acao={excluirAluno}
          confirmar="Excluir definitivamente este aluno, com parcelas, aulas e materiais? Isso não pode ser desfeito."
        >
          <input type="hidden" name="id" value={aluno.id} />
          <button className="btn-perigo btn-pequeno">Excluir</button>
        </Formulario>
      </div>
    </section>
  )
}

async function Aba({ id, aba, q, pasta }: { id: string; aba: string; q?: string; pasta?: string }) {
  const { aluno, vinculos } = await carregarFicha(id)
  if (aba === 'aulas') return <AbaAulas aluno={aluno} vinculos={vinculos} />
  if (aba === 'plano') return <AbaPlano aluno={aluno} vinculos={vinculos} />
  if (aba === 'horas') return <AbaHoras aluno={aluno} />
  if (aba === 'materiais') return <AbaMateriais key={aluno.id} aluno={aluno} busca={q} pasta={pasta} />
  return <AbaParcelas aluno={aluno} vinculos={vinculos} />
}

export default async function DetalheAluno({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ aba?: string; q?: string; pasta?: string }>
}) {
  const [{ id }, { aba = 'parcelas', q, pasta }] = await Promise.all([params, searchParams])

  // Cabeçalho e aba são irmãos: buscam seus dados ao mesmo tempo (a ficha é compartilhada via cache).
  return (
    <>
      <Cabecalho id={id} />
      <nav className="flex gap-1 overflow-x-auto border-b border-slate-200" aria-label="Seções do aluno">
        {Object.entries(ABAS).map(([chave, nome]) => (
          <Link
            key={chave}
            href={`/alunos/${id}?aba=${chave}`}
            aria-current={aba === chave ? 'page' : undefined}
            className={`border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap ${
              aba === chave ? 'border-teal-700 text-teal-800 dark:border-teal-400 dark:text-teal-300' : 'border-transparent text-slate-500'
            }`}
          >
            {nome}
          </Link>
        ))}
      </nav>
      <Aba id={id} aba={aba} q={q} pasta={pasta} />
    </>
  )
}
