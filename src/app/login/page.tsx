import { Formulario } from '@/components/Formulario'
import { Campo } from '@/components/ui'
import { entrar } from '@/lib/acoes'
import { configurado } from '@/lib/supabase/env'

export default function Login() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center p-4">
      <h1 className="mb-4 text-2xl font-bold text-teal-800">Controle de Aulas</h1>
      {configurado ? (
        <Formulario acao={entrar} className="card grid gap-3">
          <Campo rotulo="E-mail">
            <input name="email" type="email" autoComplete="username" required className="input" />
          </Campo>
          <Campo rotulo="Senha">
            <input name="senha" type="password" autoComplete="current-password" required className="input" />
          </Campo>
          <button className="btn w-full">Entrar</button>
        </Formulario>
      ) : (
        <div className="card text-sm" role="alert">
          <p className="font-semibold">Supabase ainda não configurado.</p>
          <p className="mt-2 text-slate-600">
            Defina <code>NEXT_PUBLIC_SUPABASE_URL</code> e <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> nas variáveis de
            ambiente e faça um novo deploy. Os passos estão no README do projeto.
          </p>
        </div>
      )}
    </main>
  )
}
