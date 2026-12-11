import { notFound } from 'next/navigation'
import { cache } from 'react'
import { z } from 'zod'
import { criarCliente, exigir } from '@/lib/supabase/server'
import type { Aluno, Vinculo } from '@/lib/tipos'

/** Aluno + cursos dele. Uma consulta por requisição, mesmo chamada de vários componentes. */
export const carregarFicha = cache(async (id: string) => {
  if (!z.uuid().safeParse(id).success) notFound()
  const db = await criarCliente()
  const aluno = exigir<(Aluno & { vinculos: Vinculo[] }) | null>(
    await db
      .from('alunos')
      .select('id, nome, telefone, email, observacoes, status, duracao_min, vinculos(id, aluno_id, curso_id, data_inicio, valor_total, num_parcelas, total_aulas, cursos(nome, cor))')
      .eq('id', id)
      .order('data_inicio', { referencedTable: 'vinculos' })
      .maybeSingle(),
  )
  if (!aluno) notFound()
  const { vinculos, ...dados } = aluno
  return { aluno: dados as Aluno, vinculos }
})

/** Nome do curso para rotular quando o aluno tem mais de um. */
export const rotuloDoVinculo = (v: Vinculo) => v.cursos?.nome ?? 'Plano personalizado'
