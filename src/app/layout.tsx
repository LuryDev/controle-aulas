import type { Metadata, Viewport } from 'next'
import { Avisos } from '@/components/Formulario'
import './globals.css'

export const metadata: Metadata = {
  title: 'Controle de Aulas',
  description: 'Gestão de aulas particulares de informática',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1 }

// Roda antes da primeira pintura: tema salvo no navegador, senão o do sistema (evita piscar branco).
const TEMA = `try{var t=localStorage.getItem('tema');if(t==='escuro'||(t!=='claro'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TEMA }} />
      </head>
      <body>
        {children}
        <Avisos />
      </body>
    </html>
  )
}
