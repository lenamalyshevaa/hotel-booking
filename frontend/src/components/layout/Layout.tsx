import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import styles from './Layout.module.css'

const links = [
  { to: '/room-types', title: 'Категории номеров' },
  { to: '/rooms', title: 'Номера' },
  { to: '/users', title: 'Пользователи' },
  { to: '/bookings', title: 'Брони' },
  { to: '/dashboard', title: 'Дашборд' },
  { to: '/reports', title: 'Отчёты' },
]

export function Layout({ children }: { children: ReactNode }) {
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
      </header>
      <main className={styles.main}>{children}</main>
      <footer className={styles.footer}>HotelBooking, система бронирования номеров отеля</footer>
    </div>
  )
}
