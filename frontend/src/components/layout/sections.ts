import type { UserRole } from '../../types/user'

// Пункты меню и роли, которым они видны (как права на backend)
export const sections: { to: string; title: string; text: string; roles: UserRole[] }[] = [
  {
    to: '/search',
    title: 'Поиск номеров',
    text: 'Свободные номера на нужные даты и бронирование',
    roles: ['guest', 'admin', 'manager'],
  },
  {
    to: '/room-types',
    title: 'Категории номеров',
    text: 'Эконом, Стандарт, Люкс: вместимость и цена за ночь',
    roles: ['guest', 'admin', 'manager'],
  },
  { to: '/rooms', title: 'Номера', text: 'Номерной фонд отеля: этаж, категория, состояние', roles: ['admin', 'manager'] },
  { to: '/users', title: 'Пользователи', text: 'Гости и сотрудники отеля', roles: ['manager'] },
  {
    to: '/bookings',
    title: 'Брони',
    text: 'Подтверждение, заселение, выселение и счёт в PDF',
    roles: ['guest', 'admin', 'manager'],
  },
  { to: '/dashboard', title: 'Дашборд', text: 'Выручка, новые брони и гости, графики', roles: ['manager'] },
  {
    to: '/reports',
    title: 'Отчёты',
    text: 'Выручка по категориям номеров, выгрузка в CSV и Excel',
    roles: ['manager'],
  },
]
