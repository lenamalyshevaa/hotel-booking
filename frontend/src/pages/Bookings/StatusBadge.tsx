import type { BookingStatus } from '../../types/booking'
import { bookingStatusNames } from '../../utils/labels'
import styles from './Bookings.module.css'

export function StatusBadge({ status }: { status: BookingStatus }) {
  return <span className={`${styles.badge} ${styles[status]}`}>{bookingStatusNames[status]}</span>
}
