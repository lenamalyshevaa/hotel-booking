import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import axios from 'axios'
import { Link } from 'react-router-dom'
import { roomsApi } from '../../api/rooms'
import { useNotification } from '../../components/Notification/NotificationContext'
import { Button } from '../../components/ui/Button'
import { Loader } from '../../components/ui/Loader'
import { Pagination } from '../../components/ui/Pagination'
import { SortHeader } from '../../components/ui/SortHeader'
import { Table } from '../../components/ui/Table'
import type { PaginatedResponse } from '../../types/common'
import type { Room, RoomStatus } from '../../types/room'
import { handleApiError } from '../../utils/apiErrorHandler'
import { formatPrice, roomStatusNames } from '../../utils/labels'
import styles from '../Page.module.css'

const perPage = 10

export function RoomsList() {
  const showNotification = useNotification()

  const [data, setData] = useState<PaginatedResponse<Room> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [page, setPage] = useState(1)
  const [sortBy, setSortBy] = useState('number')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  // Фильтр по состоянию применяется сразу при выборе
  const [status, setStatus] = useState<RoomStatus | ''>('')

  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadRooms() {
      try {
        setLoading(true)
        setError(null)
        const result = await roomsApi.getAll(
          {
            page,
            per_page: perPage,
            sort_by: sortBy,
            sort_order: sortOrder,
            search: appliedSearch || undefined,
            status: status || undefined,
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

    loadRooms()
    return () => controller.abort()
  }, [page, sortBy, sortOrder, appliedSearch, status, reloadKey])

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
    setStatus('')
    setPage(1)
  }

  async function handleDelete(room: Room) {
    if (!confirm(`Удалить номер ${room.number}?`)) {
      return
    }
    try {
      setDeletingId(room.id)
      await roomsApi.delete(room.id)
      showNotification('Номер удалён', 'success')
      if (data && data.items.length === 1 && page > 1) {
        setPage(page - 1)
      } else {
        setReloadKey(reloadKey + 1)
      }
    } catch (err) {
      showNotification(handleApiError(err, { 409: 'Нельзя удалить номер: по нему есть брони' }), 'error')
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
        <h1>Номера</h1>
        <Link to="/rooms/new">
          <Button>Добавить номер</Button>
        </Link>
      </div>

      <form className={styles.filters} onSubmit={handleSearch}>
        <input
          type="text"
          placeholder="Поиск по номеру или категории"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as RoomStatus | '')
            setPage(1)
          }}
        >
          <option value="">Все состояния</option>
          <option value="available">Доступен</option>
          <option value="maintenance">На ремонте</option>
        </select>
        <Button type="submit">Найти</Button>
        {(appliedSearch || status) && (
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
              { key: 'number', title: sortTitle('number', 'Номер') },
              { key: 'floor', title: sortTitle('floor', 'Этаж') },
              { key: 'room_type', title: 'Категория', render: (room) => room.room_type.name },
              {
                key: 'room_type',
                title: 'Цена за ночь',
                render: (room) => formatPrice(room.room_type.price_per_night),
              },
              {
                key: 'status',
                title: sortTitle('status', 'Состояние'),
                render: (room) => roomStatusNames[room.status],
              },
              {
                key: 'id',
                title: 'Действия',
                render: (room) => (
                  <div className={styles.rowActions}>
                    <Link to={`/rooms/${room.id}/edit`}>
                      <Button variant="secondary">Редактировать</Button>
                    </Link>
                    <Button
                      variant="danger"
                      onClick={() => handleDelete(room)}
                      disabled={deletingId === room.id}
                    >
                      {deletingId === room.id ? 'Удаление...' : 'Удалить'}
                    </Button>
                  </div>
                ),
              },
            ]}
            data={data.items}
            emptyText={appliedSearch || status ? 'Ничего не найдено' : 'Номеров пока нет'}
          />
          <Pagination page={page} totalPages={data.total_pages} total={data.total} onChange={setPage} />
        </>
      )}
    </div>
  )
}
