import styles from './Loader.module.css'

export function Loader({ text = 'Загрузка...' }: { text?: string }) {
  return (
    <div className={styles.loader}>
      <span className={styles.spinner} />
      {text}
    </div>
  )
}
