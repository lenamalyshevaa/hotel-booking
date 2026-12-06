import { Button } from '../../components/ui/Button'
import styles from '../Page.module.css'

export interface UserFilters {
  search: string
  role: string
  has_bookings: string // '' - все, 'true' - есть брони, 'false' - нет броней
  created_from: string // дата из input type="date": 2026-11-01
  created_to: string
}

interface UsersFiltersProps {
  filters: UserFilters
  onChange: (name: keyof UserFilters, value: string) => void
  onReset: () => void
}

export function UsersFilters({ filters, onChange, onReset }: UsersFiltersProps) {
  return (
    <div className={styles.filters}>
      <input
        type="text"
        placeholder="Поиск по ФИО, email, телефону"
        value={filters.search}
        onChange={(e) => onChange('search', e.target.value)}
      />
      <select value={filters.role} onChange={(e) => onChange('role', e.target.value)}>
        <option value="">Все роли</option>
        <option value="guest">Гость</option>
        <option value="admin">Администратор</option>
        <option value="manager">Менеджер</option>
      </select>
      <select value={filters.has_bookings} onChange={(e) => onChange('has_bookings', e.target.value)}>
        <option value="">Брони: все</option>
        <option value="true">Есть брони</option>
        <option value="false">Нет броней</option>
      </select>
      <label className={styles.filterLabel}>
        Зарегистрирован с
        <input
          type="date"
          className={styles.date}
          value={filters.created_from}
          onChange={(e) => onChange('created_from', e.target.value)}
        />
      </label>
      <label className={styles.filterLabel}>
        по
        <input
          type="date"
          className={styles.date}
          value={filters.created_to}
          onChange={(e) => onChange('created_to', e.target.value)}
        />
      </label>
      <Button variant="secondary" onClick={onReset}>
        Сбросить фильтры
      </Button>
    </div>
  )
}
