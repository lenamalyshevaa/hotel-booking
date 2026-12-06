import { Button } from '../../components/ui/Button'
import type { RoomType } from '../../types/roomType'
import styles from '../Page.module.css'

export interface RoomFilters {
  search: string
  status: string
  room_type_id: string
  floor: string
  min_capacity: string
}

interface RoomsFiltersProps {
  filters: RoomFilters
  roomTypes: RoomType[]
  onChange: (name: keyof RoomFilters, value: string) => void
  onReset: () => void
}

export function RoomsFilters({ filters, roomTypes, onChange, onReset }: RoomsFiltersProps) {
  return (
    <div className={styles.filters}>
      <input
        type="text"
        placeholder="Поиск по номеру или категории"
        value={filters.search}
        onChange={(e) => onChange('search', e.target.value)}
      />
      <select value={filters.status} onChange={(e) => onChange('status', e.target.value)}>
        <option value="">Все состояния</option>
        <option value="available">Доступен</option>
        <option value="maintenance">На ремонте</option>
      </select>
      <select value={filters.room_type_id} onChange={(e) => onChange('room_type_id', e.target.value)}>
        <option value="">Все категории</option>
        {roomTypes.map((roomType) => (
          <option key={roomType.id} value={roomType.id}>
            {roomType.name}
          </option>
        ))}
      </select>
      <input
        type="number"
        min="0"
        className={styles.small}
        placeholder="Этаж"
        value={filters.floor}
        onChange={(e) => onChange('floor', e.target.value)}
      />
      <input
        type="number"
        min="1"
        className={styles.small}
        placeholder="Мест от"
        value={filters.min_capacity}
        onChange={(e) => onChange('min_capacity', e.target.value)}
      />
      <Button variant="secondary" onClick={onReset}>
        Сбросить фильтры
      </Button>
    </div>
  )
}
