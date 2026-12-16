import { Link } from 'react-router-dom'
import { sections } from '../../components/layout/sections'
import { useAuth } from '../../contexts/AuthContext'
import styles from './Home.module.css'

export function Home() {
  const { user } = useAuth()
  // Главная открывается только после входа, user здесь всегда есть
  const available = sections.filter((section) => user && section.roles.includes(user.role))

  return (
    <div>
      <h1>Система бронирования номеров отеля</h1>
      <p>Выберите раздел, с которым хотите работать.</p>
      <div className={styles.cards}>
        {available.map((section) => (
          <Link key={section.to} to={section.to} className={styles.card}>
            <h2>{section.title}</h2>
            <p>{section.text}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}
