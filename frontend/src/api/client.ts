import axios from 'axios'
import { authStorage } from '../utils/auth'

// Адрес backend можно поменять через переменную VITE_API_URL в frontend/.env
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Интерсептор запросов: к каждому запросу добавляем токен,
// чтобы не передавать его вручную в каждом API-сервисе
apiClient.interceptors.request.use((config) => {
  const token = authStorage.getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Интерсептор для обработки ошибок: пишем в консоль и передаём ошибку дальше,
// текст для пользователя подбирает handleApiError
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isCancel(error)) {
      // Запрос отменён (ушли со страницы), это не ошибка
    } else if (error.response) {
      // Сервер вернул ошибку (4xx, 5xx)
      console.error('API Error:', error.response.status, error.response.data)
      // 401: токен истёк или неверный. Удаляем его и отправляем на страницу входа.
      // Кроме самого входа: там 401 значит неверный пароль, его покажет форма
      const isLogin = error.config?.url === '/auth/login'
      if (error.response.status === 401 && !isLogin) {
        authStorage.removeToken()
        window.location.href = '/login'
      }
    } else if (error.request) {
      // Запрос отправлен, но ответа нет (сервер не запущен)
      console.error('Network Error:', error.message)
    } else {
      console.error('Error:', error.message)
    }
    return Promise.reject(error)
  },
)
