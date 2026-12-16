import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useAuth } from '../../contexts/AuthContext'
import { handleApiError } from '../../utils/apiErrorHandler'
import styles from './Auth.module.css'

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // Куда вернуть после входа: на страницу, с которой отправили на вход
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname || '/'

  if (user) {
    return <Navigate to={from} replace />
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!email.trim() || !password) {
      setError('Введите email и пароль')
      return
    }
    try {
      setLoading(true)
      await login(email.trim(), password)
      navigate(from, { replace: true })
    } catch (err) {
      setError(
        handleApiError(err, {
          401: 'Неверный email или пароль',
          403: 'Учётная запись заблокирована',
        }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.page}>
      <form className={styles.form} onSubmit={handleSubmit}>
        <h1>Вход</h1>
        {error && <div className={styles.error}>{error}</div>}
        <Input label="Email" type="email" value={email} onChange={setEmail} />
        <Input label="Пароль" type="password" value={password} onChange={setPassword} />
        <Button type="submit" disabled={loading}>
          {loading ? 'Вход...' : 'Войти'}
        </Button>
        <p className={styles.note}>
          Нет аккаунта? <Link to="/register">Зарегистрироваться</Link>
        </p>
      </form>
    </div>
  )
}
