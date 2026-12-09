import Link from 'next/link'
import { Formulario } from '@/components/Formulario'
import { Progresso, Selo } from '@/components/ui'
import { alterarStatusAluno, excluirAluno } from '@/lib/acoes'
import { formatarData, formatarHoras, moeda } from '@/lib/regras'
import { exigir } from '@/lib/supabase/server'
import { AbaAulas } from './AbaAulas'
import { AbaHoras } from './AbaHoras'
import { AbaMateriais } from './AbaMateriais'
import { AbaParcelas } from './AbaParcelas'
import { carregarAluno } from './carregar'

const ABAS = { parcelas: 'Parcelas', aulas: 'Aulas', horas: 'Horas extras', materiais: 'Materiais' }

export default async function DetalheAluno({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ aba?: string; q?: string; pasta?: string }>
}) {
  const { db, aluno } = await carregarAluno((await params).id)
  const { aba = 'parcelas', q, pasta } = await searchParams
  const dadas = exigir<{ id: string }[]>(
    await db.from('aulas').select('id').eq('aluno_id', aluno.id).eq('status', 'dada'),
  ).length
  const ativo = aluno.status === 'ativo'

  return (
    <>
      <section className="card space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold">{aluno.nome}</h1>
          <Selo cor={ativo ? 'verde' : 'cinza'}>{ativo ? 'Ativo' : 'Encerrado'}</Selo>
        </div>
        <p className="text-sm text-slate-600">
          {[aluno.telefone, aluno.email].filter(Boolean).join(' · ') || 'Sem contato cadastrado'}
        </p>
        <p className="text-sm text-slate-600">
          Plano: {moeda(aluno.valor_mensal)}/mês · {aluno.quantidade_meses} mês(es) desde {formatarData(aluno.data_inicio)} ·
          aulas de {formatarHoras(aluno.duracao_min / 60)}
        </p>
        {aluno.observacoes && <p className="text-sm whitespace-pre-wrap">{aluno.observacoes}</p>}
        <Progresso dadas={dadas} total={aluno.total_aulas} />
        <div className="flex flex-wrap gap-2">
          <Link href={`/alunos/${aluno.id}/editar`} className="btn-secundario btn-pequeno">
            Editar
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

      <nav className="flex gap-1 overflow-x-auto border-b border-slate-200" aria-label="Seções do aluno">
        {Object.entries(ABAS).map(([chave, nome]) => (
          <Link
            key={chave}
            href={`/alunos/${aluno.id}?aba=${chave}`}
            aria-current={aba === chave ? 'page' : undefined}
            className={`border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap ${
              aba === chave ? 'border-teal-700 text-teal-800' : 'border-transparent text-slate-500'
            }`}
          >
            {nome}
          </Link>
        ))}
      </nav>

      {aba === 'aulas' ? (
        <AbaAulas aluno={aluno} />
      ) : aba === 'horas' ? (
        <AbaHoras aluno={aluno} />
      ) : aba === 'materiais' ? (
        <AbaMateriais key={aluno.id} aluno={aluno} busca={q} pasta={pasta} />
      ) : (
        <AbaParcelas aluno={aluno} />
      )}
    </>
  )
}
