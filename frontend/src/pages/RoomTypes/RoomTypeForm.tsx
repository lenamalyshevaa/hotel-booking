import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import axios from 'axios'
import { useNavigate, useParams } from 'react-router-dom'
import { roomTypesApi } from '../../api/roomTypes'
import { useNotification } from '../../components/Notification/NotificationContext'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Loader } from '../../components/ui/Loader'
import type { RoomTypeCreate } from '../../types/roomType'
import { getErrorField, handleApiError } from '../../utils/apiErrorHandler'
import styles from '../Page.module.css'

export function RoomTypeForm() {
  const { id } = useParams()
  const isEdit = !!id
  const navigate = useNavigate()
  const showNotification = useNotification()

  // Значения полей храним строками, как их отдают input, и переводим в числа при отправке
  const [formData, setFormData] = useState({
    name: '',
    capacity: '',
    price_per_night: '',
    description: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)

  // В режиме редактирования загружаем категорию и заполняем форму
  useEffect(() => {
    if (!id) return
    const controller = new AbortController()

    async function loadRoomType(roomTypeId: number) {
      try {
        const roomType = await roomTypesApi.getById(roomTypeId, controller.signal)
        setFormData({
          name: roomType.name,
          capacity: String(roomType.capacity),
          price_per_night: roomType.price_per_night,
          description: roomType.description ?? '',
        })
      } catch (err) {
        if (axios.isCancel(err)) return
        setErrors({ general: handleApiError(err, { 404: 'Категория не найдена' }) })
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadRoomType(Number(id))
    return () => controller.abort()
  }, [id])

  function validate() {
    const newErrors: Record<string, string> = {}
    if (!formData.name.trim()) newErrors.name = 'Название обязательно'
    else if (formData.name.trim().length > 50) newErrors.name = 'Не длиннее 50 символов'
    const capacity = Number(formData.capacity)
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 20) {
      newErrors.capacity = 'Целое число от 1 до 20'
    }
    if (!/^\d+(\.\d{1,2})?$/.test(formData.price_per_night)) {
      newErrors.price_per_night = 'Цена: неотрицательное число, не больше 2 знаков после точки'
    }
    return newErrors
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const newErrors = validate()
    setErrors(newErrors)
    if (Object.keys(newErrors).length > 0) return

    const payload: RoomTypeCreate = {
      name: formData.name.trim(),
      capacity: Number(formData.capacity),
      price_per_night: formData.price_per_night,
      // Пустое описание отправляем как null, чтобы в базе не было пустой строки
      description: formData.description.trim() || null,
    }

    try {
      setSaving(true)
      if (isEdit) {
        await roomTypesApi.update(Number(id), payload)
        showNotification('Категория сохранена', 'success')
      } else {
        await roomTypesApi.create(payload)
        showNotification('Категория создана', 'success')
      }
      navigate('/room-types')
    } catch (err) {
      const message = handleApiError(err, { 409: 'Категория с таким названием уже существует' })
      // Если сервер указал поле с ошибкой, показываем её под этим полем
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
      <h1>{isEdit ? 'Редактировать категорию' : 'Новая категория'}</h1>
      {errors.general && <div className={styles.error}>{errors.general}</div>}
      <Input
        label="Название"
        value={formData.name}
        onChange={(value) => setFormData({ ...formData, name: value })}
        error={errors.name}
      />
      <Input
        label="Вместимость, человек"
        type="number"
        value={formData.capacity}
        onChange={(value) => setFormData({ ...formData, capacity: value })}
        error={errors.capacity}
      />
      <Input
        label="Цена за ночь, руб."
        type="number"
        value={formData.price_per_night}
        onChange={(value) => setFormData({ ...formData, price_per_night: value })}
        error={errors.price_per_night}
      />
      <Input
        label="Описание"
        value={formData.description}
        onChange={(value) => setFormData({ ...formData, description: value })}
        error={errors.description}
      />
      <div className={styles.actions}>
        <Button type="submit" disabled={saving}>
          {saving ? 'Сохранение...' : 'Сохранить'}
        </Button>
        <Button variant="secondary" onClick={() => navigate('/room-types')}>
          Отмена
        </Button>
      </div>
    </form>
  )
}
