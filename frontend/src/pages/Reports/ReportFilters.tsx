import { Button } from '../../components/ui/Button'
import styles from '../Page.module.css'

interface ReportFiltersProps {
  dateFrom: string
  dateTo: string
  onChange: (dateFrom: string, dateTo: string) => void
}

// Дата для <input type="date">: ГГГГ-ММ-ДД по местному времени.
// toISOString() не подходит: он переводит в UTC, и ночью дата сдвигается на день
function toInputDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function ReportFilters({ dateFrom, dateTo, onChange }: ReportFiltersProps) {
  function lastDays(days: number) {
    const from = new Date()
    from.setDate(from.getDate() - (days - 1))
    onChange(toInputDate(from), toInputDate(new Date()))
  }

  function year(year: number) {
    onChange(`${year}-01-01`, `${year}-12-31`)
  }

  const currentYear = new Date().getFullYear()

  return (
    <div className={styles.filters}>
      <label className={styles.filterLabel}>
        Заезд с
        <input
          type="date"
          className={styles.date}
          value={dateFrom}
          onChange={(e) => onChange(e.target.value, dateTo)}
        />
      </label>
      <label className={styles.filterLabel}>
        по
        <input
          type="date"
          className={styles.date}
          value={dateTo}
          onChange={(e) => onChange(dateFrom, e.target.value)}
        />
      </label>
      <Button variant="secondary" onClick={() => lastDays(30)}>
        Последние 30 дней
      </Button>
      <Button variant="secondary" onClick={() => year(currentYear)}>
        {currentYear} год
      </Button>
      <Button variant="secondary" onClick={() => year(currentYear - 1)}>
        {currentYear - 1} год
      </Button>
      <Button variant="secondary" onClick={() => onChange('', '')}>
        За всё время
      </Button>
    </div>
  )
}
