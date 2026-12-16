import { useEffect, useState } from 'react'
import axios from 'axios'
import { Link, useParams } from 'react-router-dom'
import { bookingsApi } from '../../api/bookings'
import type { BookingAction } from '../../api/bookings'
import { reportsApi } from '../../api/reports'
import { useNotification } from '../../components/Notification/NotificationContext'
import { Button } from '../../components/ui/Button'
import { Loader } from '../../components/ui/Loader'
import { Table } from '../../components/ui/Table'
import { useAuth } from '../../contexts/AuthContext'
import type { Booking, BookingStatus, Payment } from '../../types/booking'
import { handleApiError } from '../../utils/apiErrorHandler'
import { downloadBlob } from '../../utils/download'
import { formatDate, formatPrice, paymentMethodNames } from '../../utils/labels'
import pageStyles from '../Page.module.css'
import styles from './Bookings.module.css'
import { StatusBadge } from './StatusBadge'

// Какие действия доступны в каждом статусе (как ALLOWED_TRANSITIONS на backend)
const actionsByStatus: Record<BookingStatus, { action: BookingAction; title: string }[]> = {
  pending: [
    { action: 'confirm', title: 'Подтвердить' },
    { action: 'cancel', title: 'Отменить' },
  ],
  confirmed: [
    { action: 'check-in', title: 'Заселить' },
    { action: 'cancel', title: 'Отменить' },
  ],
  checked_in: [{ action: 'check-out', title: 'Выселить' }],
  checked_out: [],
  cancelled: [],
}

const actionMessages: Record<BookingAction, string> = {
  confirm: 'Бронь подтверждена',
  'check-in': 'Гость заселён',
  'check-out': 'Гость выехал',
  cancel: 'Бронь отменена',
}

export function BookingDetails() {
  const { id } = useParams<{ id: string }>()
  const bookingId = Number(id)
  const showNotification = useNotification()
  const { hasRole } = useAuth()

  const [booking, setBooking] = useState<Booking | null>(null)
  const [payments, setPayments] = useState<Payment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  // Сегодняшняя дата ГГГГ-ММ-ДД по местному времени, считаем один раз
  const [today] = useState(() => new Date().toLocaleDateString('sv-SE'))
  const [runningAction, setRunningAction] = useState<BookingAction | null>(null)
  const [downloading, setDownloading] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    async function loadBooking() {
      try {
        setLoading(true)
        setError(null)
        const [bookingData, paymentsData] = await Promise.all([
          bookingsApi.getById(bookingId, controller.signal),
          bookingsApi.getPayments(bookingId, controller.signal),
        ])
        setBooking(bookingData)
        setPayments(paymentsData)
      } catch (err) {
        if (axios.isCancel(err)) return
        setError(handleApiError(err, { 404: 'Бронь не найдена' }))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadBooking()
    return () => controller.abort()
  }, [bookingId, reloadKey])

  async function handleAction(action: BookingAction, title: string) {
    if (action === 'cancel' && !confirm('Отменить бронь?')) {
      return
    }
    try {
      setRunningAction(action)
      setBooking(await bookingsApi.changeStatus(bookingId, action))
      showNotification(actionMessages[action], 'success')
    } catch (err) {
      showNotification(`${title}: ${handleApiError(err)}`, 'error')
    } finally {
      setRunningAction(null)
    }
  }

  async function handleDownloadPDF() {
    try {
      setDownloading(true)
      const blob = await reportsApi.getInvoicePDF(bookingId)
      downloadBlob(blob, `invoice-${bookingId}.pdf`)
    } catch (err) {
      showNotification(`Не удалось сформировать счёт: ${handleApiError(err)}`, 'error')
    } finally {
      setDownloading(false)
    }
  }

  if (loading) {
    return <Loader />
  }

  if (error || !booking) {
    return (
      <div>
        <div className={pageStyles.error}>
          {error}
          <Button variant="secondary" onClick={() => setReloadKey(reloadKey + 1)}>
            Повторить
          </Button>
        </div>
        <Link to="/bookings">К списку броней</Link>
      </div>
    )
  }

  // Какие кнопки показать этому пользователю (как права на backend):
  // администратор выполняет любые действия, гость может только отменить
  // свою бронь до дня заезда, менеджер брони не меняет
  const actions = actionsByStatus[booking.status].filter(
    ({ action }) =>
      hasRole('admin') || (action === 'cancel' && hasRole('guest') && today < booking.check_in),
  )

  const paid = payments.reduce((sum, payment) => sum + Number(payment.amount), 0)
  const toPay = Math.max(Number(booking.total_price) - paid, 0)

  return (
    <div>
      <div className={pageStyles.header}>
        <h1>Бронь №{booking.id}</h1>
        <Button onClick={handleDownloadPDF} disabled={downloading}>
          {downloading ? 'Формируем счёт...' : 'Скачать счёт (PDF)'}
        </Button>
      </div>

      <div className={styles.info}>
        <div>
          <span className={styles.label}>Статус</span>
          <StatusBadge status={booking.status} />
        </div>
        <div>
          <span className={styles.label}>Гость</span>
          {booking.guest.full_name}, {booking.guest.email}
        </div>
        <div>
          <span className={styles.label}>Даты</span>
          {formatDate(booking.check_in)} – {formatDate(booking.check_out)}, ночей: {booking.nights}
        </div>
        <div>
          <span className={styles.label}>Стоимость</span>
          {formatPrice(booking.total_price)}
        </div>
        <div>
          <span className={styles.label}>Оплачено</span>
          {formatPrice(String(paid))}
          {toPay > 0 && <span className={styles.toPay}> (осталось {formatPrice(String(toPay))})</span>}
        </div>
      </div>

      {actions.length > 0 && (
        <div className={pageStyles.actions}>
          {actions.map(({ action, title }) => (
            <Button
              key={action}
              variant={action === 'cancel' ? 'danger' : 'primary'}
              disabled={runningAction !== null}
              onClick={() => handleAction(action, title)}
            >
              {runningAction === action ? 'Подождите...' : title}
            </Button>
          ))}
        </div>
      )}

      <h2 className={styles.subtitle}>Номера</h2>
      <Table
        columns={[
          { key: 'room_number', title: 'Номер' },
          { key: 'room_type', title: 'Категория' },
          {
            key: 'price_per_night',
            title: 'Цена за ночь',
            render: (item) => formatPrice(item.price_per_night),
          },
        ]}
        data={booking.items}
      />

      <h2 className={styles.subtitle}>Оплаты</h2>
      <Table
        columns={[
          { key: 'paid_at', title: 'Дата', render: (payment) => new Date(payment.paid_at).toLocaleString('ru-RU') },
          { key: 'method', title: 'Способ', render: (payment) => paymentMethodNames[payment.method] },
          { key: 'amount', title: 'Сумма', render: (payment) => formatPrice(payment.amount) },
        ]}
        data={payments}
        emptyText="Оплат пока нет"
      />

      <p>
        <Link to="/bookings">К списку броней</Link>
      </p>
    </div>
  )
}
