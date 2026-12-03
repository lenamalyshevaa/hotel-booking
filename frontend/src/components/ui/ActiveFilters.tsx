import styles from './ActiveFilters.module.css'

export interface ActiveFilter {
  key: string
  label: string
}

interface ActiveFiltersProps {
  filters: ActiveFilter[]
  onRemove: (key: string) => void
  onClear: () => void
}

// Применённые фильтры в виде "плашек": видно, что отфильтровано,
// и каждый фильтр можно убрать крестиком
export function ActiveFilters({ filters, onRemove, onClear }: ActiveFiltersProps) {
  if (filters.length === 0) return null

  return (
    <div className={styles.activeFilters}>
      {filters.map((filter) => (
        <span key={filter.key} className={styles.chip}>
          {filter.label}
          <button type="button" onClick={() => onRemove(filter.key)} title="Убрать фильтр">
            ×
          </button>
        </span>
      ))}
      <button type="button" className={styles.clear} onClick={onClear}>
        Очистить все
      </button>
    </div>
  )
}
