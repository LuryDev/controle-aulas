import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { cache } from 'react'
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './env'

// cache(): páginas e componentes da mesma requisição compartilham o cliente (e a leitura dos cookies).
export const criarCliente = cache(async () => {
  const loja = await cookies()
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => loja.getAll(),
      setAll(novos) {
        try {
          for (const { name, value, options } of novos) loja.set(name, value, options)
        } catch {
          // Server Components não gravam cookies; o proxy.ts já renova a sessão.
        }
      },
    },
  })
})

/** Falha de leitura vira tela de erro em vez de uma lista vazia enganosa. */
export function exigir<T>({ data, error }: { data: unknown; error: { message: string } | null }): T {
  if (error) throw new Error(error.message)
  return data as T
}
