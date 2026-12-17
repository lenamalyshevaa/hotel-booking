import type { RoomType } from './roomType'

export type RoomStatus = 'available' | 'maintenance'

export interface Room {
  id: number
  number: string
  floor: number
  status: RoomStatus
  room_type: RoomType
}

export interface RoomCreate {
  number: string
  floor: number
  room_type_id: number
  status: RoomStatus
}

export type RoomUpdate = Partial<RoomCreate>

// Свободный номер в поиске: стоимость за всё проживание уже посчитана на backend
export interface AvailableRoom extends Room {
  total_price: string
}

export interface AvailableRooms {
  check_in: string
  check_out: string
  nights: number
  total: number
  items: AvailableRoom[]
}

export interface AvailableRoomsParams {
  check_in: string
  check_out: string
  capacity?: number
  room_type_id?: number
}
