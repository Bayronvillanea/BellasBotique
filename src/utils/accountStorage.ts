import type {
  AccountRole,
  AccountState,
  AccountStatus,
  AccountUser,
} from '../types/account'

export const ACCOUNT_STORAGE_KEY = 'bellasbotique-account-state-v1'
export const DEMO_EMAIL = 'valentina.torres@bellasbotique.com'
export const DEMO_PASSWORD = 'Bella2026!'

const roles: AccountRole[] = ['Administrador', 'Editor', 'Lector']
const statuses: AccountStatus[] = ['Activo', 'Pendiente', 'Inactivo']

const demoUsers: AccountUser[] = [
  {
    id: 'demo-admin',
    firstName: 'Valentina',
    lastName: 'Torres',
    email: DEMO_EMAIL,
    phone: '+57 310 456 7890',
    department: 'Administración de tienda',
    jobTitle: 'Encargada de tienda',
    country: 'Colombia',
    role: 'Administrador',
    status: 'Activo',
    joinedAt: '2026-01-08T09:00:00.000Z',
    lastAccess: 'Hoy, 09:42',
    password: DEMO_PASSWORD,
  },
  {
    id: 'demo-editor-1',
    firstName: 'Diego',
    lastName: 'Martínez',
    email: 'diego.martinez@bellasbotique.com',
    phone: '',
    department: 'Ventas',
    jobTitle: 'Asesor de ventas',
    country: 'Colombia',
    role: 'Editor',
    status: 'Activo',
    joinedAt: '2026-01-12T09:00:00.000Z',
    lastAccess: 'Hoy, 09:18',
    password: DEMO_PASSWORD,
  },
  {
    id: 'demo-editor-2',
    firstName: 'Camila',
    lastName: 'López',
    email: 'camila.lopez@bellasbotique.com',
    phone: '',
    department: 'Ventas',
    jobTitle: 'Asesora de ventas',
    country: 'Colombia',
    role: 'Editor',
    status: 'Activo',
    joinedAt: '2026-01-19T09:00:00.000Z',
    lastAccess: 'Ayer, 16:35',
    password: DEMO_PASSWORD,
  },
  {
    id: 'demo-reader-1',
    firstName: 'Andrés',
    lastName: 'Ruiz',
    email: 'andres.ruiz@bellasbotique.com',
    phone: '',
    department: 'Inventario',
    jobTitle: 'Asistente de inventario',
    country: 'Colombia',
    role: 'Lector',
    status: 'Activo',
    joinedAt: '2026-02-01T09:00:00.000Z',
    lastAccess: 'Ayer, 11:20',
    password: DEMO_PASSWORD,
  },
  {
    id: 'demo-reader-2',
    firstName: 'Sofía',
    lastName: 'Herrera',
    email: 'sofia.herrera@bellasbotique.com',
    phone: '',
    department: 'Ventas',
    jobTitle: 'Asesora de ventas',
    country: 'Colombia',
    role: 'Lector',
    status: 'Pendiente',
    joinedAt: '2026-03-01T09:00:00.000Z',
    lastAccess: 'Sin acceso',
    password: DEMO_PASSWORD,
  },
  {
    id: 'demo-editor-3',
    firstName: 'Mateo',
    lastName: 'García',
    email: 'mateo.garcia@bellasbotique.com',
    phone: '',
    department: 'Inventario',
    jobTitle: 'Editor de inventario',
    country: 'Colombia',
    role: 'Editor',
    status: 'Activo',
    joinedAt: '2026-03-10T09:00:00.000Z',
    lastAccess: '11 nov, 14:08',
    password: DEMO_PASSWORD,
  },
]

function isAccountUser(value: unknown): value is AccountUser {
  if (typeof value !== 'object' || value === null) return false
  const user = value as Record<string, unknown>
  return (
    typeof user.id === 'string' &&
    typeof user.firstName === 'string' &&
    typeof user.lastName === 'string' &&
    typeof user.email === 'string' &&
    typeof user.phone === 'string' &&
    typeof user.department === 'string' &&
    typeof user.jobTitle === 'string' &&
    typeof user.country === 'string' &&
    typeof user.role === 'string' &&
    roles.includes(user.role as AccountRole) &&
    typeof user.status === 'string' &&
    statuses.includes(user.status as AccountStatus) &&
    typeof user.joinedAt === 'string' &&
    typeof user.lastAccess === 'string' &&
    typeof user.password === 'string'
  )
}

export function isAccountState(value: unknown): value is AccountState {
  if (typeof value !== 'object' || value === null) return false
  const state = value as Record<string, unknown>
  return (
    Array.isArray(state.users) &&
    state.users.every(isAccountUser) &&
    (typeof state.sessionUserId === 'string' || state.sessionUserId === null)
  )
}

export function createInitialAccountState(): AccountState {
  return { users: demoUsers.map((user) => ({ ...user })), sessionUserId: null }
}

export function loadAccountState(): AccountState {
  const saved = window.localStorage.getItem(ACCOUNT_STORAGE_KEY)
  if (saved === null) return createInitialAccountState()

  const parsed: unknown = JSON.parse(saved)
  if (!isAccountState(parsed)) {
    throw new Error('Los datos guardados de la cuenta tienen un formato inválido.')
  }

  return parsed
}

export function createAccountId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `user-${Date.now()}-${Math.random().toString(36).slice(2)}`
}
