import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useAuth } from '../../contexts/AuthContext'
import { getErrorField, handleApiError } from '../../utils/apiErrorHandler'
import styles from './Auth.module.css'

const emptyForm = { full_name: '', email: '', phone: '', password: '', password2: '' }

export function RegisterPage() {
  const navigate = useNavigate()
  const { user, register } = useAuth()
  const [formData, setFormData] = useState(emptyForm)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)

  if (user) {
    return <Navigate to="/" replace />
  }

  function handleChange(name: keyof typeof emptyForm, value: string) {
    setFormData((prev) => ({ ...prev, [name]: value }))
    setErrors((prev) => ({ ...prev, [name]: '' }))
  }

  // Те же правила, что на backend, чтобы не отправлять заведомо неверную форму
  function validate() {
    const newErrors: Record<string, string> = {}
    if (!formData.full_name.trim()) newErrors.full_name = 'Введите имя'
    if (!formData.email.trim()) newErrors.email = 'Введите email'
    else if (!/^\S+@\S+\.\S+$/.test(formData.email.trim())) newErrors.email = 'Неверный формат email'
    if (formData.password.length < 8) newErrors.password = 'Пароль не короче 8 символов'
    if (formData.password2 !== formData.password) newErrors.password2 = 'Пароли не совпадают'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!validate()) return
    try {
      setLoading(true)
      await register({
        full_name: formData.full_name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim() || null,
        password: formData.password,
      })
      navigate('/', { replace: true })
    } catch (err) {
      const message = handleApiError(err, { 409: 'Пользователь с таким email уже зарегистрирован' })
      setErrors({ [getErrorField(err) ?? 'general']: message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.page}>
      <form className={styles.form} onSubmit={handleSubmit}>
        <h1>Регистрация</h1>
        {errors.general && <div className={styles.error}>{errors.general}</div>}
        <Input label="Имя и фамилия" value={formData.full_name} onChange={(v) => handleChange('full_name', v)} error={errors.full_name} />
        <Input label="Email" type="email" value={formData.email} onChange={(v) => handleChange('email', v)} error={errors.email} />
        <Input label="Телефон (необязательно)" value={formData.phone} onChange={(v) => handleChange('phone', v)} error={errors.phone} />
        <Input label="Пароль" type="password" value={formData.password} onChange={(v) => handleChange('password', v)} error={errors.password} />
        <Input label="Пароль ещё раз" type="password" value={formData.password2} onChange={(v) => handleChange('password2', v)} error={errors.password2} />
        <Button type="submit" disabled={loading}>
          {loading ? 'Регистрация...' : 'Зарегистрироваться'}
        </Button>
        <p className={styles.note}>
          Уже есть аккаунт? <Link to="/login">Войти</Link>
        </p>
      </form>
    </div>
  )
}
