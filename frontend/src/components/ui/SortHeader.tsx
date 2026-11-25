import styles from './SortHeader.module.css'

interface SortHeaderProps {
  field: string
  title: string
  sortBy: string
  sortOrder: 'asc' | 'desc'
  onSort: (field: string) => void
}

// Заголовок колонки: клик меняет сортировку, стрелка показывает направление
export function SortHeader({ field, title, sortBy, sortOrder, onSort }: SortHeaderProps) {
  return (
    <span className={styles.sortable} onClick={() => onSort(field)}>
      {title} {sortBy === field && (sortOrder === 'asc' ? '↑' : '↓')}
    </span>
  )
}
