import type { Booking, BookingCreate, BookingStatus, Payment } from '../types/booking'
import type { ListParams, PaginatedResponse } from '../types/common'
import { apiClient } from './client'

interface BookingListParams extends ListParams {
  status?: BookingStatus
  date_from?: string
  date_to?: string
}

// Действия со статусом брони: у каждого свой эндпоинт на backend
export type BookingAction = 'confirm' | 'check-in' | 'check-out' | 'cancel'

export const bookingsApi = {
  getAll: async (params: BookingListParams, signal?: AbortSignal) => {
    const response = await apiClient.get<PaginatedResponse<Booking>>('/bookings', { params, signal })
    return response.data
  },

  getById: async (id: number, signal?: AbortSignal) => {
    const response = await apiClient.get<Booking>(`/bookings/${id}`, { signal })
    return response.data
  },

  getPayments: async (id: number, signal?: AbortSignal) => {
    const response = await apiClient.get<Payment[]>(`/bookings/${id}/payments`, { signal })
    return response.data
  },

  create: async (data: BookingCreate) => {
    const response = await apiClient.post<Booking>('/bookings', data)
    return response.data
  },

  changeStatus: async (id: number, action: BookingAction) => {
    const response = await apiClient.post<Booking>(`/bookings/${id}/${action}`)
    return response.data
  },
}
