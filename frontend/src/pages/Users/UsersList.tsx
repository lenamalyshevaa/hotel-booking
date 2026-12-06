import { useEffect, useState } from 'react'
import axios from 'axios'
import { Link, useSearchParams } from 'react-router-dom'
import { usersApi } from '../../api/users'
import { useNotification } from '../../components/Notification/NotificationContext'
import { ActiveFilters } from '../../components/ui/ActiveFilters'
import type { ActiveFilter } from '../../components/ui/ActiveFilters'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Loader } from '../../components/ui/Loader'
import { Pagination } from '../../components/ui/Pagination'
import { SortHeader } from '../../components/ui/SortHeader'
import { Table } from '../../components/ui/Table'
import { useDebounce } from '../../hooks/useDebounce'
import type { PaginatedResponse } from '../../types/common'
import type { User, UserRole } from '../../types/user'
import { handleApiError } from '../../utils/apiErrorHandler'
import { roleNames } from '../../utils/labels'
import { buildSearchParams, searchValue } from '../../utils/searchParams'
import styles from '../Page.module.css'
import { UsersFilters } from './UsersFilters'
import type { UserFilters } from './UsersFilters'

const perPage = 10

const emptyFilters: UserFilters = { search: '', role: '', has_bookings: '', created_from: '', created_to: '' }

// 2026-11-01 -> 01.11.2026 для подписи в плашке
function formatDate(value: string) {
  return value.split('-').reverse().join('.')
}

export function UsersList() {
  const showNotification = useNotification()
  const [searchParams, setSearchParams] = useSearchParams()

  const [data, setData] = useState<PaginatedResponse<User> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Начальные значения берём из адресной строки
  const [filters, setFilters] = useState<UserFilters>({
    search: searchParams.get('search') ?? '',
    role: searchParams.get('role') ?? '',
    has_bookings: searchParams.get('has_bookings') ?? '',
    created_from: searchParams.get('created_from') ?? '',
    created_to: searchParams.get('created_to') ?? '',
  })
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1)
  const [sortBy, setSortBy] = useState(searchParams.get('sort_by') ?? 'id')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>(
    searchParams.get('sort_order') === 'desc' ? 'desc' : 'asc',
  )

  // С задержкой применяем только поиск, остальные фильтры выбираются одним действием
  const search = searchValue(useDebounce(filters.search, 500))
  const { role, has_bookings: hasBookings, created_from: createdFrom, created_to: createdTo } = filters

  // Даты в формате ГГГГ-ММ-ДД можно сравнивать как строки
  const dateError =
    createdFrom !== '' && createdTo !== '' && createdFrom > createdTo
      ? 'Дата "с" позже даты "по"'
      : ''

  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    // Пока диапазон задан неверно, запрос не отправляем, а таблицу скрываем
    if (dateError) return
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
            search: search || undefined,
            role: (role as UserRole) || undefined,
            has_bookings: hasBookings === '' ? undefined : hasBookings === 'true',
            created_from: createdFrom || undefined,
            created_to: createdTo || undefined,
          },
          controller.signal,
        )
        setData(result)
      } catch (err) {
        if (axios.isCancel(err)) return
        setError(handleApiError(err))
        showNotification('Не удалось загрузить пользователей', 'error')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadUsers()
    return () => controller.abort()
  }, [page, sortBy, sortOrder, search, role, hasBookings, createdFrom, createdTo, dateError, reloadKey, showNotification])

  // Применённые фильтры, страница и сортировка -> адресная строка
  useEffect(() => {
    const params = buildSearchParams({
      search,
      role,
      has_bookings: hasBookings,
      created_from: createdFrom,
      created_to: createdTo,
      page: page > 1 ? page : '',
      sort_by: sortBy !== 'id' ? sortBy : '',
      sort_order: sortOrder !== 'asc' ? sortOrder : '',
    })
    // Меняем адрес, только если он действительно изменился
    if (params.toString() !== searchParams.toString()) {
      setSearchParams(params, { replace: true })
    }
  }, [search, role, hasBookings, createdFrom, createdTo, page, sortBy, sortOrder, searchParams, setSearchParams])

  // При изменении фильтра возвращаемся на первую страницу
  function handleFilterChange(name: keyof UserFilters, value: string) {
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

  const activeFilters: ActiveFilter[] = []
  if (search) activeFilters.push({ key: 'search', label: `Поиск: ${search}` })
  if (role) activeFilters.push({ key: 'role', label: `Роль: ${roleNames[role as UserRole] ?? role}` })
  if (hasBookings) {
    activeFilters.push({ key: 'has_bookings', label: hasBookings === 'true' ? 'Есть брони' : 'Нет броней' })
  }
  if (createdFrom) activeFilters.push({ key: 'created_from', label: `Зарегистрирован с: ${formatDate(createdFrom)}` })
  if (createdTo) activeFilters.push({ key: 'created_to', label: `Зарегистрирован по: ${formatDate(createdTo)}` })

  const hasFilters = activeFilters.length > 0

  return (
    <div>
      <div className={styles.header}>
        <h1>Пользователи</h1>
        <Link to="/users/new">
          <Button>Добавить пользователя</Button>
        </Link>
      </div>

      <UsersFilters filters={filters} onChange={handleFilterChange} onReset={handleReset} />

      <div className={styles.filterErrors}>
        {filters.search.trim().length === 1 && (
          <span className={styles.fieldError}>Для поиска введите хотя бы 2 символа</span>
        )}
        {dateError && <span className={styles.fieldError}>{dateError}</span>}
      </div>

      <ActiveFilters
        filters={activeFilters}
        onRemove={(key) => handleFilterChange(key as keyof UserFilters, '')}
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

      {!loading && !dateError && data && data.items.length === 0 && (
        hasFilters ? (
          <EmptyState
            title="Ничего не найдено"
            description="Попробуйте изменить параметры фильтра"
            action={<Button onClick={handleReset}>Сбросить фильтры</Button>}
          />
        ) : (
          <EmptyState title="Пользователей пока нет" />
        )
      )}

      {!loading && !dateError && data && data.items.length > 0 && (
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
          />
          <Pagination page={page} totalPages={data.total_pages} total={data.total} onChange={setPage} />
        </>
      )}
    </div>
  )
}
