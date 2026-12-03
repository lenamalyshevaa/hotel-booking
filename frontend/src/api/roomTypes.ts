import type { ListParams, PaginatedResponse } from '../types/common'
import type { RoomType, RoomTypeCreate, RoomTypeUpdate } from '../types/roomType'
import { apiClient } from './client'

interface RoomTypeListParams extends ListParams {
  min_capacity?: number
  min_price?: number
  max_price?: number
}

export const roomTypesApi = {
  getAll: async (params: RoomTypeListParams, signal?: AbortSignal) => {
    const response = await apiClient.get<PaginatedResponse<RoomType>>('/room-types', {
      params,
      signal,
    })
    return response.data
  },

  getById: async (id: number, signal?: AbortSignal) => {
    const response = await apiClient.get<RoomType>(`/room-types/${id}`, { signal })
    return response.data
  },

  create: async (data: RoomTypeCreate) => {
    const response = await apiClient.post<RoomType>('/room-types', data)
    return response.data
  },

  // PATCH: меняются только переданные поля
  update: async (id: number, data: RoomTypeUpdate) => {
    const response = await apiClient.patch<RoomType>(`/room-types/${id}`, data)
    return response.data
  },

  delete: async (id: number) => {
    await apiClient.delete(`/room-types/${id}`)
  },
}
