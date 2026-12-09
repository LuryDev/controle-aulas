'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import type { Resultado } from '@/lib/acoes'

export const avisar = (resultado: Resultado) =>
  window.dispatchEvent(new CustomEvent<Resultado>('aviso', { detail: resultado }))

export function Avisos() {
  const [aviso, setAviso] = useState<Resultado | null>(null)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const mostrar = (e: Event) => {
      clearTimeout(timer)
      setAviso((e as CustomEvent<Resultado>).detail)
      timer = setTimeout(() => setAviso(null), 7000)
    }
    window.addEventListener('aviso', mostrar)
    return () => {
      window.removeEventListener('aviso', mostrar)
      clearTimeout(timer)
    }
  }, [])

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-3 z-50 flex justify-center">
      {aviso && (
        <button
          type="button"
          onClick={() => setAviso(null)}
          className={`pointer-events-auto max-w-md rounded-lg px-4 py-3 text-left text-sm font-medium text-white shadow-lg ${
            aviso.erro ? 'bg-red-700' : 'bg-emerald-700'
          }`}
        >
          {aviso.erro ?? aviso.ok}
        </button>
      )}
    </div>
  )
}

type Props = {
  acao: (form: FormData) => Promise<Resultado>
  children: React.ReactNode
  className?: string
  /** pergunta antes de enviar */
  confirmar?: string
  /** limpa os campos quando dá certo */
  limpar?: boolean
}

// Envio manual (sem <form action>) para o React não apagar os campos quando há erro de validação.
export function Formulario({ acao, children, className, confirmar, limpar }: Props) {
  const [enviando, iniciar] = useTransition()
  const router = useRouter()

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (confirmar && !window.confirm(confirmar)) return
    const form = e.currentTarget
    const dados = new FormData(form, (e.nativeEvent as SubmitEvent).submitter)
    iniciar(async () => {
      try {
        const resultado = await acao(dados)
        avisar(resultado)
        if (!resultado.ok) return
        if (limpar) form.reset()
        form.closest('details')?.removeAttribute('open')
        if (resultado.irPara) router.push(resultado.irPara)
      } catch {
        avisar({ erro: 'Falha de conexão. Verifique a internet e tente novamente.' })
      }
    })
  }

  return (
    <form onSubmit={enviar} method="post" className={className}>
      <fieldset disabled={enviando} className="contents">
        {children}
      </fieldset>
    </form>
  )
}
