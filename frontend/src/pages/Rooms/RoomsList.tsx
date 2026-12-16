import { useEffect, useState } from 'react'
import axios from 'axios'
import { Link, useSearchParams } from 'react-router-dom'
import { roomTypesApi } from '../../api/roomTypes'
import { roomsApi } from '../../api/rooms'
import { useNotification } from '../../components/Notification/NotificationContext'
import { ActiveFilters } from '../../components/ui/ActiveFilters'
import type { ActiveFilter } from '../../components/ui/ActiveFilters'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Loader } from '../../components/ui/Loader'
import { Pagination } from '../../components/ui/Pagination'
import { SortHeader } from '../../components/ui/SortHeader'
import { Table } from '../../components/ui/Table'
import { useAuth } from '../../contexts/AuthContext'
import { useDebounce } from '../../hooks/useDebounce'
import type { PaginatedResponse } from '../../types/common'
import type { Room, RoomStatus } from '../../types/room'
import type { RoomType } from '../../types/roomType'
import { handleApiError } from '../../utils/apiErrorHandler'
import { formatPrice, roomStatusNames } from '../../utils/labels'
import { buildSearchParams, searchValue, toNumber } from '../../utils/searchParams'
import styles from '../Page.module.css'
import { RoomsFilters } from './RoomsFilters'
import type { RoomFilters } from './RoomsFilters'

const perPage = 10

const emptyFilters: RoomFilters = { search: '', status: '', room_type_id: '', floor: '', min_capacity: '' }

