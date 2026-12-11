'use client'

// A classe "dark" no <html> é posta antes da pintura pelo script do layout; aqui só alternamos e lembramos.
export function TemaBotao() {
  function alternar() {
    const escuro = document.documentElement.classList.toggle('dark')
    try {
      localStorage.setItem('tema', escuro ? 'escuro' : 'claro')
    } catch {
      // navegador sem armazenamento: o tema vale só até recarregar
    }
  }
  return (
    <button type="button" onClick={alternar} className="btn-secundario btn-pequeno" aria-label="Alternar entre tema claro e escuro" title="Alternar tema">
      <span aria-hidden className="dark:hidden">🌙</span>
      <span aria-hidden className="hidden dark:inline">☀️</span>
    </button>
  )
}
