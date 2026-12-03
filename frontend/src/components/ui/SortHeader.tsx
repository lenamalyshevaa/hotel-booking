import styles from './SortHeader.module.css'

interface SortHeaderProps {
  field: string
  title: string
  sortBy: string
  sortOrder: 'asc' | 'desc'
  onSort: (field: string) => void
}

// Заголовок колонки: клик меняет сортировку, стрелка показывает направление.
// У колонок, по которым сейчас не сортируем, серая двойная стрелка: по ним тоже можно
export function SortHeader({ field, title, sortBy, sortOrder, onSort }: SortHeaderProps) {
  const isActive = sortBy === field
  return (
    <span className={styles.sortable} onClick={() => onSort(field)}>
      {title}{' '}
      {isActive ? (
        sortOrder === 'asc' ? '↑' : '↓'
      ) : (
        <span className={styles.inactive}>⇅</span>
      )}
    </span>
  )
}
