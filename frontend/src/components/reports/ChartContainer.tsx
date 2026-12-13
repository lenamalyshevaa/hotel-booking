import type { ReactNode } from 'react'
import { Button } from '../ui/Button'
import { Loader } from '../ui/Loader'
import styles from './ChartContainer.module.css'

interface ChartContainerProps {
  title: string
  loading: boolean
  error: string | null
  // Данных нет: показываем подпись вместо пустого графика
  empty?: boolean
  emptyText?: string
  onRetry?: () => void
  children: ReactNode
}

// Обёртка для блока отчёта: заголовок и одно из состояний —
// загрузка, ошибка с кнопкой «Повторить», нет данных или сам график
export function ChartContainer({
  title,
  loading,
  error,
  empty = false,
  emptyText = 'Нет данных за выбранный период',
  onRetry,
  children,
}: ChartContainerProps) {
  let content: ReactNode = children
  if (loading) {
    content = <Loader text="Загрузка данных..." />
  } else if (error) {
    content = (
      <div className={styles.error}>
        <p>{error}</p>
        {onRetry && (
          <Button variant="secondary" onClick={onRetry}>
            Повторить
          </Button>
        )}
      </div>
    )
  } else if (empty) {
    content = <p className={styles.empty}>{emptyText}</p>
  }

  return (
    <section className={styles.container}>
      <h2 className={styles.title}>{title}</h2>
      <div className={styles.body}>{content}</div>
    </section>
  )
}
