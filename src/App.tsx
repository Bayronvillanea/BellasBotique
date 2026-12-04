import Soporte from './pages/soporte/Soporte'
import Reportes from './pages/facturacion/Reportes'
import HistorialVentas from './pages/facturacion/HistorialVentas'
import HistorialCompras from './pages/facturacion/HistorialCompras'
import { useEffect, useMemo, useState } from 'react'
import './App.css'
import Carrito from './pages/carrito/Carrito'
import Pagos from './pages/pagos/Pagos'
import Catalogo from './pages/productos/Catalogo'
import Dashboard from './pages/productos/Dashboard'
import ProductoDetalle from './pages/productos/ProductoDetalle'
import RegistrarProducto from './pages/productos/RegistrarProducto'
import InformacionPersonal from './pages/usuarios/InformacionPersonal'
import Login from './pages/usuarios/Login'
import Perfil from './pages/usuarios/Perfil'
import Recuperacion from './pages/usuarios/Recuperacion'
import Registro from './pages/usuarios/Registro'
import Usuarios from './pages/usuarios/Usuarios'
import type { AccountRole, AccountState, AccountUser, AccountView, NewAccountInput } from './types/account'
import type { ShopView } from './types/product'
import {
  ACCOUNT_STORAGE_KEY,
  createAccountId,
  createInitialAccountState,
  isAccountState,
  loadAccountState,
} from './utils/accountStorage'

const inactivityLimit = 15 * 60 * 1000
const storageFailureEvent = 'bellasbotique-storage-failure'

// Vistas de la tienda: se suman a las vistas de cuenta sin modificar AccountView.
type AppView = AccountView | ShopView | 'support'
interface NavItem { view: AppView; label: string }

// Personal de la tienda (Administrador y Editor): gestiona productos y ventas.
// Los demás roles (Lector, incluidas las cuentas nuevas) usan la tienda como clientes.
const staffRoles: AccountRole[] = ['Administrador', 'Editor']
const staffViews: AppView[] = ['dashboard', 'product-new', 'sale']
const shopViewLabels: Record<ShopView, string> = {
  dashboard: 'Dashboard',
  catalog: 'Catálogo de productos',
  'product-detail': 'Detalle del producto',
  'product-new': 'Registrar producto',
  sale: 'Nueva venta',
  cart: 'Carrito',
  payment: 'Método de pago',
}
const accountViewLabels: Partial<Record<AppView, string>> = {
  users: 'Usuarios',
  personal: 'Información personal',
  purchases: 'Historial de compras',
  support: 'Soporte al cliente',
  sales: 'Historial de ventas',
  reports: 'Reportes administrativos',
}

