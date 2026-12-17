import type { ListParams, PaginatedResponse } from '../types/common'
import type { AvailableRooms, AvailableRoomsParams, Room, RoomCreate, RoomStatus, RoomUpdate } from '../types/room'
import { apiClient } from './client'

interface RoomListParams extends ListParams {
  status?: RoomStatus
  room_type_id?: number
  floor?: number
  min_capacity?: number
}

export const roomsApi = {
  getAll: async (params: RoomListParams, signal?: AbortSignal) => {
    const response = await apiClient.get<PaginatedResponse<Room>>('/rooms', { params, signal })
    return response.data
  },

  // Свободные номера на даты, доступно всем вошедшим, в том числе гостю
  getAvailable: async (params: AvailableRoomsParams, signal?: AbortSignal) => {
    const response = await apiClient.get<AvailableRooms>('/rooms/available', { params, signal })
    return response.data
  },

  getById: async (id: number, signal?: AbortSignal) => {
    const response = await apiClient.get<Room>(`/rooms/${id}`, { signal })
    return response.data
  },

  create: async (data: RoomCreate) => {
    const response = await apiClient.post<Room>('/rooms', data)
    return response.data
  },

  update: async (id: number, data: RoomUpdate) => {
    const response = await apiClient.patch<Room>(`/rooms/${id}`, data)
    return response.data
  },

  delete: async (id: number) => {
    await apiClient.delete(`/rooms/${id}`)
  },
}
