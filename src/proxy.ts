import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { configurado, SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/supabase/env'

// Exige sessão em tudo, menos /login, e renova o token.
export async function proxy(request: NextRequest) {
  const noLogin = request.nextUrl.pathname === '/login'
  const irPara = (caminho: string) => NextResponse.redirect(new URL(caminho, request.url))

  if (!configurado) return noLogin ? NextResponse.next() : irPara('/login')

  let resposta = NextResponse.next({ request })
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(novos, cabecalhos) {
        for (const { name, value } of novos) request.cookies.set(name, value)
        resposta = NextResponse.next({ request })
        for (const { name, value, options } of novos) resposta.cookies.set(name, value, options)
        for (const [chave, valor] of Object.entries(cabecalhos ?? {})) resposta.headers.set(chave, valor)
      },
    },
  })

  // getClaims valida o JWT (localmente, quando o projeto usa chaves assimétricas)
  const { data } = await supabase.auth.getClaims()

  if (!data?.claims && !noLogin) {
    const redirecionar = irPara('/login')
    for (const cookie of resposta.cookies.getAll()) redirecionar.cookies.set(cookie)
    return redirecionar
  }
  return resposta
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg).*)'],
}
