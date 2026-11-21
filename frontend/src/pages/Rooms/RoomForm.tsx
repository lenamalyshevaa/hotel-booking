import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import type { RoomStatus } from '../../types/room'
import styles from '../Page.module.css'

export function RoomForm() {
  const { id } = useParams()
  const isEdit = !!id
  const navigate = useNavigate()

  const [formData, setFormData] = useState({
    number: '',
    floor: '',
    room_type_id: '',
    status: 'available' as RoomStatus,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const newErrors: Record<string, string> = {}
    if (!formData.number.trim()) newErrors.number = 'Номер обязателен'
    if (formData.floor === '' || Number(formData.floor) < 0) newErrors.floor = 'Укажите этаж'
    if (!formData.room_type_id) newErrors.room_type_id = 'Выберите категорию'
    setErrors(newErrors)
    if (Object.keys(newErrors).length === 0) {
      navigate('/rooms')
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h1>{isEdit ? 'Редактировать номер' : 'Новый номер'}</h1>
      <Input
        label="Номер"
        value={formData.number}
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
      <Input
        label="ID категории"
        type="number"
        value={formData.room_type_id}
        onChange={(value) => setFormData({ ...formData, room_type_id: value })}
        error={errors.room_type_id}
      />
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
        <Button type="submit">Сохранить</Button>
        <Button variant="secondary" onClick={() => navigate('/rooms')}>
          Отмена
        </Button>
      </div>
    </form>
  )
}
