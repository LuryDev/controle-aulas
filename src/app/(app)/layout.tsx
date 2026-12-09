import { redirect } from 'next/navigation'
import { Nav } from '@/components/Nav'
import { configurado } from '@/lib/supabase/env'
import { criarCliente } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function AreaRestrita({ children }: { children: React.ReactNode }) {
  if (!configurado) redirect('/login')
  const db = await criarCliente()
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user) redirect('/login')
  const { data: liberado, error } = await db.rpc('tem_acesso')

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-5xl space-y-5 px-3 py-5 pb-24">
        {liberado ? (
          children
        ) : (
          <div className="card text-sm" role="alert">
            <p className="font-semibold">
              {error ? 'Banco de dados não preparado.' : 'Este usuário não tem acesso ao sistema.'}
            </p>
            <p className="mt-2 text-slate-600">
              {error
                ? 'Execute o arquivo supabase/schema.sql no SQL Editor do Supabase.'
                : 'No SQL Editor do Supabase, rode o comando abaixo trocando pelo seu e-mail:'}
            </p>
            {!error && (
              <pre className="mt-2 overflow-x-auto rounded bg-slate-100 p-2 text-xs">
                insert into public.acesso (user_id) select id from auth.users where email = &apos;SEU_EMAIL&apos;;
              </pre>
            )}
          </div>
        )}
      </main>
    </>
  )
}
