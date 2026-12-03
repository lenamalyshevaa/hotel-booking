// Собирает query-параметры для адресной строки. Пустые значения не добавляются,
// чтобы ссылка была короткой: /users?role=admin, а не /users?role=admin&search=
export function buildSearchParams(values: Record<string, string | number>) {
  const params = new URLSearchParams()
  Object.entries(values).forEach(([key, value]) => {
    if (value !== '') {
      params.set(key, String(value))
    }
  })
  return params
}

// Строка из поля ввода -> число для запроса, пустая строка -> undefined (фильтр не передаётся)
export function toNumber(value: string): number | undefined {
  return value === '' ? undefined : Number(value)
}

// Поиск отправляется только от 2 символов, меньше сервер не принимает
export function searchValue(value: string): string {
  const trimmed = value.trim()
  return trimmed.length >= 2 ? trimmed : ''
}
