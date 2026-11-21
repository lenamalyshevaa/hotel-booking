import type { RoomType } from './roomType'

export type RoomStatus = 'available' | 'maintenance'

export interface Room {
  id: number
  number: string
  floor: number
  status: RoomStatus
  room_type: RoomType
}
