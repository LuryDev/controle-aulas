import { notFound } from 'next/navigation'
import { z } from 'zod'
import { criarCliente, exigir } from '@/lib/supabase/server'
import type { Aluno } from '@/lib/tipos'

export async function carregarAluno(id: string) {
  if (!z.uuid().safeParse(id).success) notFound()
  const db = await criarCliente()
  const aluno = exigir<Aluno | null>(await db.from('alunos').select('*').eq('id', id).maybeSingle())
  if (!aluno) notFound()
  return { db, aluno }
}
