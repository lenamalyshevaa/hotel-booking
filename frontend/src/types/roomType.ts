export interface RoomType {
  id: number
  name: string
  capacity: number
  price_per_night: string
  description: string | null
}

export interface RoomTypeCreate {
  name: string
  capacity: number
  price_per_night: string
  description: string | null
}

export type RoomTypeUpdate = Partial<RoomTypeCreate>
