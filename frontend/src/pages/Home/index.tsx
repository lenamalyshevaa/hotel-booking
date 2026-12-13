import { Link } from 'react-router-dom'
import styles from './Home.module.css'

const sections = [
  { to: '/room-types', title: 'Категории номеров', text: 'Эконом, Стандарт, Люкс: вместимость и цена за ночь' },
  { to: '/rooms', title: 'Номера', text: 'Номерной фонд отеля: этаж, категория, состояние' },
  { to: '/users', title: 'Пользователи', text: 'Гости и сотрудники отеля' },
  { to: '/bookings', title: 'Брони', text: 'Подтверждение, заселение, выселение и счёт в PDF' },
  { to: '/dashboard', title: 'Дашборд', text: 'Выручка, новые брони и гости, графики' },
  { to: '/reports', title: 'Отчёты', text: 'Выручка по категориям номеров, выгрузка в CSV и Excel' },
]

export function Home() {
  return (
    <div>
      <h1>Система бронирования номеров отеля</h1>
      <p>Выберите раздел, с которым хотите работать.</p>
      <div className={styles.cards}>
        {sections.map((section) => (
          <Link key={section.to} to={section.to} className={styles.card}>
            <h2>{section.title}</h2>
            <p>{section.text}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}
