import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Table } from '../../components/ui/Table'
import type { Room } from '../../types/room'
import styles from '../Page.module.css'

export function RoomsList() {
  const rooms: Room[] = []

  return (
    <div>
      <div className={styles.header}>
        <h1>Номера</h1>
        <Link to="/rooms/new">
          <Button>Добавить номер</Button>
        </Link>
      </div>
      <Table
        columns={[
          { key: 'id', title: 'ID' },
          { key: 'number', title: 'Номер' },
          { key: 'floor', title: 'Этаж' },
          { key: 'room_type', title: 'Категория', render: (room) => room.room_type.name },
          {
            key: 'status',
            title: 'Состояние',
            render: (room) => (room.status === 'available' ? 'Доступен' : 'На ремонте'),
          },
        ]}
        data={rooms}
      />
    </div>
  )
}
