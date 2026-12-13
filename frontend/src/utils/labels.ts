import type { BookingStatus, PaymentMethod } from '../types/booking'
import type { RoomStatus } from '../types/room'
import type { UserRole } from '../types/user'

export const roleNames: Record<UserRole, string> = {
  guest: 'Гость',
  admin: 'Администратор',
  manager: 'Менеджер',
}

export const roomStatusNames: Record<RoomStatus, string> = {
  available: 'Доступен',
  maintenance: 'На ремонте',
}

// 2500.00 -> "2 500,00 руб.", перед "руб." ставится неразрывный пробел \u00a0,
// чтобы в узкой колонке "руб." не переносилось на новую строку
export function formatPrice(price: string): string {
  return `${Number(price).toLocaleString('ru-RU', { minimumFractionDigits: 2 })}\u00a0руб.`
}

export const bookingStatusNames: Record<BookingStatus, string> = {
  pending: 'Ожидает подтверждения',
  confirmed: 'Подтверждена',
  checked_in: 'Гость заселён',
  checked_out: 'Гость выехал',
  cancelled: 'Отменена',
}

export const paymentMethodNames: Record<PaymentMethod, string> = {
  cash: 'Наличные',
  card: 'Карта',
  transfer: 'Перевод',
}

// 2026-11-01 -> 01.11.2026
export function formatDate(value: string): string {
  return value.slice(0, 10).split('-').reverse().join('.')
}
