import axios from 'axios'
import type { ApiError } from '../types/common'

// Бизнес-ошибки backend различаются не кодом ответа, а полем error_code,
// поэтому для них свои тексты
const errorCodeMessages: Record<string, string> = {
  INVALID_STATUS_TRANSITION: 'Это действие недоступно для брони в текущем статусе',
  CHECK_IN_TOO_EARLY: 'Заселить гостя можно не раньше даты заезда',
  BOOKING_NOT_PAID: 'Бронь оплачена не полностью, выселение невозможно',
  ROOMS_ALREADY_BOOKED: 'Номер уже занят на эти даты',
  PAYMENT_NOT_ALLOWED: 'Оплату по этой брони принять нельзя',
  PAYMENT_EXCEEDS_REMAINING: 'Сумма больше остатка к оплате',
  CANCEL_TOO_LATE: 'Отменить бронь можно только до дня заезда',
}

// Текст ошибки для пользователя по коду ответа. Сообщения сервера на английском,
// поэтому показываем свои. Через messages страница может задать текст
// для конкретного кода, например для 409 при удалении.
export function handleApiError(error: unknown, messages: Record<number, string> = {}): string {
  if (!axios.isAxiosError<ApiError>(error)) {
    return 'Произошла ошибка'
  }
  if (error.response) {
    const status = error.response.status
    if (messages[status]) {
      return messages[status]
    }
    const errorCode = error.response.data?.error_code
    if (errorCode && errorCodeMessages[errorCode]) {
      return errorCodeMessages[errorCode]
    }
    switch (status) {
      case 400:
        return 'Неверные данные'
      case 401:
        return 'Нужно войти в систему'
      case 403:
        return 'Недостаточно прав для этого действия'
      case 404:
        return 'Запись не найдена'
      case 409:
        return 'Конфликт данных: такая запись уже есть или она используется'
      case 422:
        return 'Проверьте правильность заполнения полей'
      case 500:
        return 'Внутренняя ошибка сервера'
      default:
        return 'Произошла ошибка'
    }
  } else if (error.request) {
    return 'Нет соединения с сервером'
  } else {
    return 'Ошибка при выполнении запроса'
  }
}

// Поле формы, к которому относится ошибка, чтобы подсветить его
export function getErrorField(error: unknown): string | undefined {
  if (!axios.isAxiosError<ApiError>(error) || !error.response) {
    return undefined
  }
  const data = error.response.data
  if (data.field) {
    return data.field
  }
  if (Array.isArray(data.detail) && data.detail.length > 0) {
    const loc = data.detail[0].loc
    return String(loc[loc.length - 1])
  }
  return undefined
}
