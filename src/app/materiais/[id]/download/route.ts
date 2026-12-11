import { NextResponse } from 'next/server'
import { z } from 'zod'
import { criarCliente } from '@/lib/supabase/server'

const VALIDADE_SEGUNDOS = 60

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const naoEncontrado = () => new NextResponse('Material não encontrado.', { status: 404 })
  if (!z.uuid().safeParse(id).success) return naoEncontrado()

  // RLS: sem sessão liberada, a consulta não devolve nada
  const db = await criarCliente()
  const { data } = await db.from('materiais').select('caminho, nome_arquivo').eq('id', id).eq('tipo', 'arquivo').maybeSingle()
  if (!data?.caminho) return naoEncontrado()

  const link = await db.storage
    .from('materiais')
    .createSignedUrl(data.caminho, VALIDADE_SEGUNDOS, { download: data.nome_arquivo ?? true })
  if (link.error) {
    console.error(link.error)
    return new NextResponse('Não foi possível gerar o link de download. Tente novamente.', { status: 502 })
  }
  return NextResponse.redirect(link.data.signedUrl)
}
