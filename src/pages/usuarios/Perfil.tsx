import { useState } from 'react'
import type { AccountUser, AccountView } from '../../types/account'

interface PerfilProps {
  user: AccountUser
  onNavigate: (view: AccountView) => void
}

function Perfil({ user, onNavigate }: PerfilProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'security'>('overview')
  const fullName = `${user.firstName} ${user.lastName}`

  return (
    <div className="page-content">
      <div className="page-heading profile-heading">
        <div><h1>Mi perfil</h1><p>Tu información, tus accesos y la seguridad de tu cuenta.</p></div>
        <button className="button button-primary" onClick={() => onNavigate('personal')}>Editar información <span>→</span></button>
      </div>
      <div className="tabs" role="tablist" aria-label="Secciones del perfil">
        <button className={activeTab === 'overview' ? 'tab active' : 'tab'} onClick={() => setActiveTab('overview')} role="tab" aria-selected={activeTab === 'overview'}>Información general</button>
        <button className={activeTab === 'security' ? 'tab active' : 'tab'} onClick={() => setActiveTab('security')} role="tab" aria-selected={activeTab === 'security'}>Seguridad</button>
      </div>
      {activeTab === 'overview' ? (
        <>
          <section className="profile-banner">
            <div><span className="eyebrow">Miembro desde {new Date(user.joinedAt).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })}</span><h2>{fullName}</h2><p>{user.email}</p></div>
            <div className="profile-status"><span className="status-pill status-active">Cuenta {user.status === 'Activo' ? 'activa' : user.status === 'Pendiente' ? 'pendiente' : 'inactiva'}</span><small>Acceso con rol de {user.role.toLowerCase()}</small></div>
          </section>
          <div className="profile-grid">
            <section className="panel personal-summary">
              <h2>Información personal</h2><p className="panel-subtitle">Datos asociados a tu cuenta.</p>
              <dl className="detail-list">
                <div><dt>Nombre completo</dt><dd>{fullName}</dd></div>
                <div><dt>Correo electrónico</dt><dd>{user.email}</dd></div>
                <div><dt>Teléfono</dt><dd>{user.phone || 'Sin teléfono'}</dd></div>
                <div><dt>Departamento</dt><dd>{user.department || 'Sin asignar'}</dd></div>
              </dl>
            </section>
            <div className="profile-side">
              <section className="panel">
                <h2>Rol y permisos</h2><span className="role-label">{user.role}</span>
                <p className="panel-copy">{user.role === 'Administrador' ? 'Puedes gestionar usuarios, asignar roles y mantener la información del equipo.' : user.role === 'Editor' ? 'Puedes consultar y actualizar la información de la boutique.' : 'Puedes consultar la información autorizada de la boutique.'}</p>
              </section>
              <section className="panel">
                <h2>Sesión actual</h2><strong className="session-device">Este navegador</strong><p className="panel-copy">Sesión local activa en este dispositivo.</p>
                <button className="text-button" onClick={() => onNavigate('personal')}>Revisar seguridad <span>→</span></button>
              </section>
            </div>
          </div>
        </>
      ) : (
        <div className="security-grid">
          <section className="panel security-summary">
            <span className="security-icon">✓</span><h2>Tu cuenta está protegida</h2>
            <p>Actualiza tu contraseña periódicamente y mantén tus datos al día.</p>
            <button className="button button-outline" onClick={() => onNavigate('personal')}>Cambiar contraseña</button>
          </section>
          <section className="panel">
            <h2>Detalles de la sesión</h2>
            <dl className="detail-list compact">
              <div><dt>Dispositivo</dt><dd>Navegador actual</dd></div>
              <div><dt>Estado</dt><dd><span className="status-pill status-active">Activa</span></dd></div>
              <div><dt>Correo</dt><dd>{user.email}</dd></div>
            </dl>
          </section>
        </div>
      )}
      <p className="page-help">¿Necesitas ayuda con tu cuenta? Contacta al administrador de tu equipo.</p>
    </div>
  )
}

export default Perfil
