import { useMemo, useState, type FormEvent } from 'react'
import type { AccountRole, AccountStatus, AccountUser, NewAccountInput } from '../../types/account'

type UserUpdate = Pick<AccountUser, 'firstName' | 'lastName' | 'email' | 'role' | 'status'>

interface UserForm {
  firstName: string
  lastName: string
  email: string
  role: AccountRole
  status: AccountStatus
  password: string
}

interface UsuariosProps {
  users: AccountUser[]
  currentUserId: string
  onCreate: (user: NewAccountInput & { role: AccountRole }) => string | null
  onUpdate: (userId: string, values: UserUpdate) => string | null
  onDelete: (userId: string) => void
}

const pageSize = 6
const blankForm: UserForm = { firstName: '', lastName: '', email: '', role: 'Lector', status: 'Activo', password: '' }

function Usuarios({ users, currentUserId, onCreate, onUpdate, onDelete }: UsuariosProps) {
  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState('Todos')
  const [statusFilter, setStatusFilter] = useState('Todos')
  const [page, setPage] = useState(1)
  const [editingUser, setEditingUser] = useState<AccountUser | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [form, setForm] = useState<UserForm>(blankForm)
  const [formError, setFormError] = useState('')

  const filteredUsers = useMemo(() => users.filter((user) => {
    const searchable = `${user.firstName} ${user.lastName} ${user.email}`.toLowerCase()
    return searchable.includes(query.toLowerCase()) &&
      (roleFilter === 'Todos' || user.role === roleFilter) &&
      (statusFilter === 'Todos' || user.status === statusFilter)
  }), [users, query, roleFilter, statusFilter])

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const visibleUsers = filteredUsers.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const activeUsers = users.filter((user) => user.status === 'Activo').length
  const pendingUsers = users.filter((user) => user.status === 'Pendiente').length
  const roleCount = new Set(users.map((user) => user.role)).size

  function showCreateForm() {
    setEditingUser(null)
    setForm(blankForm)
    setFormError('')
    setIsCreating(true)
  }

  function showEditForm(user: AccountUser) {
    setEditingUser(user)
    setForm({ firstName: user.firstName, lastName: user.lastName, email: user.email, role: user.role, status: user.status, password: '' })
    setFormError('')
    setIsCreating(false)
  }

  function closeForm() {
    setEditingUser(null)
    setIsCreating(false)
    setFormError('')
  }

  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isCreating) {
      if (form.password.length < 8 || !/[A-Z]/.test(form.password) || !/\d/.test(form.password)) {
        setFormError('La contraseña requiere 8 caracteres, una mayúscula y un número.')
        return
      }
      const error = onCreate({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      })
      if (error) {
        setFormError(error)
        return
      }
    } else if (editingUser) {
      const error = onUpdate(editingUser.id, {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        role: form.role,
        status: form.status,
      })
      if (error) {
        setFormError(error)
        return
      }
    }
    closeForm()
  }

  function exportUsers() {
    const rows = [
      ['Nombre', 'Apellidos', 'Correo electrónico', 'Rol', 'Estado', 'Último acceso'],
      ...filteredUsers.map((user) => [user.firstName, user.lastName, user.email, user.role, user.status, user.lastAccess]),
    ]
    const csv = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'usuarios-bellasbotique.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="page-content users-page">
      <div className="page-heading">
        <div><h1>Administración de usuarios</h1><p>Gestiona las cuentas, los accesos y los roles del equipo de BellasBotique.</p></div>
        <button className="button button-primary" onClick={showCreateForm}><span>＋</span> Nuevo usuario</button>
      </div>
      <div className="stats-grid">
        <article className="stat-card"><span>Usuarios totales</span><div><strong>{users.length.toString().padStart(2, '0')}</strong><small>Integrantes de la boutique</small></div></article>
        <article className="stat-card"><span>Cuentas activas</span><div><strong>{activeUsers.toString().padStart(2, '0')}</strong><small>{pendingUsers} pendiente{pendingUsers === 1 ? '' : 's'} · {users.length - activeUsers - pendingUsers} inactiva{users.length - activeUsers - pendingUsers === 1 ? '' : 's'}</small></div></article>
        <article className="stat-card"><span>Roles disponibles</span><div><strong>{roleCount.toString().padStart(2, '0')}</strong><small>Administrador · Editor · Lector</small></div></article>
      </div>
      <div className="user-toolbar">
        <label className="search-field"><span className="sr-only">Buscar usuario</span><span aria-hidden="true">⌕</span><input placeholder="Buscar por nombre o correo electrónico..." value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} /></label>
        <label className="select-filter"><span className="sr-only">Filtrar por rol</span><select value={roleFilter} onChange={(event) => { setRoleFilter(event.target.value); setPage(1) }}><option>Todos</option><option>Administrador</option><option>Editor</option><option>Lector</option></select></label>
        <label className="select-filter"><span className="sr-only">Filtrar por estado</span><select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1) }}><option>Todos</option><option>Activo</option><option>Pendiente</option><option>Inactivo</option></select></label>
        <button className="button button-outline export-button" onClick={exportUsers}>Exportar</button>
      </div>
      <div className="table-panel">
        <div className="table-scroll">
          <table className="user-table">
            <thead><tr><th>Usuario</th><th>Rol</th><th>Estado</th><th>Último acceso</th><th>Acciones</th></tr></thead>
            <tbody>
              {visibleUsers.map((user) => (
                <tr key={user.id}>
                  <td><div className="table-user"><span className="avatar">{user.firstName.slice(0, 1)}{user.lastName.slice(0, 1)}</span><span><strong>{user.firstName} {user.lastName}</strong><small>{user.email}</small></span></div></td>
                  <td><span className="table-role">{user.role}</span></td>
                  <td><span className={`status-pill status-${user.status.toLowerCase()}`}>{user.status}</span></td>
                  <td className="last-access">{user.lastAccess}</td>
                  <td><div className="table-actions"><button className="text-button" onClick={() => showEditForm(user)}>Editar</button>{user.id !== currentUserId && <button className="icon-button" aria-label={`Eliminar a ${user.firstName} ${user.lastName}`} title="Eliminar usuario" onClick={() => { if (window.confirm(`¿Eliminar la cuenta de ${user.firstName} ${user.lastName}?`)) onDelete(user.id) }}>···</button>}</div></td>
                </tr>
              ))}
              {visibleUsers.length === 0 && <tr><td className="empty-table" colSpan={5}>No encontramos usuarios con esos criterios.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="table-pagination">
          <span>Mostrando {filteredUsers.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredUsers.length)} de {filteredUsers.length} usuarios</span>
          <div><button className="button button-outline" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Anterior</button><span className="page-number">{currentPage} / {totalPages}</span><button className="button button-outline" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>Siguiente →</button></div>
        </div>
      </div>
      <p className="page-help">Solo los administradores pueden crear usuarios y modificar sus permisos. Los cambios se guardan en este navegador.</p>
      {(isCreating || editingUser) && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeForm() }}>
          <section className="user-modal" role="dialog" aria-modal="true" aria-labelledby="user-modal-title">
            <div className="modal-heading"><div><span className="eyebrow">{isCreating ? 'Equipo BellasBotique' : 'Editar acceso'}</span><h2 id="user-modal-title">{isCreating ? 'Nuevo usuario' : 'Editar usuario'}</h2></div><button className="icon-button modal-close" aria-label="Cerrar" onClick={closeForm}>×</button></div>
            <form className="form-stack" onSubmit={submitForm}>
              <div className="field-row"><label className="field"><span>Nombre</span><input value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} required /></label><label className="field"><span>Apellidos</span><input value={form.lastName} onChange={(event) => setForm({ ...form, lastName: event.target.value })} required /></label></div>
              <label className="field"><span>Correo electrónico</span><input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required /></label>
              <div className="field-row"><label className="field"><span>Rol</span><select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as AccountRole })}><option>Administrador</option><option>Editor</option><option>Lector</option></select></label>
                {!isCreating && <label className="field"><span>Estado</span><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as AccountStatus })}><option>Activo</option><option>Pendiente</option><option>Inactivo</option></select></label>}
              </div>
              {isCreating && <label className="field"><span>Contraseña inicial</span><input type="password" autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required /><small>Mínimo 8 caracteres, una mayúscula y un número.</small></label>}
              {formError && <div className="notice error-notice" role="alert">{formError}</div>}
              <div className="modal-actions"><button type="button" className="button button-outline" onClick={closeForm}>Cancelar</button><button type="submit" className="button button-primary">{isCreating ? 'Crear usuario' : 'Guardar cambios'}</button></div>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}

export default Usuarios
