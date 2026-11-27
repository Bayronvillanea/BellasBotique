import { useState, type FormEvent } from 'react'
import AuthLayout from '../../components/AuthLayout'
import { DEMO_EMAIL, DEMO_PASSWORD } from '../../utils/accountStorage'

interface LoginProps {
  message: string
  onLogin: (email: string, password: string, remember: boolean) => boolean
  onRegister: () => void
  onRecover: () => void
}

function Login({ message, onLogin, onRegister, onRecover }: LoginProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(onLogin(email.trim(), password, remember) ? '' : 'El correo o la contraseña no son correctos.')
  }

  return (
    <AuthLayout
      step="01 · Inicio de sesión"
      eyebrow="BellasBotique / Equipo"
      headline={<>Tu boutique.<br />En un solo lugar.</>}
      description="Administra tu boutique de forma simple, segura y sin interrupciones."
      securityTitle="Todo empieza con un acceso seguro."
    >
      <div className="auth-content login-content">
        <div className="form-heading">
          <span className="eyebrow">Bienvenido de nuevo</span>
          <h2>Inicia sesión</h2>
          <p>Accede a tu cuenta para continuar.</p>
        </div>
        {message && <div className="notice success-notice" role="status">{message}</div>}
        <form className="form-stack" onSubmit={submit}>
          <label className="field">
            <span>Correo electrónico</span>
            <input
              type="email"
              autoComplete="email"
              placeholder="nombre@bellasbotique.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label className="field">
            <span>Contraseña</span>
            <span className="input-with-action">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Tu contraseña"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              <button type="button" className="text-button input-action" onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? 'Ocultar' : 'Mostrar'}
              </button>
            </span>
          </label>
          <div className="form-options">
            <label className="check-label"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} /> <span>Recordarme</span></label>
            <button type="button" className="text-button" onClick={onRecover}>¿Olvidaste tu contraseña?</button>
          </div>
          {error && <div className="notice error-notice" role="alert">{error}</div>}
          <button type="submit" className="button button-primary full-button">Iniciar sesión <span>→</span></button>
        </form>
        <p className="auth-switch">¿Aún no tienes una cuenta? <button type="button" className="text-button" onClick={onRegister}>Regístrate</button></p>
        <div className="demo-hint">
          <span>Acceso de demostración</span>
          <button type="button" className="text-button" onClick={() => { setEmail(DEMO_EMAIL); setPassword(DEMO_PASSWORD) }}>
            Usar cuenta demo
          </button>
          <small>Prototipo local: las contraseñas se guardan sin cifrar. No uses datos reales.</small>
        </div>
      </div>
    </AuthLayout>
  )
}

export default Login
