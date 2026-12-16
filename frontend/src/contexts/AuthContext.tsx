import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { authApi } from '../api/auth'
import type { RegisterData } from '../api/auth'
import type { User, UserRole } from '../types/user'
import { authStorage } from '../utils/auth'

interface AuthContextType {
  user: User | null
  // Пока проверяем сохранённый токен, ещё неизвестно, вошёл ли пользователь
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (data: RegisterData) => Promise<void>
  logout: () => void
  hasRole: (...roles: UserRole[]) => boolean
}

const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(() => authStorage.getToken() !== null)

  // При открытии приложения: если токен сохранён, узнаём, чей он.
  // Если токен истёк, /auth/me вернёт 401 и интерсептор отправит на вход
  useEffect(() => {
    if (!authStorage.getToken()) return
    authApi
      .getMe()
      .then(setUser)
      .catch(() => authStorage.removeToken())
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const response = await authApi.login(email, password)
    authStorage.setToken(response.access_token)
    setUser(response.user)
  }, [])

  const register = useCallback(
    async (data: RegisterData) => {
      await authApi.register(data)
      // После регистрации сразу входим
      await login(data.email, data.password)
    },
    [login],
  )

  const logout = useCallback(() => {
    authStorage.removeToken()
    setUser(null)
  }, [])

  const hasRole = useCallback((...roles: UserRole[]) => user !== null && roles.includes(user.role), [user])

  const value = useMemo(
    () => ({ user, loading, login, register, logout, hasRole }),
    [user, loading, login, register, logout, hasRole],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// Хук рядом с провайдером, как useNotification
// eslint-disable-next-line react/only-export-components
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth должен использоваться внутри AuthProvider')
  }
  return context
}
