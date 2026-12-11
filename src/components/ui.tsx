import type { Aula, CorCurso } from '@/lib/tipos'
import { STATUS_AULA } from '@/lib/schemas'

export function Campo({ rotulo, children, className = '' }: { rotulo: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-sm font-medium text-slate-700">{rotulo}</span>
      {children}
    </label>
  )
}

const CORES = {
  verde: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200',
  vermelho: 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-200',
  amarelo: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200',
  azul: 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200',
  cinza: 'bg-slate-200 text-slate-700',
}

export const Selo = ({ cor, children }: { cor: keyof typeof CORES; children: React.ReactNode }) => (
  <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${CORES[cor]}`}>{children}</span>
)

export const SeloAula = ({ status }: { status: Aula['status'] }) => (
  <Selo cor={({ agendada: 'azul', dada: 'verde', cancelada: 'cinza', reposicao: 'amarelo' } as const)[status]}>
    {STATUS_AULA[status]}
  </Selo>
)

const CORES_CURSO: Record<CorCurso, string> = {
  amarela: 'bg-yellow-200 text-yellow-900 dark:bg-yellow-900/60 dark:text-yellow-100',
  'verde-azulada': 'bg-teal-200 text-teal-900 dark:bg-teal-900/60 dark:text-teal-100',
  laranja: 'bg-orange-200 text-orange-900 dark:bg-orange-900/60 dark:text-orange-100',
  creme: 'bg-orange-50 text-stone-800 ring-1 ring-orange-200 dark:bg-stone-800 dark:text-orange-100 dark:ring-stone-600',
}

/** Selo com o nome do curso, na cor do catálogo. Sem curso = plano personalizado. */
export const SeloCurso = ({ curso }: { curso: { nome: string; cor: CorCurso } | null }) =>
  curso ? (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${CORES_CURSO[curso.cor]}`}>{curso.nome}</span>
  ) : (
    <Selo cor="cinza">Plano personalizado</Selo>
  )

export const Vazio = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">{children}</p>
)

/** Bloco recolhível para formulários, sem precisar de modal. */
export function Expansivel({ titulo, children, botao = 'btn-secundario' }: { titulo: string; children: React.ReactNode; botao?: string }) {
  return (
    <details className="group open:w-full">
      <summary className={`${botao} list-none [&::-webkit-details-marker]:hidden`}>{titulo}</summary>
      <div className="card mt-2">{children}</div>
    </details>
  )
}

export const Progresso = ({ dadas, total }: { dadas: number; total: number }) => (
  <div>
    <p className="text-sm font-medium">
      {dadas} de {total} aulas dadas
    </p>
    <progress value={Math.min(dadas, total)} max={total} className="progresso" aria-label="Progresso do pacote" />
  </div>
)
