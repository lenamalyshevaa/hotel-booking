export type UserRole = 'guest' | 'admin' | 'manager'

export interface User {
  id: number
  email: string
  full_name: string
  phone: string | null
  role: UserRole
  is_active: boolean
  created_at: string
}

export interface UserCreate {
  email: string
  password: string
  full_name: string
  phone: string | null
  role: UserRole
}

// Пароль при редактировании не меняем, поэтому его здесь нет
export type UserUpdate = Partial<Omit<UserCreate, 'password'>>
