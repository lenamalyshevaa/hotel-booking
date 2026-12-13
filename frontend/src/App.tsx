import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/layout/Layout'
import { NotificationProvider } from './components/Notification/NotificationContext'
import { Loader } from './components/ui/Loader'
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

function App() {
  return (
    <NotificationProvider>
      <BrowserRouter>
        <Layout>
          {/* Пока код страницы загружается, показываем индикатор */}
          <Suspense fallback={<Loader />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/room-types" element={<RoomTypesList />} />
              <Route path="/room-types/new" element={<RoomTypeForm />} />
              <Route path="/room-types/:id/edit" element={<RoomTypeForm />} />
              <Route path="/rooms" element={<RoomsList />} />
              <Route path="/rooms/new" element={<RoomForm />} />
              <Route path="/rooms/:id/edit" element={<RoomForm />} />
              <Route path="/users" element={<UsersList />} />
              <Route path="/users/new" element={<UserForm />} />
              <Route path="/users/:id/edit" element={<UserForm />} />
              <Route path="/bookings" element={<BookingsList />} />
              <Route path="/bookings/:id" element={<BookingDetails />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/reports" element={<AnalyticsReport />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </Layout>
      </BrowserRouter>
    </NotificationProvider>
  )
}

export default App
