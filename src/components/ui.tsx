import type { Aula } from '@/lib/tipos'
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
  verde: 'bg-emerald-100 text-emerald-800',
  vermelho: 'bg-red-100 text-red-800',
  amarelo: 'bg-amber-100 text-amber-800',
  azul: 'bg-sky-100 text-sky-800',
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
