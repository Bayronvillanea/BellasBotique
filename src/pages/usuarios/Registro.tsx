import { useState, type FormEvent } from 'react'
import AuthLayout from '../../components/AuthLayout'
import type { NewAccountInput } from '../../types/account'

interface RegistroProps {
  onRegister: (account: NewAccountInput) => string | null
  onLogin: () => void
}

function Registro({ onRegister, onLogin }: RegistroProps) {
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [error, setError] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (password.length < 8 || !/[A-Z]/.test(password) || !/\d/.test(password)) {
      setError('Usa al menos 8 caracteres, una mayúscula y un número.')
      return
    }
    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.')
      return
    }
    if (!acceptedTerms) {
      setError('Debes aceptar los términos y la política de privacidad.')
      return
    }

    setError(onRegister({ firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim(), password }) ?? '')
  }

  return (
    <AuthLayout
      step="02 · Registro de usuario"
      eyebrow="BellasBotique / Equipo"
      headline={<>El estilo empieza<br />con tu equipo.</>}
      description="Únete al equipo que hace de BellasBotique una experiencia única."
      securityTitle="Un espacio para cada integrante."
    >
      <div className="auth-content register-content">
        <div className="form-heading">
          <span className="eyebrow">Empieza aquí</span>
          <h2>Crea tu cuenta</h2>
          <p>Completa tus datos para unirte a BellasBotique.</p>
        </div>
        <form className="form-stack" onSubmit={submit}>
          <div className="field-row">
            <label className="field"><span>Nombre</span><input value={firstName} onChange={(event) => setFirstName(event.target.value)} autoComplete="given-name" required /></label>
            <label className="field"><span>Apellidos</span><input value={lastName} onChange={(event) => setLastName(event.target.value)} autoComplete="family-name" required /></label>
          </div>
          <label className="field"><span>Correo electrónico</span><input type="email" autoComplete="email" placeholder="nombre@bellasbotique.com" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          <label className="field"><span>Contraseña</span><input type="password" autoComplete="new-password" placeholder="Crea una contraseña segura" value={password} onChange={(event) => setPassword(event.target.value)} required /><small>Usa 8 caracteres o más, una mayúscula y un número.</small></label>
          <label className="field"><span>Confirmar contraseña</span><input type="password" autoComplete="new-password" placeholder="Repite tu contraseña" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required /></label>
          <label className="check-label terms-check"><input type="checkbox" checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} /><span>Acepto los términos y la política de privacidad.</span></label>
          {error && <div className="notice error-notice" role="alert">{error}</div>}
          <button type="submit" className="button button-primary full-button">Crear cuenta <span>→</span></button>
        </form>
        <p className="auth-switch">¿Ya tienes una cuenta? <button type="button" className="text-button" onClick={onLogin}>Inicia sesión</button></p>
      </div>
    </AuthLayout>
  )
}

export default Registro
