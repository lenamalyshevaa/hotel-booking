import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import axios from 'axios'
import { Link } from 'react-router-dom'
import { usersApi } from '../../api/users'
import { useNotification } from '../../components/Notification/NotificationContext'
import { Button } from '../../components/ui/Button'
import { Loader } from '../../components/ui/Loader'
import { Pagination } from '../../components/ui/Pagination'
import { SortHeader } from '../../components/ui/SortHeader'
import { Table } from '../../components/ui/Table'
import type { PaginatedResponse } from '../../types/common'
import type { User, UserRole } from '../../types/user'
import { handleApiError } from '../../utils/apiErrorHandler'
import { roleNames } from '../../utils/labels'
import styles from '../Page.module.css'

const perPage = 10

export function UsersList() {
  const showNotification = useNotification()

  const [data, setData] = useState<PaginatedResponse<User> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [page, setPage] = useState(1)
  const [sortBy, setSortBy] = useState('id')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [role, setRole] = useState<UserRole | ''>('')

  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadUsers() {
      try {
        setLoading(true)
        setError(null)
        const result = await usersApi.getAll(
          {
            page,
            per_page: perPage,
            sort_by: sortBy,
            sort_order: sortOrder,
            search: appliedSearch || undefined,
            role: role || undefined,
          },
          controller.signal,
        )
        setData(result)
      } catch (err) {
        if (axios.isCancel(err)) return
        setError(handleApiError(err))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadUsers()
    return () => controller.abort()
  }, [page, sortBy, sortOrder, appliedSearch, role, reloadKey])

  function handleSort(field: string) {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
    } else {
      setSortBy(field)
      setSortOrder('asc')
    }
    setPage(1)
  }

  function handleSearch(e: FormEvent) {
    e.preventDefault()
    const value = search.trim()
    if (value.length === 1) {
      showNotification('Введите хотя бы 2 символа для поиска', 'info')
      return
    }
    setAppliedSearch(value)
    setPage(1)
  }

  function handleReset() {
    setSearch('')
    setAppliedSearch('')
    setRole('')
    setPage(1)
  }

  async function handleDelete(user: User) {
    if (!confirm(`Удалить пользователя ${user.full_name}?`)) {
      return
    }
    try {
      setDeletingId(user.id)
      await usersApi.delete(user.id)
      showNotification('Пользователь удалён', 'success')
      if (data && data.items.length === 1 && page > 1) {
        setPage(page - 1)
      } else {
        setReloadKey(reloadKey + 1)
      }
    } catch (err) {
      showNotification(
        handleApiError(err, { 409: 'Нельзя удалить пользователя: у него есть брони' }),
        'error',
      )
    } finally {
      setDeletingId(null)
    }
  }

  function sortTitle(field: string, title: string) {
    return (
      <SortHeader field={field} title={title} sortBy={sortBy} sortOrder={sortOrder} onSort={handleSort} />
    )
  }

  return (
    <div>
      <div className={styles.header}>
        <h1>Пользователи</h1>
        <Link to="/users/new">
          <Button>Добавить пользователя</Button>
        </Link>
      </div>

      <form className={styles.filters} onSubmit={handleSearch}>
        <input
          type="text"
          placeholder="Поиск по ФИО, email, телефону"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          value={role}
          onChange={(e) => {
            setRole(e.target.value as UserRole | '')
            setPage(1)
          }}
        >
          <option value="">Все роли</option>
          <option value="guest">Гость</option>
          <option value="admin">Администратор</option>
          <option value="manager">Менеджер</option>
        </select>
        <Button type="submit">Найти</Button>
        {(appliedSearch || role) && (
          <Button variant="secondary" onClick={handleReset}>
            Сбросить
          </Button>
        )}
      </form>

      {error && (
        <div className={styles.error}>
          {error}
          <Button variant="secondary" onClick={() => setReloadKey(reloadKey + 1)}>
            Повторить
          </Button>
        </div>
      )}

      {loading && <Loader />}

      {!loading && data && (
        <>
          <Table
            columns={[
              { key: 'id', title: sortTitle('id', 'ID') },
              { key: 'full_name', title: sortTitle('full_name', 'ФИО') },
              { key: 'email', title: sortTitle('email', 'Email') },
              {
                key: 'phone',
                title: 'Телефон',
                render: (user) => <span className={styles.nowrap}>{user.phone}</span>,
              },
              { key: 'role', title: 'Роль', render: (user) => roleNames[user.role] },
              {
                key: 'created_at',
                title: sortTitle('created_at', 'Зарегистрирован'),
                render: (user) => new Date(user.created_at).toLocaleDateString('ru-RU'),
              },
              {
                key: 'id',
                title: 'Действия',
                render: (user) => (
                  <div className={styles.rowActions}>
                    <Link to={`/users/${user.id}/edit`}>
                      <Button variant="secondary">Редактировать</Button>
                    </Link>
                    <Button
                      variant="danger"
                      onClick={() => handleDelete(user)}
                      disabled={deletingId === user.id}
                    >
                      {deletingId === user.id ? 'Удаление...' : 'Удалить'}
                    </Button>
                  </div>
                ),
              },
            ]}
            data={data.items}
            emptyText={appliedSearch || role ? 'Ничего не найдено' : 'Пользователей пока нет'}
          />
          <Pagination page={page} totalPages={data.total_pages} total={data.total} onChange={setPage} />
        </>
      )}
    </div>
  )
}
