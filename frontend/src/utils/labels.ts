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