function isShopView(view: AppView): view is ShopView {
  return view in shopViewLabels
}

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
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null)
  const [view, setView] = useState<AppView>(boot.state.sessionUserId ? 'profile' : 'login')
  const [authMessage, setAuthMessage] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const currentUser = useMemo(
    () => account.users.find((user) => user.id === activeUserId && user.status === 'Activo') ?? null,
    [account.users, activeUserId],
  )
  const isStaff = currentUser ? staffRoles.includes(currentUser.role) : false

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

  function navigate(nextView: AppView, productId?: string) {
    if (nextView === 'support' && currentUser?.role !== 'Lector') return
    if (nextView === 'purchases' && currentUser?.role !== 'Lector') return
    if (nextView === 'reports' && currentUser?.role === 'Lector') return
    if (nextView === 'sales' && currentUser?.role === 'Lector') return
    if (nextView === 'users' && currentUser?.role !== 'Administrador') return
    if (staffViews.includes(nextView) && !isStaff) return
    setMobileMenuOpen(false)
    setSelectedProductId(productId ?? null)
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

  function createClient(input: NewAccountInput): { user: AccountUser | null; error: string | null } {
    if (account.users.some((user) => user.email.toLowerCase() === input.email.toLowerCase())) {
      return { user: null, error: 'Ya existe una cuenta con ese correo electrónico.' }
    }
    const newUser: AccountUser = {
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
    setAccount((state) => ({ ...state, users: [...state.users, newUser] }))
    return { user: newUser, error: null }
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

  const isClient = currentUser.role === 'Lector'
  const blockedView =
    (view === 'support' && !isClient) ||
    (view === 'purchases' && !isClient) ||
    (view === 'reports' && isClient) ||
    (view === 'sales' && isClient) ||
    (view === 'users' && currentUser.role !== 'Administrador') ||
    (staffViews.includes(view) && !isStaff)
  const activeView: AppView = blockedView ? 'profile' : view
  const initials = `${currentUser.firstName.charAt(0)}${currentUser.lastName.charAt(0)}`
  const accountItems: NavItem[] = [
    { view: 'profile', label: 'Mi perfil' },
    ...(currentUser.role === 'Administrador' ? [{ view: 'users' as const, label: 'Usuarios' }] : []),
    { view: 'personal', label: 'Información personal' },
    ...(isClient
      ? [
          { view: 'purchases' as const, label: 'Historial de compras' },
          { view: 'support' as const, label: 'Soporte al cliente' },
        ]
      : [
          { view: 'sales' as const, label: 'Historial de ventas' },
          { view: 'reports' as const, label: 'Reportes administrativos' },
        ]),
  ]
  const shopItems: NavItem[] = isStaff
    ? [
        { view: 'dashboard', label: shopViewLabels.dashboard },
        { view: 'catalog', label: shopViewLabels.catalog },
        { view: 'product-new', label: shopViewLabels['product-new'] },
        { view: 'sale', label: shopViewLabels.sale },
      ]
    : [
        { view: 'catalog', label: shopViewLabels.catalog },
        { view: 'cart', label: shopViewLabels.cart },
      ]
  const navSections = [
    { label: 'Mi cuenta', items: accountItems },
    { label: isStaff ? 'Gestión de tienda' : 'Tienda', items: shopItems },
  ]
  // Detalle y pago son pantallas "hijas": resaltan y cuelgan de su pantalla padre en el menú y las migas de pan.
  const cartView: ShopView = isStaff ? 'sale' : 'cart'
  const highlightedView: AppView = activeView === 'product-detail' ? 'catalog' : activeView === 'payment' ? cartView : activeView
  const breadcrumbParent: ShopView | null = activeView === 'product-detail' ? 'catalog' : activeView === 'payment' ? cartView : null
  const breadcrumbRoot = isShopView(activeView)
    ? { label: navSections[1].label, view: (isStaff ? 'dashboard' : 'catalog') as AppView }
    : { label: 'Mi cuenta', view: 'profile' as AppView }
  const breadcrumbCurrent = isShopView(activeView)
    ? shopViewLabels[activeView]
    : accountViewLabels[activeView] ?? 'Mi perfil'

  return (
    <main className="workspace">
      {mobileMenuOpen && <button className="mobile-backdrop" aria-label="Cerrar menú" onClick={() => setMobileMenuOpen(false)} />}
      <aside className={`workspace-sidebar ${mobileMenuOpen ? 'sidebar-open' : ''}`}>
        <button className="brand sidebar-brand" onClick={() => navigate('profile')}>BellasBotique</button>
        <div className="store-label"><span>Panel de la boutique</span><strong>Equipo de tienda</strong></div>
        {navSections.map((section, sectionIndex) => {
          const firstNumber = navSections.slice(0, sectionIndex).reduce((total, previous) => total + previous.items.length, 0)
          return (
            <div key={section.label}>
              <div className={`sidebar-section-label ${sectionIndex > 0 ? 'sidebar-section-label-spaced' : ''}`}>{section.label}</div>
              <nav className="sidebar-nav" aria-label={`Navegación: ${section.label}`}>
                {section.items.map((item, itemIndex) => (
                  <button key={item.view} className={`nav-item ${item.view === highlightedView ? 'nav-item-active' : ''}`} onClick={() => navigate(item.view)}>
                    <span>{String(firstNumber + itemIndex + 1).padStart(2, '0')}</span>{item.label}
                  </button>
                ))}
              </nav>
            </div>
          )
        })}
        <div className="sidebar-bottom">
          <div className="session-notice"><strong>Tu sesión está protegida</strong><span>Cierre automático tras 15 min de inactividad.</span></div>
          <button className="logout-button" onClick={logout}>← <span>Cerrar sesión</span></button>
          <small className="version-label">BellasBotique · v1.0</small>
        </div>
      </aside>
      <section className="workspace-main">
        <header className="workspace-header">
          <button className="menu-toggle" aria-label="Abrir menú" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>{mobileMenuOpen ? '×' : '☰'}</button>
          <div className="breadcrumbs"><button onClick={() => navigate(breadcrumbRoot.view)}>{breadcrumbRoot.label}</button><span>/</span>{breadcrumbParent && <><button onClick={() => navigate(breadcrumbParent)}>{shopViewLabels[breadcrumbParent]}</button><span>/</span></>}<span>{breadcrumbCurrent}</span></div>
          <div className="header-account"><span className="avatar header-avatar">{initials}</span><span><strong>{currentUser.firstName} {currentUser.lastName}</strong><small>{currentUser.role}</small></span></div>
        </header>
        {activeView === 'support' && isClient && <Soporte />}
        {activeView === 'purchases' && isClient && <HistorialCompras currentUser={currentUser} />}
        {activeView === 'reports' && !isClient && <Reportes />}
        {activeView === 'sales' && !isClient && <HistorialVentas currentUser={currentUser} />}
        {activeView === 'profile' && <Perfil user={currentUser} onNavigate={navigate} />}
        {activeView === 'users' && currentUser.role === 'Administrador' && <Usuarios users={account.users} currentUserId={currentUser.id} onCreate={createUser} onUpdate={updateUser} onDelete={deleteUser} />}
        {activeView === 'dashboard' && <Dashboard onNavigate={navigate} />}
        {activeView === 'catalog' && <Catalogo canManage={isStaff} onNavigate={navigate} />}
        {activeView === 'product-detail' && <ProductoDetalle productId={selectedProductId} canManage={isStaff} onNavigate={navigate} />}
        {(activeView === 'sale' || activeView === 'cart') && <Carrito canManage={isStaff} onNavigate={navigate} />}
        {activeView === 'payment' && <Pagos canManage={isStaff} currentUser={currentUser} clients={account.users} onCreateClient={createClient} onNavigate={navigate} />}        {activeView === 'product-new' && <RegistrarProducto key={selectedProductId ?? 'new'} productId={selectedProductId} onNavigate={navigate} />}
        {activeView === 'personal' && <InformacionPersonal user={currentUser} onSave={updatePersonal} onPasswordChange={changePassword} onCancel={() => navigate('profile')} />}
      </section>
    </main>
  )
}

export default App
