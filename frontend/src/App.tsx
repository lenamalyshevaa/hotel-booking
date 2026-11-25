import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/layout/Layout'
import { NotificationProvider } from './components/Notification/NotificationContext'
import { Home } from './pages/Home'
import { NotFound } from './pages/NotFound'
import { RoomTypeForm } from './pages/RoomTypes/RoomTypeForm'
import { RoomTypesList } from './pages/RoomTypes/RoomTypesList'
import { RoomForm } from './pages/Rooms/RoomForm'
import { RoomsList } from './pages/Rooms/RoomsList'
import { UserForm } from './pages/Users/UserForm'
import { UsersList } from './pages/Users/UsersList'

function App() {
  return (
    <NotificationProvider>
      <BrowserRouter>
        <Layout>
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
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </NotificationProvider>
  )
}

export default App
