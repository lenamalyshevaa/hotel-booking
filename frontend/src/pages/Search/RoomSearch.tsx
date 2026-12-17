import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import axios from 'axios'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { bookingsApi } from '../../api/bookings'
import { roomTypesApi } from '../../api/roomTypes'
import { roomsApi } from '../../api/rooms'
import { useNotification } from '../../components/Notification/NotificationContext'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Loader } from '../../components/ui/Loader'
import { Table } from '../../components/ui/Table'
import { useAuth } from '../../contexts/AuthContext'
import type { AvailableRoom, AvailableRooms } from '../../types/room'
import type { RoomType } from '../../types/roomType'
import { getErrorField, handleApiError } from '../../utils/apiErrorHandler'
import { daysFromToday, nightsText } from '../../utils/dates'
import { formatDate, formatPrice } from '../../utils/labels'
import styles from '../Page.module.css'

type FieldErrors = { check_in?: string; check_out?: string }

// Проверка дат до запроса: те же правила, что на backend
function validate(checkIn: string, checkOut: string): FieldErrors {
  const errors: FieldErrors = {}
  // Строки ГГГГ-ММ-ДД можно сравнивать как текст
  if (!checkIn) errors.check_in = 'Укажите дату заезда'
  else if (checkIn < daysFromToday(0)) errors.check_in = 'Дата заезда не может быть в прошлом'
  if (!checkOut) errors.check_out = 'Укажите дату выезда'
  else if (checkIn && checkOut <= checkIn) errors.check_out = 'Выезд должен быть позже заезда'
  return errors
}

