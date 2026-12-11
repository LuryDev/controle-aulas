'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { sair } from '@/lib/acoes'
import { Formulario } from './Formulario'
import { TemaBotao } from './TemaBotao'

const ITENS = [
  ['/', 'Painel'],
  ['/alunos', 'Alunos'],
  ['/aulas', 'Agenda'],
  ['/cursos', 'Cursos'],
] as const

export function Nav() {
  const caminho = usePathname()
  return (
    <header className="border-b border-slate-200 bg-white dark:bg-slate-100">
      <nav className="mx-auto flex max-w-5xl items-center gap-1 px-3 py-2">
        <span className="mr-3 hidden font-bold text-teal-800 lg:block dark:text-teal-300">Controle de Aulas</span>
        <div className="flex gap-1 overflow-x-auto">
          {ITENS.map(([href, nome]) => {
            const ativo = href === '/' ? caminho === '/' : caminho.startsWith(href)
            return (
              <Link
                key={href}
                href={href}
                aria-current={ativo ? 'page' : undefined}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${ativo ? 'bg-teal-50 text-teal-800 dark:bg-teal-900/50 dark:text-teal-200' : 'text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-200'}`}
              >
                {nome}
              </Link>
            )
          })}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <TemaBotao />
          <Formulario acao={sair}>
            <button className="btn-secundario btn-pequeno">Sair</button>
          </Formulario>
        </div>
      </nav>
    </header>
  )
}
