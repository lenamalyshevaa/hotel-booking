import { Button } from './Button'
import styles from './Pagination.module.css'

interface PaginationProps {
  page: number
  totalPages: number
  total: number
  onChange: (page: number) => void
}

export function Pagination({ page, totalPages, total, onChange }: PaginationProps) {
  // Для пустого списка сервер вернёт total_pages = 0, показываем "1 из 1"
  const pages = Math.max(totalPages, 1)

  return (
    <div className={styles.pagination}>
      <Button variant="secondary" onClick={() => onChange(page - 1)} disabled={page <= 1}>
        Назад
      </Button>
      <span>
        Страница {page} из {pages}, всего записей: {total}
      </span>
      <Button variant="secondary" onClick={() => onChange(page + 1)} disabled={page >= pages}>
        Вперёд
      </Button>
    </div>
  )
}
