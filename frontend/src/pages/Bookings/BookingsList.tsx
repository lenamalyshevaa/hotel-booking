import { useEffect, useState } from 'react'
import axios from 'axios'
import { Link } from 'react-router-dom'
import { bookingsApi } from '../../api/bookings'
import { useNotification } from '../../components/Notification/NotificationContext'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Loader } from '../../components/ui/Loader'
import { Pagination } from '../../components/ui/Pagination'
import { SortHeader } from '../../components/ui/SortHeader'
import { Table } from '../../components/ui/Table'
import type { Booking, BookingStatus } from '../../types/booking'
import type { PaginatedResponse } from '../../types/common'
import { handleApiError } from '../../utils/apiErrorHandler'
import { bookingStatusNames, formatDate, formatPrice } from '../../utils/labels'
import styles from '../Page.module.css'
import { StatusBadge } from './StatusBadge'

const perPage = 10

export function BookingsList() {
  const showNotification = useNotification()

  const [data, setData] = useState<PaginatedResponse<Booking> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [status, setStatus] = useState<BookingStatus | ''>('')
  const [page, setPage] = useState(1)
  // Сначала новые брони
  const [sortBy, setSortBy] = useState('id')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')

  useEffect(() => {
    const controller = new AbortController()

    async function loadBookings() {
      try {
        setLoading(true)
        setError(null)
        const result = await bookingsApi.getAll(
          {
            page,
            per_page: perPage,
            sort_by: sortBy,
            sort_order: sortOrder,
            status: status || undefined,
          },
          controller.signal,
        )
        setData(result)
      } catch (err) {
        if (axios.isCancel(err)) return
        setError(handleApiError(err))
        showNotification('Не удалось загрузить брони', 'error')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadBookings()
    return () => controller.abort()
  }, [page, sortBy, sortOrder, status, reloadKey, showNotification])

  function handleSort(field: string) {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
    } else {
      setSortBy(field)
      setSortOrder('asc')
    }
    setPage(1)
  }

  function sortTitle(field: string, title: string) {
    return <SortHeader field={field} title={title} sortBy={sortBy} sortOrder={sortOrder} onSort={handleSort} />
  }

  return (
    <div>
      <div className={styles.header}>
        <h1>Брони</h1>
      </div>

      <div className={styles.filters}>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as BookingStatus | '')
            setPage(1)
          }}
        >
          <option value="">Все статусы</option>
          {Object.entries(bookingStatusNames).map(([value, title]) => (
            <option key={value} value={value}>
              {title}
            </option>
          ))}
        </select>
      </div>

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
        <EmptyState title={status ? 'Броней с таким статусом нет' : 'Броней пока нет'} />
      )}

      {!loading && data && data.items.length > 0 && (
        <>
          <Table
            columns={[
              { key: 'id', title: sortTitle('id', '№') },
              { key: 'guest', title: 'Гость', render: (booking) => booking.guest.full_name },
              {
                key: 'items',
                title: 'Номера',
                render: (booking) => booking.items.map((item) => item.room_number).join(', '),
              },
              {
                key: 'check_in',
                title: sortTitle('check_in', 'Даты'),
                render: (booking) => (
                  <span className={styles.nowrap}>
                    {formatDate(booking.check_in)} – {formatDate(booking.check_out)}
                  </span>
                ),
              },
              {
                key: 'total_price',
                title: sortTitle('total_price', 'Стоимость'),
                render: (booking) => <span className={styles.nowrap}>{formatPrice(booking.total_price)}</span>,
              },
              { key: 'status', title: 'Статус', render: (booking) => <StatusBadge status={booking.status} /> },
              {
                key: 'id',
                title: '',
                render: (booking) => (
                  <Link to={`/bookings/${booking.id}`}>
                    <Button variant="secondary">Открыть</Button>
                  </Link>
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
