import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import axios from 'axios'
import { useNavigate, useParams } from 'react-router-dom'
import { roomTypesApi } from '../../api/roomTypes'
import { roomsApi } from '../../api/rooms'
import { useNotification } from '../../components/Notification/NotificationContext'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Loader } from '../../components/ui/Loader'
import type { RoomCreate, RoomStatus } from '../../types/room'
import type { RoomType } from '../../types/roomType'
import { getErrorField, handleApiError } from '../../utils/apiErrorHandler'
import { formatPrice } from '../../utils/labels'
import styles from '../Page.module.css'

export function RoomForm() {
  const { id } = useParams()
  const isEdit = !!id
  const navigate = useNavigate()
  const showNotification = useNotification()

  const [formData, setFormData] = useState({
    number: '',
    floor: '',
    room_type_id: '',
    status: 'available' as RoomStatus,
  })
  // Категории для выпадающего списка
  const [roomTypes, setRoomTypes] = useState<RoomType[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    async function loadData() {
      try {
        // Категорий в отеле немного, 100 хватит, чтобы показать все
        const types = await roomTypesApi.getAll(
          { per_page: 100, sort_by: 'name' },
          controller.signal,
        )
        setRoomTypes(types.items)

        if (id) {
          const room = await roomsApi.getById(Number(id), controller.signal)
          setFormData({
            number: room.number,
            floor: String(room.floor),
            room_type_id: String(room.room_type.id),
            status: room.status,
          })
        }
      } catch (err) {
        if (axios.isCancel(err)) return
        setErrors({ general: handleApiError(err, { 404: 'Номер не найден' }) })
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadData()
    return () => controller.abort()
  }, [id])

  function validate() {
    const newErrors: Record<string, string> = {}
    if (!formData.number.trim()) newErrors.number = 'Номер обязателен'
    else if (formData.number.trim().length > 10) newErrors.number = 'Не длиннее 10 символов'
    const floor = Number(formData.floor)
    if (formData.floor === '' || !Number.isInteger(floor) || floor < 0 || floor > 200) {
      newErrors.floor = 'Целое число от 0 до 200'
    }
    if (!formData.room_type_id) newErrors.room_type_id = 'Выберите категорию'
    return newErrors
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const newErrors = validate()
    setErrors(newErrors)
    if (Object.keys(newErrors).length > 0) return

    const payload: RoomCreate = {
      number: formData.number.trim(),
      floor: Number(formData.floor),
      room_type_id: Number(formData.room_type_id),
      status: formData.status,
    }

    try {
      setSaving(true)
      if (isEdit) {
        await roomsApi.update(Number(id), payload)
        showNotification('Номер сохранён', 'success')
      } else {
        await roomsApi.create(payload)
        showNotification('Номер создан', 'success')
      }
      navigate('/rooms')
    } catch (err) {
      const message = handleApiError(err, {
        400: 'Выбранная категория не найдена',
        409: 'Номер с таким названием уже существует',
      })
      const field = getErrorField(err)
      if (field && field in formData) {
        setErrors({ [field]: message })
      } else {
        setErrors({ general: message })
      }
      showNotification(message, 'error')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <Loader />

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h1>{isEdit ? 'Редактировать номер' : 'Новый номер'}</h1>
      {errors.general && <div className={styles.error}>{errors.general}</div>}
      <Input
        label="Номер"
        value={formData.number}
        placeholder="101"
        onChange={(value) => setFormData({ ...formData, number: value })}
        error={errors.number}
      />
      <Input
        label="Этаж"
        type="number"
        value={formData.floor}
        onChange={(value) => setFormData({ ...formData, floor: value })}
        error={errors.floor}
      />
      <label className={styles.field}>
        Категория
        <select
          value={formData.room_type_id}
          onChange={(e) => setFormData({ ...formData, room_type_id: e.target.value })}
        >
          <option value="">Выберите категорию</option>
          {roomTypes.map((roomType) => (
            <option key={roomType.id} value={roomType.id}>
              {roomType.name}, до {roomType.capacity} чел., {formatPrice(roomType.price_per_night)}
            </option>
          ))}
        </select>
        {errors.room_type_id && <span className={styles.fieldError}>{errors.room_type_id}</span>}
      </label>
      <label className={styles.field}>
        Состояние
        <select
          value={formData.status}
          onChange={(e) => setFormData({ ...formData, status: e.target.value as RoomStatus })}
        >
          <option value="available">Доступен</option>
          <option value="maintenance">На ремонте</option>
        </select>
      </label>
      <div className={styles.actions}>
        <Button type="submit" disabled={saving}>
          {saving ? 'Сохранение...' : 'Сохранить'}
        </Button>
        <Button variant="secondary" onClick={() => navigate('/rooms')}>
          Отмена
        </Button>
      </div>
    </form>
  )
}
