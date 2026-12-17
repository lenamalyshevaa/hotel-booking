// Дата для <input type="date">: ГГГГ-ММ-ДД по местному времени.
// toISOString() не подходит: он переводит в UTC, и ночью дата сдвигается на день
export function toInputDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

// Дата через days дней от сегодня в формате для <input type="date">
export function daysFromToday(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return toInputDate(date)
}

// 1 ночь, 2 ночи, 5 ночей, 21 ночь
export function nightsText(nights: number): string {
  const lastTwo = nights % 100
  const last = nights % 10
  if (lastTwo >= 11 && lastTwo <= 14) return `${nights} ночей`
  if (last === 1) return `${nights} ночь`
  if (last >= 2 && last <= 4) return `${nights} ночи`
  return `${nights} ночей`
}
