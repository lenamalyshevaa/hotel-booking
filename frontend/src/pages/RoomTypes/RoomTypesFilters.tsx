import { Button } from '../../components/ui/Button'
import styles from '../Page.module.css'

// Значения полей храним строками, как их отдаёт input.
// Пустая строка = фильтр не задан
export interface RoomTypeFilters {
  search: string
  min_capacity: string
  min_price: string
  max_price: string
}

interface RoomTypesFiltersProps {
  filters: RoomTypeFilters
  onChange: (name: keyof RoomTypeFilters, value: string) => void
  onReset: () => void
}

export function RoomTypesFilters({ filters, onChange, onReset }: RoomTypesFiltersProps) {
  return (
    <div className={styles.filters}>
      <input
        type="text"
        placeholder="Поиск по названию и описанию"
        value={filters.search}
        onChange={(e) => onChange('search', e.target.value)}
      />
      <input
        type="number"
        min="1"
        className={styles.small}
        placeholder="Мест от"
        value={filters.min_capacity}
        onChange={(e) => onChange('min_capacity', e.target.value)}
      />
      <input
        type="number"
        min="0"
        className={styles.small}
        placeholder="Цена от"
        value={filters.min_price}
        onChange={(e) => onChange('min_price', e.target.value)}
      />
      <input
        type="number"
        min="0"
        className={styles.small}
        placeholder="Цена до"
        value={filters.max_price}
        onChange={(e) => onChange('max_price', e.target.value)}
      />
      <Button variant="secondary" onClick={onReset}>
        Сбросить фильтры
      </Button>
    </div>
  )
}
