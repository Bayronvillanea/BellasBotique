import type { ReactNode } from 'react'

interface AuthLayoutProps {
  step: string
  eyebrow: string
  headline: ReactNode
  description: string
  securityTitle: string
  children: ReactNode
}

function AuthLayout({
  step,
  eyebrow,
  headline,
  description,
  securityTitle,
  children,
}: AuthLayoutProps) {
  return (
    <main className="auth-page">
      <div className="auth-frame-label">{step}</div>
      <div className="auth-frame">
        <aside className="auth-promo">
          <span className="brand brand-large">BellasBotique</span>
          <div className="promo-copy">
            <span className="eyebrow">{eyebrow}</span>
            <h1>{headline}</h1>
            <p>{description}</p>
          </div>
          <div className="security-card">
            <span className="eyebrow">Seguridad por diseño</span>
            <h2>{securityTitle}</h2>
            <p>Credenciales protegidas, roles definidos y cierre de sesión por inactividad.</p>
            <div className="security-steps">
              <span>01 Accede</span><i>/</i><span>02 Colabora</span><i>/</i><span>03 Crece</span>
            </div>
          </div>
          <p className="promo-footnote">Moda, equipo y estilo en un solo lugar.</p>
        </aside>
        <section className="auth-main">
          <div className="auth-meta">
            <span>Centro de cuentas</span>
            <span>{step.split('·')[0]?.trim()} / 03</span>
          </div>
          {children}
          <footer className="auth-footer">
            <span>© 2026 BellasBotique</span>
            <nav aria-label="Enlaces de ayuda">
              <a href="#privacidad">Privacidad</a><i>·</i>
              <a href="#terminos">Términos</a><i>·</i>
              <a href="mailto:ayuda@bellasbotique.com">Ayuda</a>
            </nav>
          </footer>
        </section>
      </div>
    </main>
  )
}

export default AuthLayout
