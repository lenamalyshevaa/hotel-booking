import type { ListParams, PaginatedResponse } from '../types/common'
import type { User, UserCreate, UserRole, UserUpdate } from '../types/user'
import { apiClient } from './client'

interface UserListParams extends ListParams {
  role?: UserRole
  created_from?: string // дата в формате 2026-11-01
  created_to?: string
  has_bookings?: boolean
}

export const usersApi = {
  getAll: async (params: UserListParams, signal?: AbortSignal) => {
    const response = await apiClient.get<PaginatedResponse<User>>('/users', { params, signal })
    return response.data
  },

  getById: async (id: number, signal?: AbortSignal) => {
    const response = await apiClient.get<User>(`/users/${id}`, { signal })
    return response.data
  },

  create: async (data: UserCreate) => {
    const response = await apiClient.post<User>('/users', data)
    return response.data
  },

  // PATCH, а не PUT: PUT требует пароль, а в форме редактирования его нет
  update: async (id: number, data: UserUpdate) => {
    const response = await apiClient.patch<User>(`/users/${id}`, data)
    return response.data
  },

  delete: async (id: number) => {
    await apiClient.delete(`/users/${id}`)
  },
}
