import { useEffect, useState, type FormEvent } from 'react'
import type { AccountUser } from '../../types/account'

type EditableProfile = Pick<AccountUser, 'firstName' | 'lastName' | 'email' | 'phone' | 'department' | 'jobTitle' | 'country'>

interface InformacionPersonalProps {
  user: AccountUser
  onSave: (values: EditableProfile) => string | null
  onPasswordChange: (currentPassword: string, newPassword: string) => string | null
  onCancel: () => void
}

function InformacionPersonal({ user, onSave, onPasswordChange, onCancel }: InformacionPersonalProps) {
  const [values, setValues] = useState<EditableProfile>({
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phone: user.phone,
    department: user.department,
    jobTitle: user.jobTitle,
    country: user.country,
  })
  const [profileMessage, setProfileMessage] = useState('')
  const [profileError, setProfileError] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordMessage, setPasswordMessage] = useState('')
  const [passwordError, setPasswordError] = useState('')

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setValues({
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone,
        department: user.department,
        jobTitle: user.jobTitle,
        country: user.country,
      })
    }, 0)
    return () => window.clearTimeout(timeoutId)
  }, [user])

  function updateValue(field: keyof EditableProfile, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const error = onSave(values)
    setProfileError(error ?? '')
    setProfileMessage(error ? '' : 'Tus datos se guardaron correctamente en este navegador.')
  }

  function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (newPassword.length < 8 || !/[A-Z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setPasswordError('Usa al menos 8 caracteres, una mayúscula y un número.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Las contraseñas nuevas no coinciden.')
      return
    }
    const error = onPasswordChange(currentPassword, newPassword)
    setPasswordError(error ?? '')
    setPasswordMessage(error ? '' : 'Contraseña actualizada correctamente.')
    if (!error) {
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    }
  }

  return (
    <div className="page-content">
      <div className="page-heading"><div><h1>Información personal</h1><p>Mantén tus datos actualizados para que tu equipo pueda encontrarte.</p></div></div>
      <div className="personal-layout">
        <section className="panel basic-data-panel">
          <h2>Datos básicos</h2><p className="panel-subtitle">Los campos marcados con * son obligatorios.</p>
          <form id="personal-form" className="form-stack" onSubmit={saveProfile}>
          <div className="field-row">
            <label className="field"><span>Nombre *</span><input value={values.firstName} onChange={(event) => updateValue('firstName', event.target.value)} required /></label>
            <label className="field"><span>Apellidos *</span><input value={values.lastName} onChange={(event) => updateValue('lastName', event.target.value)} required /></label>
          </div>
          <label className="field"><span>Correo electrónico *</span><input type="email" value={values.email} onChange={(event) => updateValue('email', event.target.value)} required /><small className="field-hint">Si cambias el correo, se actualizará en toda la cuenta de este navegador.</small></label>
          <div className="field-row">
            <label className="field"><span>Teléfono</span><input type="tel" value={values.phone} onChange={(event) => updateValue('phone', event.target.value)} /></label>
            <label className="field"><span>Departamento</span><input value={values.department} onChange={(event) => updateValue('department', event.target.value)} /></label>
          </div>
          <div className="field-row">
            <label className="field"><span>Cargo</span><input value={values.jobTitle} onChange={(event) => updateValue('jobTitle', event.target.value)} /></label>
            <label className="field"><span>País</span><select value={values.country} onChange={(event) => updateValue('country', event.target.value)}><option>Colombia</option><option>México</option><option>Argentina</option><option>Chile</option><option>Perú</option><option>Otro</option></select></label>
          </div>
          {profileError && <div className="notice error-notice" role="alert">{profileError}</div>}
          {profileMessage && <div className="notice success-notice" role="status">{profileMessage}</div>}
          </form>
        </section>
        <aside className="personal-aside">
          <section className="panel password-panel">
            <h2>Contraseña y seguridad</h2><p className="panel-subtitle">Una contraseña fuerte ayuda a mantener tu cuenta protegida.</p>
            <div className="password-requirements"><span className="eyebrow">Requisitos de contraseña</span><ul><li>Mínimo 8 caracteres</li><li>Una letra mayúscula</li><li>Al menos un número</li></ul></div>
            <form className="form-stack" onSubmit={changePassword}>
              <label className="field"><span>Contraseña actual</span><input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required /></label>
              <label className="field"><span>Nueva contraseña</span><input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required /></label>
              <label className="field"><span>Confirmar nueva contraseña</span><input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required /></label>
              {passwordError && <div className="notice error-notice" role="alert">{passwordError}</div>}
              {passwordMessage && <div className="notice success-notice" role="status">{passwordMessage}</div>}
              <button type="submit" className="button button-outline full-button">Cambiar contraseña</button>
            </form>
          </section>
          <section className="access-card">
            <h2>Tu acceso a la boutique</h2><span className="eyebrow">Rol asignado</span><strong>{user.role}</strong>
            <p>El rol determina tus permisos. Contacta a un administrador para solicitar un cambio.</p>
          </section>
        </aside>
      </div>
      <div className="page-actions">
        <span>Los cambios se sincronizan en este navegador.</span>
        <div><button type="button" className="button button-outline" onClick={onCancel}>Cancelar</button><button type="submit" form="personal-form" className="button button-primary">Guardar cambios</button></div>
      </div>
    </div>
  )
}

export default InformacionPersonal
