import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Table } from '../../components/ui/Table'
import type { RoomType } from '../../types/roomType'
import styles from '../Page.module.css'

export function RoomTypesList() {
  const roomTypes: RoomType[] = []

  return (
    <div>
      <div className={styles.header}>
        <h1>Категории номеров</h1>
        <Link to="/room-types/new">
          <Button>Добавить категорию</Button>
        </Link>
      </div>
      <Table
        columns={[
          { key: 'id', title: 'ID' },
          { key: 'name', title: 'Название' },
          { key: 'capacity', title: 'Вместимость' },
          { key: 'price_per_night', title: 'Цена за ночь' },
          { key: 'description', title: 'Описание' },
        ]}
        data={roomTypes}
      />
    </div>
  )
}
