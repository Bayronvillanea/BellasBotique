import { useState, type FormEvent } from 'react'
import AuthLayout from '../../components/AuthLayout'
import type { AccountUser } from '../../types/account'

interface RecuperacionProps {
  users: AccountUser[]
  onResetPassword: (email: string, password: string) => void
  onBack: () => void
}

function Recuperacion({ users, onResetPassword, onBack }: RecuperacionProps) {
  const [email, setEmail] = useState('')
  const [matchedEmail, setMatchedEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  function findAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const user = users.find((account) => account.email.toLowerCase() === email.trim().toLowerCase())
    if (!user) {
      setError('No encontramos una cuenta con ese correo electrónico.')
      return
    }
    setMatchedEmail(user.email)
    setError('')
  }

  function resetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (password.length < 8 || !/[A-Z]/.test(password) || !/\d/.test(password)) {
      setError('Usa al menos 8 caracteres, una mayúscula y un número.')
      return
    }
    if (password !== confirmation) {
      setError('Las contraseñas no coinciden.')
      return
    }
    onResetPassword(matchedEmail, password)
    setMatchedEmail('')
    setPassword('')
    setConfirmation('')
    setMessage('Contraseña actualizada. Ya puedes iniciar sesión con tu nueva contraseña.')
    setError('')
  }

  return (
    <AuthLayout
      step="03 · Recuperación de contraseña"
      eyebrow="BellasBotique / Equipo"
      headline={<>Recupera el acceso.<br />Retoma el ritmo.</>}
      description="Te acompañamos para que vuelvas a tu cuenta de forma segura."
      securityTitle="Tu cuenta, siempre protegida."
    >
      <div className="auth-content recovery-content">
        <button type="button" className="back-link" onClick={onBack}>← <span>Volver al inicio de sesión</span></button>
        <div className="form-heading">
          <h2>¿Olvidaste tu contraseña?</h2>
          <p>Ingresa el correo asociado a tu cuenta y podrás crear una nueva contraseña.</p>
        </div>
        {message && <div className="notice success-notice" role="status">{message}</div>}
        {!matchedEmail ? (
          <form className="form-stack" onSubmit={findAccount}>
            <label className="field"><span>Correo electrónico</span><input type="email" autoComplete="email" placeholder="nombre@bellasbotique.com" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
            {error && <div className="notice error-notice" role="alert">{error}</div>}
            <button type="submit" className="button button-primary full-button">Continuar <span>→</span></button>
          </form>
        ) : (
          <form className="form-stack" onSubmit={resetPassword}>
            <div className="notice">Cuenta encontrada: <strong>{matchedEmail}</strong></div>
            <div className="notice local-notice">Modo local: no se envía correo. Crea la nueva contraseña aquí.</div>
            <label className="field"><span>Nueva contraseña</span><input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
            <label className="field"><span>Confirmar contraseña</span><input type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required /></label>
            {error && <div className="notice error-notice" role="alert">{error}</div>}
            <button type="submit" className="button button-primary full-button">Guardar contraseña <span>→</span></button>
          </form>
        )}
        <div className="recovery-hint"><strong>¿No encuentras el correo?</strong><span>Revisa que la dirección esté escrita correctamente.</span></div>
      </div>
    </AuthLayout>
  )
}

export default Recuperacion
