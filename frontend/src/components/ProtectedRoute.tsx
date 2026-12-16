import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import type { UserRole } from '../types/user'
import { Loader } from './ui/Loader'

interface ProtectedRouteProps {
  children: ReactNode
  // Если не указаны, пускаем любого вошедшего пользователя
  roles?: UserRole[]
}

// Защита на frontend только скрывает страницы. Настоящая проверка прав
// на backend: без нужной роли API всё равно вернёт 403
export function ProtectedRoute({ children, roles }: ProtectedRouteProps) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <Loader />
  }
  // Не вошёл: на страницу входа, а после входа вернём туда, куда шёл
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }
  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/forbidden" replace />
  }
  return <>{children}</>
}
