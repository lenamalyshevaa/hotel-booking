import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import axios from 'axios'
import { Link } from 'react-router-dom'
import { roomTypesApi } from '../../api/roomTypes'
import { useNotification } from '../../components/Notification/NotificationContext'
import { Button } from '../../components/ui/Button'
import { Loader } from '../../components/ui/Loader'
import { Pagination } from '../../components/ui/Pagination'
import { SortHeader } from '../../components/ui/SortHeader'
import { Table } from '../../components/ui/Table'
import type { PaginatedResponse } from '../../types/common'
import type { RoomType } from '../../types/roomType'
import { handleApiError } from '../../utils/apiErrorHandler'
import { formatPrice } from '../../utils/labels'
import styles from '../Page.module.css'

const perPage = 10

export function RoomTypesList() {
  const showNotification = useNotification()

  const [data, setData] = useState<PaginatedResponse<RoomType> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [page, setPage] = useState(1)
  const [sortBy, setSortBy] = useState('id')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')
  // search - то, что набрано в поле, appliedSearch - то, по чему ищем
  // (обновляется по кнопке "Найти")
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')

  const [deletingId, setDeletingId] = useState<number | null>(null)
  // Увеличиваем, чтобы перезагрузить список (после удаления или по кнопке "Повторить")
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    // Если пользователь уйдёт со страницы до ответа сервера, запрос отменится
    const controller = new AbortController()

    async function loadRoomTypes() {
      try {
        setLoading(true)
        setError(null)
        const result = await roomTypesApi.getAll(
          {
            page,
            per_page: perPage,
            sort_by: sortBy,
            sort_order: sortOrder,
            search: appliedSearch || undefined,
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

    loadRoomTypes()
    return () => controller.abort()
  }, [page, sortBy, sortOrder, appliedSearch, reloadKey])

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
    // Сервер ищет от 2 символов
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
    setPage(1)
  }

  async function handleDelete(roomType: RoomType) {
    if (!confirm(`Удалить категорию "${roomType.name}"?`)) {
      return
    }
    try {
      setDeletingId(roomType.id)
      await roomTypesApi.delete(roomType.id)
      showNotification('Категория удалена', 'success')
      // Если удалили последнюю запись на странице, переходим на предыдущую
      if (data && data.items.length === 1 && page > 1) {
        setPage(page - 1)
      } else {
        setReloadKey(reloadKey + 1)
      }
    } catch (err) {
      showNotification(
        handleApiError(err, { 409: 'Нельзя удалить категорию: в ней есть номера' }),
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
        <h1>Категории номеров</h1>
        <Link to="/room-types/new">
          <Button>Добавить категорию</Button>
        </Link>
      </div>

      <form className={styles.filters} onSubmit={handleSearch}>
        <input
          type="text"
          placeholder="Поиск по названию и описанию"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Button type="submit">Найти</Button>
        {appliedSearch && (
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
              { key: 'name', title: sortTitle('name', 'Название') },
              { key: 'capacity', title: sortTitle('capacity', 'Вместимость') },
              {
                key: 'price_per_night',
                title: sortTitle('price_per_night', 'Цена за ночь'),
                render: (roomType) => formatPrice(roomType.price_per_night),
              },
              { key: 'description', title: 'Описание' },
              {
                key: 'id',
                title: 'Действия',
                render: (roomType) => (
                  <div className={styles.rowActions}>
                    <Link to={`/room-types/${roomType.id}/edit`}>
                      <Button variant="secondary">Редактировать</Button>
                    </Link>
                    <Button
                      variant="danger"
                      onClick={() => handleDelete(roomType)}
                      disabled={deletingId === roomType.id}
                    >
                      {deletingId === roomType.id ? 'Удаление...' : 'Удалить'}
                    </Button>
                  </div>
                ),
              },
            ]}
            data={data.items}
            emptyText={appliedSearch ? 'Ничего не найдено' : 'Категорий пока нет'}
          />
          <Pagination page={page} totalPages={data.total_pages} total={data.total} onChange={setPage} />
        </>
      )}
    </div>
  )
}
