export type AccountRole = 'Administrador' | 'Editor' | 'Lector'
export type AccountStatus = 'Activo' | 'Pendiente' | 'Inactivo'

export interface AccountUser {
  id: string
  firstName: string
  lastName: string
  email: string
  phone: string
  department: string
  jobTitle: string
  country: string
  role: AccountRole
  status: AccountStatus
  joinedAt: string
  lastAccess: string
  password: string
}

export interface AccountState {
  users: AccountUser[]
  sessionUserId: string | null
}

export interface NewAccountInput {
  firstName: string
  lastName: string
  email: string
  password: string
}

export type AccountView =
  | 'login'
  | 'register'
  | 'recovery'
  | 'profile'
  | 'users'
  | 'personal'
  | 'invoice'
  | 'purchases'
  | 'sales'
  | 'reports'
