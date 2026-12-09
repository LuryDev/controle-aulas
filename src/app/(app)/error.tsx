'use client'

export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card" role="alert">
      <p className="font-semibold">Não foi possível carregar esta tela.</p>
      <p className="mt-1 text-sm text-slate-600">Verifique sua conexão e tente novamente.</p>
      <button onClick={reset} className="btn mt-3">
        Tentar novamente
      </button>
    </div>
  )
}