export function RoomSearch() {
  const showNotification = useNotification()
  const navigate = useNavigate()
  const { hasRole } = useAuth()
  const isGuest = hasRole('guest')

  // Параметры поиска хранятся в URL: после брони можно вернуться
  // кнопкой «Назад» к тем же результатам, а ссылкой можно поделиться.
  // Без параметров ищем с сегодня на одну ночь.
  const [searchParams, setSearchParams] = useSearchParams()
  const checkIn = searchParams.get('check_in') || daysFromToday(0)
  const checkOut = searchParams.get('check_out') || daysFromToday(1)
  const capacity = searchParams.get('capacity') || ''
  const roomTypeId = searchParams.get('room_type_id') || ''

  // Даты из URL тоже проверяем: например, открыли старую ссылку с прошедшей датой
  const urlErrors = validate(checkIn, checkOut)
  const urlValid = Object.keys(urlErrors).length === 0

  // Поля формы отдельно от URL: поиск запускается только кнопкой «Найти»
  const [form, setForm] = useState({ checkIn, checkOut, capacity, roomTypeId })
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const shownErrors = { ...urlErrors, ...fieldErrors }

  const [roomTypes, setRoomTypes] = useState<RoomType[]>([])
  const [result, setResult] = useState<AvailableRooms | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  // id номера, который сейчас бронируется, чтобы заблокировать кнопку
  const [bookingRoomId, setBookingRoomId] = useState<number | null>(null)

  // Категории для выпадающего списка
  useEffect(() => {
    const controller = new AbortController()
    roomTypesApi
      .getAll({ per_page: 100, sort_by: 'price_per_night', sort_order: 'asc' }, controller.signal)
      .then((data) => setRoomTypes(data.items))
      .catch((err) => {
        if (!axios.isCancel(err)) showNotification('Не удалось загрузить категории', 'error')
      })
    return () => controller.abort()
  }, [showNotification])

  // Поиск при каждом изменении параметров в URL
  useEffect(() => {
    if (!urlValid) return

    const controller = new AbortController()

    async function search() {
      try {
        setLoading(true)
        setError(null)
        const data = await roomsApi.getAvailable(
          {
            check_in: checkIn,
            check_out: checkOut,
            capacity: capacity ? Number(capacity) : undefined,
            room_type_id: roomTypeId ? Number(roomTypeId) : undefined,
          },
          controller.signal,
        )
        setResult(data)
      } catch (err) {
        if (axios.isCancel(err)) return
        const message = handleApiError(err)
        const field = getErrorField(err)
        if (field === 'check_in' || field === 'check_out') {
          setFieldErrors({ [field]: message })
        } else {
          setError(message)
          showNotification('Не удалось найти номера', 'error')
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    search()
    return () => controller.abort()
  }, [checkIn, checkOut, capacity, roomTypeId, urlValid, reloadKey, showNotification])

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const errors = validate(form.checkIn, form.checkOut)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    const params: Record<string, string> = { check_in: form.checkIn, check_out: form.checkOut }
    if (form.capacity) params.capacity = form.capacity
    if (form.roomTypeId) params.room_type_id = form.roomTypeId
    setSearchParams(params)
    // Тот же поиск ещё раз (например, после чужой брони): URL не изменится,
    // поэтому перезапускаем загрузку вручную
    setReloadKey((key) => key + 1)
  }

  async function handleBook(room: AvailableRoom) {
    if (!result) return
    const text =
      `Забронировать номер ${room.number} (${room.room_type.name}) ` +
      `с ${formatDate(result.check_in)} по ${formatDate(result.check_out)} ` +
      `за ${formatPrice(room.total_price)}?`
    if (!window.confirm(text)) return

    try {
      setBookingRoomId(room.id)
      const booking = await bookingsApi.create({
        room_ids: [room.id],
        check_in: result.check_in,
        check_out: result.check_out,
      })
      showNotification(`Номер ${room.number} забронирован`, 'success')
      navigate(`/bookings/${booking.id}`)
    } catch (err) {
      // 409: номер успели забронировать, пока гость смотрел список
      showNotification(handleApiError(err), 'error')
      setReloadKey((key) => key + 1)
    } finally {
      setBookingRoomId(null)
    }
  }

  return (
    <div>
      <div className={styles.header}>
        <h1>Поиск номеров</h1>
      </div>

      <form className={styles.filters} onSubmit={handleSubmit} noValidate>
        <label className={styles.filterLabel}>
          Заезд
          <input
            type="date"
            className={styles.date}
            value={form.checkIn}
            min={daysFromToday(0)}
            onChange={(e) => setForm({ ...form, checkIn: e.target.value })}
          />
        </label>
        <label className={styles.filterLabel}>
          Выезд
          <input
            type="date"
            className={styles.date}
            value={form.checkOut}
            min={form.checkIn || daysFromToday(1)}
            onChange={(e) => setForm({ ...form, checkOut: e.target.value })}
          />
        </label>
        <select value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })}>
          <option value="">Гостей: любое число</option>
          {[1, 2, 3, 4, 5, 6].map((count) => (
            <option key={count} value={count}>
              Гостей: {count}
            </option>
          ))}
        </select>
        <select value={form.roomTypeId} onChange={(e) => setForm({ ...form, roomTypeId: e.target.value })}>
          <option value="">Все категории</option>
          {roomTypes.map((roomType) => (
            <option key={roomType.id} value={roomType.id}>
              {roomType.name}
            </option>
          ))}
        </select>
        <Button type="submit">Найти</Button>
      </form>

      {(shownErrors.check_in || shownErrors.check_out) && (
        <div className={styles.filterErrors}>
          {shownErrors.check_in && <div className={styles.fieldError}>{shownErrors.check_in}</div>}
          {shownErrors.check_out && <div className={styles.fieldError}>{shownErrors.check_out}</div>}
        </div>
      )}

      {error && (
        <div className={styles.error}>
          {error}
          <Button variant="secondary" onClick={() => setReloadKey(reloadKey + 1)}>
            Повторить
          </Button>
        </div>
      )}

      {urlValid && loading && <Loader />}

      {urlValid && !loading && result && result.items.length === 0 && (
        <EmptyState
          title="Свободных номеров нет"
          description="Попробуйте другие даты, меньше гостей или другую категорию"
        />
      )}

      {urlValid && !loading && result && result.items.length > 0 && (
        <>
          <p className={styles.note}>
            Свободно номеров: {result.total}. С {formatDate(result.check_in)} по {formatDate(result.check_out)},{' '}
            {nightsText(result.nights)}.
            {!isGuest && ' Бронь создаёт гость в своём кабинете.'}
          </p>
          <Table
            columns={[
              { key: 'number', title: 'Номер' },
              { key: 'floor', title: 'Этаж' },
              { key: 'room_type', title: 'Категория', render: (room) => room.room_type.name },
              { key: 'id', title: 'Мест', render: (room) => room.room_type.capacity },
              {
                key: 'status',
                title: 'За ночь',
                render: (room) => <span className={styles.nowrap}>{formatPrice(room.room_type.price_per_night)}</span>,
              },
              {
                key: 'total_price',
                title: `За ${nightsText(result.nights)}`,
                render: (room) => (
                  <strong className={styles.nowrap}>{formatPrice(room.total_price)}</strong>
                ),
              },
              // Бронирует только гость: администратору нужно было бы выбрать гостя,
              // а списка пользователей у него нет (он есть только у менеджера)
              ...(isGuest
                ? [
                    {
                      key: 'id' as const,
                      title: '',
                      render: (room: AvailableRoom) => (
                        <Button onClick={() => handleBook(room)} disabled={bookingRoomId !== null}>
                          {bookingRoomId === room.id ? 'Бронируем...' : 'Забронировать'}
                        </Button>
                      ),
                    },
                  ]
                : []),
            ]}
            data={result.items}
          />
        </>
      )}
    </div>
  )
}
