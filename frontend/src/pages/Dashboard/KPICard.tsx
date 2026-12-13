import styles from './Dashboard.module.css'

interface KPICardProps {
  title: string
  value: string | number
  hint?: string
}

export function KPICard({ title, value, hint }: KPICardProps) {
  return (
    <div className={styles.kpiCard}>
      <span className={styles.kpiTitle}>{title}</span>
      <span className={styles.kpiValue}>{value}</span>
      {hint && <span className={styles.kpiHint}>{hint}</span>}
    </div>
  )
}
