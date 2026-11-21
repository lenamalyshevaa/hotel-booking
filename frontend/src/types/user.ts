export type UserRole = 'guest' | 'admin' | 'manager'

export interface User {
  id: number
  email: string
  full_name: string
  phone: string | null
  role: UserRole
  created_at: string
}
