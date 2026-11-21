import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import type { UserRole } from '../../types/user'
import styles from '../Page.module.css'

export function UserForm() {
  const { id } = useParams()
  const isEdit = !!id
  const navigate = useNavigate()

  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    role: 'guest' as UserRole,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const newErrors: Record<string, string> = {}
    if (!formData.full_name.trim()) newErrors.full_name = 'ФИО обязательно'
    if (!formData.email.includes('@')) newErrors.email = 'Введите корректный email'
    if (!isEdit && formData.password.length < 8) newErrors.password = 'Минимум 8 символов'
    setErrors(newErrors)
    if (Object.keys(newErrors).length === 0) {
      navigate('/users')
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h1>{isEdit ? 'Редактировать пользователя' : 'Новый пользователь'}</h1>
      <Input
        label="ФИО"
        value={formData.full_name}
        onChange={(value) => setFormData({ ...formData, full_name: value })}
        error={errors.full_name}
      />
      <Input
        label="Email"
        type="email"
        value={formData.email}
        onChange={(value) => setFormData({ ...formData, email: value })}
        error={errors.email}
      />
      <Input
        label="Телефон"
        value={formData.phone}
        placeholder="+7-900-000-00-00"
        onChange={(value) => setFormData({ ...formData, phone: value })}
      />
      {!isEdit && (
        <Input
          label="Пароль"
          type="password"
          value={formData.password}
          onChange={(value) => setFormData({ ...formData, password: value })}
          error={errors.password}
        />
      )}
      <label className={styles.field}>
        Роль
        <select
          value={formData.role}
          onChange={(e) => setFormData({ ...formData, role: e.target.value as UserRole })}
        >
          <option value="guest">Гость</option>
          <option value="admin">Администратор</option>
          <option value="manager">Менеджер</option>
        </select>
      </label>
      <div className={styles.actions}>
        <Button type="submit">Сохранить</Button>
        <Button variant="secondary" onClick={() => navigate('/users')}>
          Отмена
        </Button>
      </div>
    </form>
  )
}
