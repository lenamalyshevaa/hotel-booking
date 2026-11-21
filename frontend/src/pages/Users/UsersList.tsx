import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Table } from '../../components/ui/Table'
import type { User } from '../../types/user'
import styles from '../Page.module.css'

const roleNames = {
  guest: 'Гость',
  admin: 'Администратор',
  manager: 'Менеджер',
}

export function UsersList() {
  const users: User[] = []

  return (
    <div>
      <div className={styles.header}>
        <h1>Пользователи</h1>
        <Link to="/users/new">
          <Button>Добавить пользователя</Button>
        </Link>
      </div>
      <Table
        columns={[
          { key: 'id', title: 'ID' },
          { key: 'full_name', title: 'ФИО' },
          { key: 'email', title: 'Email' },
          { key: 'phone', title: 'Телефон' },
          { key: 'role', title: 'Роль', render: (user) => roleNames[user.role] },
        ]}
        data={users}
      />
    </div>
  )
}
