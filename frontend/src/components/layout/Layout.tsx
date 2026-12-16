import type { ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { roleNames } from '../../utils/labels'
import styles from './Layout.module.css'
import { sections } from './sections'

export function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login')
  }

  const links = user ? sections.filter((section) => section.roles.includes(user.role)) : []

  return (
    <div className={styles.layout}>
      <header className={styles.header}>
        <Link to="/" className={styles.logo}>
          HotelBooking
        </Link>
        <nav className={styles.nav}>
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}
            >
              {link.title}
            </NavLink>
          ))}
        </nav>
        {user && (
          <div className={styles.user}>
            <span>
              {user.full_name} <span className={styles.role}>({roleNames[user.role]})</span>
            </span>
            <button type="button" className={styles.logout} onClick={handleLogout}>
              Выйти
            </button>
          </div>
        )}
      </header>
      <main className={styles.main}>{children}</main>
      <footer className={styles.footer}>HotelBooking, система бронирования номеров отеля</footer>
    </div>
  )
}
