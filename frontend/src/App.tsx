import { lazy, Suspense } from 'react'
import type { ReactNode } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/layout/Layout'
import { NotificationProvider } from './components/Notification/NotificationContext'
import { ProtectedRoute } from './components/ProtectedRoute'
import { Loader } from './components/ui/Loader'
import { AuthProvider } from './contexts/AuthContext'
import type { UserRole } from './types/user'
import { LoginPage } from './pages/Auth/LoginPage'
import { RegisterPage } from './pages/Auth/RegisterPage'
import { Forbidden } from './pages/Forbidden'
import { Home } from './pages/Home'
import { NotFound } from './pages/NotFound'

// Ленивая загрузка страниц: код страницы скачивается, только когда
// пользователь на неё переходит. Особенно важно для дашборда: библиотека
// графиков Recharts большая, и без lazy она грузилась бы на любой странице.
// lazy() ждёт export default, а у нас именованные экспорты, поэтому .then()
const RoomTypesList = lazy(() =>
  import('./pages/RoomTypes/RoomTypesList').then((m) => ({ default: m.RoomTypesList })),
)
const RoomTypeForm = lazy(() =>
  import('./pages/RoomTypes/RoomTypeForm').then((m) => ({ default: m.RoomTypeForm })),
)
const RoomSearch = lazy(() => import('./pages/Search/RoomSearch').then((m) => ({ default: m.RoomSearch })))
const RoomsList = lazy(() => import('./pages/Rooms/RoomsList').then((m) => ({ default: m.RoomsList })))
const RoomForm = lazy(() => import('./pages/Rooms/RoomForm').then((m) => ({ default: m.RoomForm })))
const UsersList = lazy(() => import('./pages/Users/UsersList').then((m) => ({ default: m.UsersList })))
const UserForm = lazy(() => import('./pages/Users/UserForm').then((m) => ({ default: m.UserForm })))
const BookingsList = lazy(() =>
  import('./pages/Bookings/BookingsList').then((m) => ({ default: m.BookingsList })),
)
const BookingDetails = lazy(() =>
  import('./pages/Bookings/BookingDetails').then((m) => ({ default: m.BookingDetails })),
)
const Dashboard = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })))
const AnalyticsReport = lazy(() =>
  import('./pages/Reports/AnalyticsReport').then((m) => ({ default: m.AnalyticsReport })),
)

// Роли для страниц: те же, что проверяет backend (ТЗ, раздел 10)
const managers: UserRole[] = ['manager']
const staff: UserRole[] = ['admin', 'manager']

// Короткая запись: страница доступна только вошедшим, при необходимости только ролям roles
function page(element: ReactNode, roles?: UserRole[]) {
  return <ProtectedRoute roles={roles}>{element}</ProtectedRoute>
}

function App() {
  return (
    <NotificationProvider>
      <BrowserRouter>
        <AuthProvider>
          <Layout>
            {/* Пока код страницы загружается, показываем индикатор */}
            <Suspense fallback={<Loader />}>
              <Routes>
                {/* Публичные страницы */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                {/* Для всех вошедших */}
                <Route path="/" element={page(<Home />)} />
                <Route path="/search" element={page(<RoomSearch />)} />
                <Route path="/room-types" element={page(<RoomTypesList />)} />
                <Route path="/bookings" element={page(<BookingsList />)} />
                <Route path="/bookings/:id" element={page(<BookingDetails />)} />

                {/* Для персонала */}
                <Route path="/rooms" element={page(<RoomsList />, staff)} />

                {/* Только для менеджера */}
                <Route path="/room-types/new" element={page(<RoomTypeForm />, managers)} />
                <Route path="/room-types/:id/edit" element={page(<RoomTypeForm />, managers)} />
                <Route path="/rooms/new" element={page(<RoomForm />, managers)} />
                <Route path="/rooms/:id/edit" element={page(<RoomForm />, managers)} />
                <Route path="/users" element={page(<UsersList />, managers)} />
                <Route path="/users/new" element={page(<UserForm />, managers)} />
                <Route path="/users/:id/edit" element={page(<UserForm />, managers)} />
                <Route path="/dashboard" element={page(<Dashboard />, managers)} />
                <Route path="/reports" element={page(<AnalyticsReport />, managers)} />

                <Route path="/forbidden" element={<Forbidden />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </Layout>
        </AuthProvider>
      </BrowserRouter>
    </NotificationProvider>
  )
}

export default App
