import axios from 'axios'

// Адрес backend можно поменять через переменную VITE_API_URL в frontend/.env
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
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
    } else if (error.request) {
      // Запрос отправлен, но ответа нет (сервер не запущен)
      console.error('Network Error:', error.message)
    } else {
      console.error('Error:', error.message)
    }
    return Promise.reject(error)
  },
)
