// Ответ API со списком: записи текущей страницы и данные для пагинации
export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  per_page: number
  total_pages: number
}

// Параметры списка, общие для всех сущностей
export interface ListParams {
  page?: number
  per_page?: number
  sort_by?: string
  sort_order?: 'asc' | 'desc'
  search?: string
}

// Одна ошибка валидации FastAPI (422): имя поля последнее в loc
export interface ValidationErrorItem {
  loc: (string | number)[]
  msg: string
}

// Тело ответа с ошибкой. У наших ошибок (400, 404, 409) detail это строка
// и может быть field, у ошибок валидации (422) detail это список
export interface ApiError {
  detail: string | ValidationErrorItem[]
  error_code?: string
  field?: string
}
