import type { User } from '../types/user'
import { apiClient } from './client'

export interface LoginResponse {
  access_token: string
  token_type: string
  user: User
}

export interface RegisterData {
  email: string
  password: string
  full_name: string
  phone: string | null
}

export const authApi = {
  // Backend принимает вход формой OAuth2 (username и password),
  // поэтому отправляем не JSON, а application/x-www-form-urlencoded
  login: async (email: string, password: string) => {
    const form = new URLSearchParams()
    form.append('username', email)
    form.append('password', password)
    // Заголовок указываем явно: по умолчанию apiClient отправляет JSON
    const response = await apiClient.post<LoginResponse>('/auth/login', form, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    })
    return response.data
  },

  register: async (data: RegisterData) => {
    const response = await apiClient.post<User>('/auth/register', data)
    return response.data
  },

  getMe: async () => {
    const response = await apiClient.get<User>('/auth/me')
    return response.data
  },
}
