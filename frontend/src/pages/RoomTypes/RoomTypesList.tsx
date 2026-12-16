import { useEffect, useState } from 'react'
import axios from 'axios'
import { Link, useSearchParams } from 'react-router-dom'
import { roomTypesApi } from '../../api/roomTypes'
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
import type { RoomType } from '../../types/roomType'
import { handleApiError } from '../../utils/apiErrorHandler'
import { formatPrice } from '../../utils/labels'
import { buildSearchParams, searchValue, toNumber } from '../../utils/searchParams'
import styles from '../Page.module.css'
import { RoomTypesFilters } from './RoomTypesFilters'
import type { RoomTypeFilters } from './RoomTypesFilters'

const perPage = 10

const emptyFilters: RoomTypeFilters = { search: '', min_capacity: '', min_price: '', max_price: '' }

export function RoomTypesList() {
  const showNotification = useNotification()
  const { hasRole } = useAuth()
  const canEdit = hasRole('manager')
  const [searchParams, setSearchParams] = useSearchParams()

  const [data, setData] = useState<PaginatedResponse<RoomType> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Начальные значения берём из адресной строки, чтобы ссылка
  // /room-types?min_price=3000 сразу открывалась с этим фильтром
  const [filters, setFilters] = useState<RoomTypeFilters>({
    search: searchParams.get('search') ?? '',
    min_capacity: searchParams.get('min_capacity') ?? '',
    min_price: searchParams.get('min_price') ?? '',
    max_price: searchParams.get('max_price') ?? '',
  })
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1)
  const [sortBy, setSortBy] = useState(searchParams.get('sort_by') ?? 'id')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>(
    searchParams.get('sort_order') === 'desc' ? 'desc' : 'asc',
  )

  // Все поля здесь вводятся с клавиатуры, поэтому запрос отправляем
  // только через 500 мс после последнего нажатия
  const debouncedFilters = useDebounce(filters, 500)
  const search = searchValue(debouncedFilters.search)
  const minCapacity = debouncedFilters.min_capacity
  const minPrice = debouncedFilters.min_price
  const maxPrice = debouncedFilters.max_price

  // Проверяем диапазон до отправки, чтобы не делать заведомо ошибочный запрос
  const priceError =
    minPrice !== '' && maxPrice !== '' && Number(minPrice) > Number(maxPrice)
      ? 'Цена "от" больше цены "до"'
      : ''

  const [deletingId, setDeletingId] = useState<number | null>(null)
  // Увеличиваем, чтобы перезагрузить список (после удаления или по кнопке "Повторить")
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    // Пока диапазон задан неверно, запрос не отправляем, а таблицу скрываем
    if (priceError) return
    // Если пользователь уйдёт со страницы или поменяет фильтр до ответа сервера,
    // старый запрос отменится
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
            search: search || undefined,
            min_capacity: toNumber(minCapacity),
            min_price: toNumber(minPrice),
            max_price: toNumber(maxPrice),
          },
          controller.signal,
        )
        setData(result)
      } catch (err) {
        if (axios.isCancel(err)) return
        setError(handleApiError(err))
        showNotification('Не удалось загрузить категории', 'error')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadRoomTypes()
    return () => controller.abort()
  }, [page, sortBy, sortOrder, search, minCapacity, minPrice, maxPrice, priceError, reloadKey, showNotification])

  // Записываем применённые фильтры, страницу и сортировку в адресную строку,
  // чтобы ссылкой можно было поделиться. replace: не создаём запись в истории
  // браузера на каждое изменение фильтра
  useEffect(() => {
    const params = buildSearchParams({
      search,
      min_capacity: minCapacity,
      min_price: minPrice,
      max_price: maxPrice,
      page: page > 1 ? page : '',
      sort_by: sortBy !== 'id' ? sortBy : '',
      sort_order: sortOrder !== 'asc' ? sortOrder : '',
    })
    // Меняем адрес, только если он действительно изменился
    if (params.toString() !== searchParams.toString()) {
      setSearchParams(params, { replace: true })
    }
  }, [search, minCapacity, minPrice, maxPrice, page, sortBy, sortOrder, searchParams, setSearchParams])

  // При изменении любого фильтра возвращаемся на первую страницу:
  // на странице 3 после фильтрации может не остаться записей
  function handleFilterChange(name: keyof RoomTypeFilters, value: string) {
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

  // Плашки показываем по применённым фильтрам, а не по тому, что ещё набирается
  const activeFilters: ActiveFilter[] = []
  if (search) activeFilters.push({ key: 'search', label: `Поиск: ${search}` })
  if (minCapacity) activeFilters.push({ key: 'min_capacity', label: `Мест от: ${minCapacity}` })
  if (minPrice) activeFilters.push({ key: 'min_price', label: `Цена от: ${minPrice}` })
  if (maxPrice) activeFilters.push({ key: 'max_price', label: `Цена до: ${maxPrice}` })

  const hasFilters = activeFilters.length > 0

  return (
    <div>
      <div className={styles.header}>
        <h1>Категории номеров</h1>
        {canEdit && (
          <Link to="/room-types/new">
            <Button>Добавить категорию</Button>
          </Link>
        )}
      </div>

      <RoomTypesFilters filters={filters} onChange={handleFilterChange} onReset={handleReset} />

      <div className={styles.filterErrors}>
        {filters.search.trim().length === 1 && (
          <span className={styles.fieldError}>Для поиска введите хотя бы 2 символа</span>
        )}
        {priceError && <span className={styles.fieldError}>{priceError}</span>}
      </div>

      <ActiveFilters
        filters={activeFilters}
        onRemove={(key) => handleFilterChange(key as keyof RoomTypeFilters, '')}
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

      {!loading && !priceError && data && data.items.length === 0 && (
        hasFilters ? (
          <EmptyState
            title="Ничего не найдено"
            description="Попробуйте изменить параметры фильтра"
            action={<Button onClick={handleReset}>Сбросить фильтры</Button>}
          />
        ) : (
          <EmptyState title="Категорий пока нет" />
        )
      )}

      {!loading && !priceError && data && data.items.length > 0 && (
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
              // Изменять и удалять может только менеджер, остальные видят список
              ...(canEdit
                ? [
                  {
                    key: 'id' as const,
                    title: 'Действия',
                    render: (roomType: RoomType) => (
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