export function RoomsList() {
  const showNotification = useNotification()
  const { hasRole } = useAuth()
  const canEdit = hasRole('manager')
  const [searchParams, setSearchParams] = useSearchParams()

  const [data, setData] = useState<PaginatedResponse<Room> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Категории нужны для выпадающего списка в фильтре и для подписи в плашке
  const [roomTypes, setRoomTypes] = useState<RoomType[]>([])

  // Начальные значения берём из адресной строки
  const [filters, setFilters] = useState<RoomFilters>({
    search: searchParams.get('search') ?? '',
    status: searchParams.get('status') ?? '',
    room_type_id: searchParams.get('room_type_id') ?? '',
    floor: searchParams.get('floor') ?? '',
    min_capacity: searchParams.get('min_capacity') ?? '',
  })
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1)
  const [sortBy, setSortBy] = useState(searchParams.get('sort_by') ?? 'number')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>(
    searchParams.get('sort_order') === 'desc' ? 'desc' : 'asc',
  )

  // Поля, которые вводятся с клавиатуры, применяем через 500 мс после ввода.
  // Выпадающие списки применяем сразу: там одно действие, а не много нажатий
  const search = searchValue(useDebounce(filters.search, 500))
  const floor = useDebounce(filters.floor, 500)
  const minCapacity = useDebounce(filters.min_capacity, 500)
  const status = filters.status
  const roomTypeId = filters.room_type_id

  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  // Категории загружаем один раз при открытии страницы
  useEffect(() => {
    const controller = new AbortController()

    async function loadRoomTypes() {
      try {
        const result = await roomTypesApi.getAll(
          { per_page: 100, sort_by: 'name' },
          controller.signal,
        )
        setRoomTypes(result.items)
      } catch (err) {
        if (axios.isCancel(err)) return
        showNotification('Не удалось загрузить список категорий', 'error')
      }
    }

    loadRoomTypes()
    return () => controller.abort()
  }, [showNotification])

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
            search: search || undefined,
            status: (status as RoomStatus) || undefined,
            room_type_id: toNumber(roomTypeId),
            floor: toNumber(floor),
            min_capacity: toNumber(minCapacity),
          },
          controller.signal,
        )
        setData(result)
      } catch (err) {
        if (axios.isCancel(err)) return
        setError(handleApiError(err))
        showNotification('Не удалось загрузить номера', 'error')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadRooms()
    return () => controller.abort()
  }, [page, sortBy, sortOrder, search, status, roomTypeId, floor, minCapacity, reloadKey, showNotification])

  // Применённые фильтры, страница и сортировка -> адресная строка
  useEffect(() => {
    const params = buildSearchParams({
      search,
      status,
      room_type_id: roomTypeId,
      floor,
      min_capacity: minCapacity,
      page: page > 1 ? page : '',
      sort_by: sortBy !== 'number' ? sortBy : '',
      sort_order: sortOrder !== 'asc' ? sortOrder : '',
    })
    // Меняем адрес, только если он действительно изменился
    if (params.toString() !== searchParams.toString()) {
      setSearchParams(params, { replace: true })
    }
  }, [search, status, roomTypeId, floor, minCapacity, page, sortBy, sortOrder, searchParams, setSearchParams])

  // При изменении фильтра возвращаемся на первую страницу
  function handleFilterChange(name: keyof RoomFilters, value: string) {
    setFilters((prev) => ({ ...prev, [name]: value }))
    setPage(1)
  }

  function handleReset() {
    setFilters(emptyFilters)
    setPage(1)
  }

  function handleSort(field: string) {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
    } else {
      setSortBy(field)
      setSortOrder('asc')
    }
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

  const activeFilters: ActiveFilter[] = []
  if (search) activeFilters.push({ key: 'search', label: `Поиск: ${search}` })
  if (status) {
    activeFilters.push({ key: 'status', label: `Состояние: ${roomStatusNames[status as RoomStatus] ?? status}` })
  }
  if (roomTypeId) {
    // Пока категории не загрузились, показываем id
    const roomType = roomTypes.find((rt) => String(rt.id) === roomTypeId)
    activeFilters.push({ key: 'room_type_id', label: `Категория: ${roomType ? roomType.name : roomTypeId}` })
  }
  if (floor) activeFilters.push({ key: 'floor', label: `Этаж: ${floor}` })
  if (minCapacity) activeFilters.push({ key: 'min_capacity', label: `Мест от: ${minCapacity}` })

  const hasFilters = activeFilters.length > 0

  return (
    <div>
      <div className={styles.header}>
        <h1>Номера</h1>
        {canEdit && (
          <Link to="/rooms/new">
            <Button>Добавить номер</Button>
          </Link>
        )}
      </div>

      <RoomsFilters
        filters={filters}
        roomTypes={roomTypes}
        onChange={handleFilterChange}
        onReset={handleReset}
      />

      <div className={styles.filterErrors}>
        {filters.search.trim().length === 1 && (
          <span className={styles.fieldError}>Для поиска введите хотя бы 2 символа</span>
        )}
      </div>

      <ActiveFilters
        filters={activeFilters}
        onRemove={(key) => handleFilterChange(key as keyof RoomFilters, '')}
        onClear={handleReset}
      />

      {error && (
        <div className={styles.error}>
          {error}
          <Button variant="secondary" onClick={() => setReloadKey(reloadKey + 1)}>
            Повторить
          </Button>
        </div>
      )}

      {loading && <Loader />}

      {!loading && data && data.items.length === 0 && (
        hasFilters ? (
          <EmptyState
            title="Ничего не найдено"
            description="Попробуйте изменить параметры фильтра"
            action={<Button onClick={handleReset}>Сбросить фильтры</Button>}
          />
        ) : (
          <EmptyState title="Номеров пока нет" />
        )
      )}

      {!loading && data && data.items.length > 0 && (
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
              // Изменять и удалять может только менеджер, остальные видят список
              ...(canEdit
                ? [
                  {
                    key: 'id' as const,
                    title: 'Действия',
                    render: (room: Room) => (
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
                ]
                : []),
            ]}
            data={data.items}
          />
          <Pagination page={page} totalPages={data.total_pages} total={data.total} onChange={setPage} />
        </>
      )}
    </div>
  )
}
