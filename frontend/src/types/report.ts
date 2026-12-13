export type Period = 'week' | 'month' | 'year'

// Суммы приходят строками ("2500.00"), как и цены в остальном API
export interface DashboardKPI {
  period: Period
  date_from: string
  revenue: string
  payments: number
  bookings: number
  avg_booking_price: string
  new_guests: number
}

export interface ChartPoint {
  date: string
  amount: string
}

export interface RoomTypeRevenue {
  room_type_id: number
  room_type: string
  bookings: number
  nights: number
  revenue: string
  avg_price_per_night: string
}

export interface RoomTypeRevenueReport {
  date_from: string | null
  date_to: string | null
  total_revenue: string
  items: RoomTypeRevenue[]
}

export type ExportFormat = 'csv' | 'excel'
