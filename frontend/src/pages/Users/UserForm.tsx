import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import axios from 'axios'
import { useNavigate, useParams } from 'react-router-dom'
import { usersApi } from '../../api/users'
import { useNotification } from '../../components/Notification/NotificationContext'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Loader } from '../../components/ui/Loader'
import type { UserRole } from '../../types/user'
import { getErrorField, handleApiError } from '../../utils/apiErrorHandler'
import styles from '../Page.module.css'

export function UserForm() {
  const { id } = useParams()
  const isEdit = !!id
  const navigate = useNavigate()
  const showNotification = useNotification()

  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    role: 'guest' as UserRole,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!id) return
    const controller = new AbortController()

    async function loadUser(userId: number) {
      try {
        const user = await usersApi.getById(userId, controller.signal)
        setFormData({
          full_name: user.full_name,
          email: user.email,
          phone: user.phone ?? '',
          password: '',
          role: user.role,
        })
      } catch (err) {
        if (axios.isCancel(err)) return
        setErrors({ general: handleApiError(err, { 404: 'Пользователь не найден' }) })
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadUser(Number(id))
    return () => controller.abort()
  }, [id])

  function validate() {
    const newErrors: Record<string, string> = {}
    if (!formData.full_name.trim()) newErrors.full_name = 'ФИО обязательно'
    else if (formData.full_name.trim().length > 100) newErrors.full_name = 'Не длиннее 100 символов'
    if (!/^\S+@\S+\.\S+$/.test(formData.email.trim())) newErrors.email = 'Введите корректный email'
    if (formData.phone.trim().length > 20) newErrors.phone = 'Не длиннее 20 символов'
    if (!isEdit && formData.password.length < 8) newErrors.password = 'Минимум 8 символов'
    return newErrors
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const newErrors = validate()
    setErrors(newErrors)
    if (Object.keys(newErrors).length > 0) return

    const data = {
      full_name: formData.full_name.trim(),
      email: formData.email.trim(),
      phone: formData.phone.trim() || null,
      role: formData.role,
    }

    try {
      setSaving(true)
      if (isEdit) {
        await usersApi.update(Number(id), data)
        showNotification('Пользователь сохранён', 'success')
      } else {
        await usersApi.create({ ...data, password: formData.password })
        showNotification('Пользователь создан', 'success')
      }
      navigate('/users')
    } catch (err) {
      const message = handleApiError(err, { 409: 'Пользователь с таким email уже существует' })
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
      <h1>{isEdit ? 'Редактировать пользователя' : 'Новый пользователь'}</h1>
      {errors.general && <div className={styles.error}>{errors.general}</div>}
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
        error={errors.phone}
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
        <Button type="submit" disabled={saving}>
          {saving ? 'Сохранение...' : 'Сохранить'}
        </Button>
        <Button variant="secondary" onClick={() => navigate('/users')}>
          Отмена
        </Button>
      </div>
    </form>
  )
}
