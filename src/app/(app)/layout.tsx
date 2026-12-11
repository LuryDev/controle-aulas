import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { Nav } from '@/components/Nav'
import { configurado } from '@/lib/supabase/env'
import { criarCliente } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

/** Aviso de acesso negado. Roda ao mesmo tempo que a página (o RLS já protege os dados). */
async function AvisoDeAcesso() {
  const db = await criarCliente()
  const { data: liberado, error } = await db.rpc('tem_acesso')
  if (liberado) return null
  return (
    <div className="card text-sm" role="alert">
      <p className="font-semibold">{error ? 'Banco de dados não preparado.' : 'Este usuário não tem acesso ao sistema.'}</p>
      <p className="mt-2 text-slate-600">
        {error
          ? 'Execute o arquivo supabase/schema.sql e depois as migrações (supabase/migrations) no SQL Editor do Supabase.'
          : 'No SQL Editor do Supabase, rode o comando abaixo trocando pelo seu e-mail:'}
      </p>
      {!error && (
        <pre className="mt-2 overflow-x-auto rounded bg-slate-100 p-2 text-xs">
          insert into public.acesso (user_id) select id from auth.users where email = &apos;SEU_EMAIL&apos;;
        </pre>
      )}
    </div>
  )
}

export default async function AreaRestrita({ children }: { children: React.ReactNode }) {
  if (!configurado) redirect('/login')
  const db = await criarCliente()
  // o proxy já validou a sessão; getClaims confere a assinatura sem ir até o Supabase
  const { data } = await db.auth.getClaims()
  if (!data?.claims) redirect('/login')

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-5xl space-y-5 px-3 py-5 pb-24">
        <Suspense>
          <AvisoDeAcesso />
        </Suspense>
        {children}
      </main>
    </>
  )
}
