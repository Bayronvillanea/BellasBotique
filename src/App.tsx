import Soporte from './pages/soporte/Soporte'
import Reportes from './pages/facturacion/Reportes'
import HistorialVentas from './pages/facturacion/HistorialVentas'
import HistorialCompras from './pages/facturacion/HistorialCompras'
import Factura from './pages/facturacion/Factura'
import { useEffect, useMemo, useState } from 'react'
import './App.css'
import InformacionPersonal from './pages/usuarios/InformacionPersonal'
import Login from './pages/usuarios/Login'
import Perfil from './pages/usuarios/Perfil'
import Recuperacion from './pages/usuarios/Recuperacion'
import Registro from './pages/usuarios/Registro'
import Usuarios from './pages/usuarios/Usuarios'
import type { AccountRole, AccountState, AccountUser, AccountView, NewAccountInput } from './types/account'
import {
  ACCOUNT_STORAGE_KEY,
  createAccountId,
  createInitialAccountState,
  isAccountState,
  loadAccountState,
} from './utils/accountStorage'

const inactivityLimit = 15 * 60 * 1000
const storageFailureEvent = 'bellasbotique-storage-failure'

function App() {
  const [boot] = useState(() => {
    try {
      return { state: loadAccountState(), error: '' }
    } catch (error) {
      return {
        state: createInitialAccountState(),
        error: error instanceof Error ? error.message : 'No se pudieron leer los datos guardados.',
      }
    }
  })
  const [account, setAccount] = useState<AccountState>(boot.state)
  const [storageError, setStorageError] = useState(boot.error)
  const [activeUserId, setActiveUserId] = useState<string | null>(boot.state.sessionUserId)
  const [view, setView] = useState<AccountView>(boot.state.sessionUserId ? 'profile' : 'login')
  const [authMessage, setAuthMessage] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const currentUser = useMemo(
    () => account.users.find((user) => user.id === activeUserId && user.status === 'Activo') ?? null,
    [account.users, activeUserId],
  )

  useEffect(() => {
    if (storageError) return
    try {
      window.localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(account))
    } catch {
      window.dispatchEvent(new CustomEvent(storageFailureEvent, {
        detail: 'No se pudieron guardar los cambios en el almacenamiento local del navegador.',
      }))
    }
  }, [account, storageError])

  useEffect(() => {
    function showStorageError(event: Event) {
      setStorageError((event as CustomEvent<string>).detail)
    }
    window.addEventListener(storageFailureEvent, showStorageError)
    return () => window.removeEventListener(storageFailureEvent, showStorageError)
  }, [])

  useEffect(() => {
    function syncFromStorage(event: StorageEvent) {
      if (event.key !== ACCOUNT_STORAGE_KEY || event.newValue === null) return
      try {
        const parsed: unknown = JSON.parse(event.newValue)
        if (!isAccountState(parsed)) {
          setStorageError('Los datos sincronizados desde otra pestaña tienen un formato inválido.')
          return
        }
        setAccount(parsed)
        const signedInUser = parsed.users.find(
          (user) => user.id === activeUserId && user.status === 'Activo',
        )
        if (activeUserId && !signedInUser) {
          setActiveUserId(null)
          setAccount((state) => ({ ...state, sessionUserId: null }))
          setAuthMessage('Tu acceso fue actualizado en otra pestaña. Inicia sesión de nuevo.')
          setView('login')
        } else if (parsed.sessionUserId !== account.sessionUserId) {
          setActiveUserId(parsed.sessionUserId)
          setView(parsed.sessionUserId ? 'profile' : 'login')
        }
      } catch {
        setStorageError('No se pudieron leer los cambios guardados desde otra pestaña.')
      }
    }
    window.addEventListener('storage', syncFromStorage)
    return () => window.removeEventListener('storage', syncFromStorage)
  }, [account.sessionUserId, activeUserId])

  useEffect(() => {
    if (!currentUser) return
    let timeoutId = window.setTimeout(expireSession, inactivityLimit)

    function expireSession() {
      setActiveUserId(null)
      setAccount((state) => ({ ...state, sessionUserId: null }))
      setAuthMessage('Tu sesión se cerró después de 15 minutos de inactividad.')
      setView('login')
    }

    function resetTimer() {
      window.clearTimeout(timeoutId)
      timeoutId = window.setTimeout(expireSession, inactivityLimit)
    }

    window.addEventListener('pointerdown', resetTimer)
    window.addEventListener('keydown', resetTimer)
    window.addEventListener('touchstart', resetTimer)
    return () => {
      window.clearTimeout(timeoutId)
      window.removeEventListener('pointerdown', resetTimer)
      window.removeEventListener('keydown', resetTimer)
      window.removeEventListener('touchstart', resetTimer)
    }
  }, [currentUser])

  function navigate(nextView: AccountView) {
    if (nextView === 'support' && currentUser?.role !== 'Lector') return
    if (nextView === 'purchases' && currentUser?.role !== 'Lector') return
    if (nextView === 'reports' && currentUser?.role === 'Lector') return
    if (nextView === 'sales' && currentUser?.role === 'Lector') return
    if (nextView === 'invoice' && currentUser?.role === 'Lector') return
    if (nextView === 'users' && currentUser?.role !== 'Administrador') return
    setMobileMenuOpen(false)
    setView(nextView)
  }

  function login(email: string, password: string, remember: boolean): boolean {
    const user = account.users.find((candidate) =>
      candidate.email.toLowerCase() === email.toLowerCase() &&
      candidate.password === password &&
      candidate.status === 'Activo',
    )
    if (!user) return false

    setActiveUserId(user.id)
    const now = new Date()
    const accessTime = `Hoy, ${now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`
    setAccount((state) => ({
      ...state,
      sessionUserId: remember ? user.id : null,
      users: state.users.map((accountUser) => accountUser.id === user.id
        ? { ...accountUser, lastAccess: accessTime }
        : accountUser),
    }))
    setAuthMessage('')
    setView('profile')
    return true
  }

  function logout() {
    setActiveUserId(null)
    setAccount((state) => ({ ...state, sessionUserId: null }))
    setAuthMessage('')
    setMobileMenuOpen(false)
    setView('login')
  }

  function register(input: NewAccountInput): string | null {
    if (account.users.some((user) => user.email.toLowerCase() === input.email.toLowerCase())) {
      return 'Ya existe una cuenta con ese correo electrónico.'
    }
    const user: AccountUser = {
      ...input,
      id: createAccountId(),
      phone: '',
      department: '',
      jobTitle: '',
      country: 'Colombia',
      role: 'Lector',
      status: 'Activo',
      joinedAt: new Date().toISOString(),
      lastAccess: 'Sin acceso',
    }
    setAccount((state) => ({ ...state, users: [...state.users, user] }))
    setAuthMessage('Cuenta creada. Inicia sesión para continuar.')
    setView('login')
    return null
  }

  function createUser(input: NewAccountInput & { role: AccountRole }): string | null {
    if (account.users.some((user) => user.email.toLowerCase() === input.email.toLowerCase())) {
      return 'Ya existe una cuenta con ese correo electrónico.'
    }
    const newUser: AccountUser = {
      ...input,
      id: createAccountId(),
      phone: '',
      department: '',
      jobTitle: '',
      country: 'Colombia',
      status: 'Activo',
      joinedAt: new Date().toISOString(),
      lastAccess: 'Sin acceso',
    }
    setAccount((state) => ({ ...state, users: [...state.users, newUser] }))
    return null
  }

  function updateUser(userId: string, values: Partial<AccountUser>): string | null {
    if (userId === activeUserId && values.status && values.status !== 'Activo') {
      return 'No puedes desactivar tu propia cuenta mientras tienes una sesión activa.'
    }
    if (values.email && account.users.some(
      (user) => user.id !== userId && user.email.toLowerCase() === values.email?.toLowerCase(),
    )) {
      return 'Ese correo electrónico ya está asociado a otro usuario.'
    }
    setAccount((state) => ({
      ...state,
      users: state.users.map((user) => user.id === userId ? { ...user, ...values } : user),
    }))
    return null
  }

  function updatePersonal(values: Pick<AccountUser, 'firstName' | 'lastName' | 'email' | 'phone' | 'department' | 'jobTitle' | 'country'>): string | null {
    if (!currentUser) return 'No hay una sesión activa.'
    return updateUser(currentUser.id, values)
  }

  function changePassword(oldPassword: string, newPassword: string): string | null {
    if (!currentUser) return 'No hay una sesión activa.'
    if (currentUser.password !== oldPassword) return 'La contraseña actual no es correcta.'
    return updateUser(currentUser.id, { password: newPassword })
  }

  function resetPassword(email: string, password: string) {
    const target = account.users.find((user) => user.email.toLowerCase() === email.toLowerCase())
    if (target) updateUser(target.id, { password })
  }

  function deleteUser(userId: string) {
    if (userId === activeUserId) return
    setAccount((state) => ({ ...state, users: state.users.filter((user) => user.id !== userId) }))
  }

  function resetLocalData() {
    window.localStorage.removeItem(ACCOUNT_STORAGE_KEY)
    window.location.reload()
  }

  if (storageError) {
    return (
      <main className="storage-error-page">
        <section className="panel storage-error-card">
          <span className="eyebrow">BellasBotique · Almacenamiento local</span>
          <h1>No se pudieron cargar tus datos</h1>
          <p>{storageError}</p>
          <p>Si continúas, se eliminarán los datos locales dañados y se restaurará la cuenta de demostración.</p>
          <button className="button button-primary" onClick={resetLocalData}>Restaurar datos locales</button>
        </section>
      </main>
    )
  }

  if (!currentUser || view === 'login' || view === 'register' || view === 'recovery') {
    if (view === 'register') return <Registro onRegister={register} onLogin={() => { setAuthMessage(''); setView('login') }} />
    if (view === 'recovery') return <Recuperacion users={account.users} onResetPassword={resetPassword} onBack={() => setView('login')} />
    return <Login message={authMessage} onLogin={login} onRegister={() => { setAuthMessage(''); setView('register') }} onRecover={() => { setAuthMessage(''); setView('recovery') }} />
  }

  const activeView = (view === 'support' && currentUser.role !== 'Lector') || (view === 'reports' && currentUser.role === 'Lector') || (view === 'sales' && currentUser.role === 'Lector') || (view === 'purchases' && currentUser.role !== 'Lector') || (view === 'users' && currentUser.role !== 'Administrador') || (view === 'invoice' && currentUser.role === 'Lector') ? 'profile' : view
  const initials = `${currentUser.firstName.charAt(0)}${currentUser.lastName.charAt(0)}`
  const navItems: { view: AccountView; label: string; number: string }[] = [
    { view: 'profile', label: 'Mi perfil', number: '01' },
    ...(currentUser.role === 'Administrador' ? [{ view: 'users' as const, label: 'Usuarios', number: '02' }] : []),
    { view: 'personal', label: 'Información personal', number: currentUser.role === 'Administrador' ? '03' : '02' },
    ...(currentUser.role === 'Lector' ? [{ view: 'purchases' as const, label: 'Historial de compras', number: '03' }] : []),
    ...(currentUser.role === 'Lector' ? [{ view: 'support' as const, label: 'Soporte al cliente', number: '04' }] : []),
    ...(currentUser.role !== 'Lector' ? [{ view: 'invoice' as const, label: 'Facturas digitales', number: '04' }] : []),
    ...(currentUser.role !== 'Lector' ? [{ view: 'sales' as const, label: 'Historial de ventas', number: '05' }] : []),
    ...(currentUser.role !== 'Lector' ? [{ view: 'reports' as const, label: 'Reportes administrativos', number: '06' }] : []),
  ]

  return (
    <main className="workspace">
      {mobileMenuOpen && <button className="mobile-backdrop" aria-label="Cerrar menú" onClick={() => setMobileMenuOpen(false)} />}
      <aside className={`workspace-sidebar ${mobileMenuOpen ? 'sidebar-open' : ''}`}>
        <button className="brand sidebar-brand" onClick={() => navigate('profile')}>BellasBotique</button>
        <div className="store-label"><span>Panel de la boutique</span><strong>Equipo de tienda</strong></div>
        <div className="sidebar-section-label">Mi cuenta</div>
        <nav className="sidebar-nav" aria-label="Navegación de la cuenta">
          {navItems.map((item) => (
            <button key={item.view} className={`nav-item ${view === item.view ? 'nav-item-active' : ''}`} onClick={() => navigate(item.view)}>
              <span>{item.number}</span>{item.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="session-notice"><strong>Tu sesión está protegida</strong><span>Cierre automático tras 15 min de inactividad.</span></div>
          <button className="logout-button" onClick={logout}>← <span>Cerrar sesión</span></button>
          <small className="version-label">BellasBotique · v1.0</small>
        </div>
      </aside>
      <section className="workspace-main">
        <header className="workspace-header">
          <button className="menu-toggle" aria-label="Abrir menú" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>{mobileMenuOpen ? '×' : '☰'}</button>
          <div className="breadcrumbs"><button onClick={() => navigate('profile')}>Mi cuenta</button><span>/</span><span>{activeView === 'support' ? 'Soporte al cliente' : activeView === 'reports' ? 'Reportes administrativos' : activeView === 'sales' ? 'Historial de ventas' : activeView === 'purchases' ? 'Historial de compras' : activeView === 'invoice' ? 'Facturas digitales' : activeView === 'users' ? 'Usuarios' : activeView === 'personal' ? 'Información personal' : 'Mi perfil'}</span></div>
          <div className="header-account"><span className="avatar header-avatar">{initials}</span><span><strong>{currentUser.firstName} {currentUser.lastName}</strong><small>{currentUser.role}</small></span></div>
        </header>
        {activeView === 'support' && currentUser.role === 'Lector' && <Soporte />}
        {activeView === 'purchases' && currentUser.role === 'Lector' && <HistorialCompras currentUser={currentUser} />}
        {activeView === 'reports' && currentUser.role !== 'Lector' && <Reportes />}
        {activeView === 'sales' && currentUser.role !== 'Lector' && <HistorialVentas currentUser={currentUser} />}
        {activeView === 'invoice' && <Factura users={account.users} currentUser={currentUser} />}
        {activeView === 'profile' && <Perfil user={currentUser} onNavigate={navigate} />}
        {activeView === 'users' && currentUser.role === 'Administrador' && <Usuarios users={account.users} currentUserId={currentUser.id} onCreate={createUser} onUpdate={updateUser} onDelete={deleteUser} />}
        {activeView === 'personal' && <InformacionPersonal user={currentUser} onSave={updatePersonal} onPasswordChange={changePassword} onCancel={() => navigate('profile')} />}
      </section>
    </main>
  )
}

export default App
