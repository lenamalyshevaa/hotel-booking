import { useEffect, useState } from 'react'

// Возвращает значение с задержкой: новое значение появляется только тогда,
// когда пользователь перестал печатать на delay миллисекунд.
// Так при вводе "люкс" уходит один запрос, а не четыре.
export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay)
    // Если значение изменилось раньше, чем прошла задержка, старый таймер отменяется
    return () => clearTimeout(timer)
  }, [value, delay])

  return debouncedValue
}
