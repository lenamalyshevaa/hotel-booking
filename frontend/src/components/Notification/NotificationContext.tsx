import { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'
import styles from './Notification.module.css'

type NotificationType = 'success' | 'error' | 'info'

interface Notification {
  id: number
  message: string
  type: NotificationType
}

interface NotificationContextType {
  showNotification: (message: string, type: NotificationType) => void
}

const NotificationContext = createContext<NotificationContextType | null>(null)

let nextId = 1

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<Notification[]>([])

  function removeNotification(id: number) {
    setNotifications((prev) => prev.filter((n) => n.id !== id))
  }

  function showNotification(message: string, type: NotificationType) {
    const id = nextId++
    setNotifications((prev) => [...prev, { id, message, type }])
    // Уведомление само исчезает через 3 секунды
    setTimeout(() => removeNotification(id), 3000)
  }

  return (
    <NotificationContext.Provider value={{ showNotification }}>
      {children}
      <div className={styles.container}>
        {notifications.map((n) => (
          <div
            key={n.id}
            className={`${styles.notification} ${styles[n.type]}`}
            onClick={() => removeNotification(n.id)}
          >
            {n.message}
          </div>
        ))}
      </div>
    </NotificationContext.Provider>
  )
}

// Хук лежит рядом с провайдером, чтобы контекст не экспортировать наружу.
// Линтер предупреждает, что при горячей перезагрузке страница обновится целиком,
// для этого файла это не важно.
// eslint-disable-next-line react/only-export-components
export function useNotification() {
  const context = useContext(NotificationContext)
  if (!context) throw new Error('useNotification must be used within NotificationProvider')
  return context.showNotification
}
