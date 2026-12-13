import type {
  ChartPoint,
  DashboardKPI,
  ExportFormat,
  Period,
  RoomTypeRevenue,
  RoomTypeRevenueReport,
} from '../types/report'
import { apiClient } from './client'

interface ReportPeriod {
  date_from?: string
  date_to?: string
}

export const reportsApi = {
  // Дашборд
  getKPI: async (period: Period, signal?: AbortSignal) => {
    const response = await apiClient.get<DashboardKPI>('/reports/dashboard/kpi', {
      params: { period },
      signal,
    })
    return response.data
  },

  getRevenueChart: async (period: Period, signal?: AbortSignal) => {
    const response = await apiClient.get<ChartPoint[]>('/reports/dashboard/revenue-chart', {
      params: { period },
      signal,
    })
    return response.data
  },

  getTopRoomTypes: async (limit: number, signal?: AbortSignal) => {
    const response = await apiClient.get<RoomTypeRevenue[]>('/reports/dashboard/top-room-types', {
      params: { limit },
      signal,
    })
    return response.data
  },

  // Аналитический отчёт
  getRevenueByRoomType: async (period: ReportPeriod, signal?: AbortSignal) => {
    const response = await apiClient.get<RoomTypeRevenueReport>(
      '/reports/analytics/revenue-by-room-type',
      { params: period, signal },
    )
    return response.data
  },

  // Экспорт. responseType: 'blob' обязателен, иначе Axios попробует
  // разобрать файл как JSON
  exportRevenueByRoomType: async (period: ReportPeriod, format: ExportFormat) => {
    const response = await apiClient.get<Blob>('/reports/analytics/revenue-by-room-type', {
      params: { ...period, format },
      responseType: 'blob',
    })
    return response.data
  },

  getInvoicePDF: async (bookingId: number) => {
    const response = await apiClient.get<Blob>(`/bookings/${bookingId}/invoice`, {
      responseType: 'blob',
    })
    return response.data
  },
}
