export type BookingStatus = 'pending' | 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled'

export type PaymentMethod = 'cash' | 'card' | 'transfer'

export interface BookingRoom {
  room_id: number
  room_number: string
  room_type: string
  price_per_night: string
}

export interface Booking {
  id: number
  guest_id: number
  guest: {
    id: number
    full_name: string
    email: string
  }
  check_in: string
  check_out: string
  nights: number
  status: BookingStatus
  total_price: string
  created_at: string
  items: BookingRoom[]
}

// guest_id не передаём: гость бронирует на себя, backend берёт его из токена
export interface BookingCreate {
  room_ids: number[]
  check_in: string
  check_out: string
}

export interface Payment {
  id: number
  booking_id: number
  amount: string
  method: PaymentMethod
  paid_at: string
}
