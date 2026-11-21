import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import styles from '../Page.module.css'

export function RoomTypeForm() {
  const { id } = useParams()
  const isEdit = !!id
  const navigate = useNavigate()

  const [formData, setFormData] = useState({
    name: '',
    capacity: '',
    price_per_night: '',
    description: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const newErrors: Record<string, string> = {}
    if (!formData.name.trim()) newErrors.name = 'Название обязательно'
    if (!(Number(formData.capacity) > 0)) newErrors.capacity = 'Вместимость должна быть больше 0'
    if (formData.price_per_night === '' || Number(formData.price_per_night) < 0) {
      newErrors.price_per_night = 'Цена не может быть отрицательной'
    }
    setErrors(newErrors)
    if (Object.keys(newErrors).length === 0) {
      navigate('/room-types')
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h1>{isEdit ? 'Редактировать категорию' : 'Новая категория'}</h1>
      <Input
        label="Название"
        value={formData.name}
        onChange={(value) => setFormData({ ...formData, name: value })}
        error={errors.name}
      />
      <Input
        label="Вместимость"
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
      />
      <div className={styles.actions}>
        <Button type="submit">Сохранить</Button>
        <Button variant="secondary" onClick={() => navigate('/room-types')}>
          Отмена
        </Button>
      </div>
    </form>
  )
}
