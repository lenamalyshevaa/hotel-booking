import styles from './Input.module.css'

interface InputProps {
  label: string
  type?: string
  value: string
  onChange: (value: string) => void
  error?: string
  placeholder?: string
}

export function Input({ label, type = 'text', value, onChange, error, placeholder }: InputProps) {
  return (
    <div className={styles.wrapper}>
      <label className={styles.label}>
        {label}
        <input
          type={type}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className={`${styles.input} ${error ? styles.error : ''}`}
        />
      </label>
      {error && <span className={styles.errorMessage}>{error}</span>}
    </div>
  )
}
