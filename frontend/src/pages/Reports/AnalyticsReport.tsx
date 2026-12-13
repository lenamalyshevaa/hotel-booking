import { useEffect, useState } from 'react'
import axios from 'axios'
import { reportsApi } from '../../api/reports'
import { useNotification } from '../../components/Notification/NotificationContext'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Loader } from '../../components/ui/Loader'
import { Table } from '../../components/ui/Table'
import type { RoomTypeRevenueReport } from '../../types/report'
import { handleApiError } from '../../utils/apiErrorHandler'
import { formatPrice } from '../../utils/labels'
import pageStyles from '../Page.module.css'
import { ExportButtons } from './ExportButtons'
import { ReportFilters } from './ReportFilters'
import styles from './Reports.module.css'

const currentYear = new Date().getFullYear()

export function AnalyticsReport() {
  const showNotification = useNotification()
  // По умолчанию текущий год
  const [dateFrom, setDateFrom] = useState(`${currentYear}-01-01`)
  const [dateTo, setDateTo] = useState(`${currentYear}-12-31`)

  const [report, setReport] = useState<RoomTypeRevenueReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  // Даты в формате ГГГГ-ММ-ДД можно сравнивать как строки
  const dateError = dateFrom !== '' && dateTo !== '' && dateFrom > dateTo ? 'Дата "с" позже даты "по"' : ''

  useEffect(() => {
    if (dateError) return
    const controller = new AbortController()

    async function loadReport() {
      try {
        setLoading(true)
        setError(null)
        const result = await reportsApi.getRevenueByRoomType(
          { date_from: dateFrom || undefined, date_to: dateTo || undefined },
          controller.signal,
        )
        setReport(result)
      } catch (err) {
        if (axios.isCancel(err)) return
        setError(handleApiError(err))
        showNotification('Не удалось загрузить отчёт', 'error')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadReport()
    return () => controller.abort()
  }, [dateFrom, dateTo, dateError, reloadKey, showNotification])

  function handlePeriodChange(from: string, to: string) {
    setDateFrom(from)
    setDateTo(to)
  }

  const hasData = report !== null && report.items.length > 0
  const totalBookings = report?.items.reduce((sum, item) => sum + item.bookings, 0) ?? 0
  const totalNights = report?.items.reduce((sum, item) => sum + item.nights, 0) ?? 0

  return (
    <div>
      <div className={pageStyles.header}>
        <h1>Выручка по категориям номеров</h1>
        <ExportButtons dateFrom={dateFrom} dateTo={dateTo} disabled={Boolean(dateError) || !hasData} />
      </div>

      <p className={pageStyles.note}>
        Сколько броней, ночей и выручки принесла каждая категория. Отменённые брони не учитываются,
        в период бронь попадает по дате заезда.
      </p>

      <ReportFilters dateFrom={dateFrom} dateTo={dateTo} onChange={handlePeriodChange} />

      <div className={pageStyles.filterErrors}>
        {dateError && <span className={pageStyles.fieldError}>{dateError}</span>}
      </div>

      {error && (
        <div className={pageStyles.error}>
          {error}
          <Button variant="secondary" onClick={() => setReloadKey(reloadKey + 1)}>
            Повторить
          </Button>
        </div>
      )}

      {loading && !dateError && <Loader />}

      {!loading && !dateError && !error && report && !hasData && (
        <EmptyState
          title="За этот период броней нет"
          description="Выберите другой период"
          action={<Button onClick={() => handlePeriodChange('', '')}>Показать за всё время</Button>}
        />
      )}

      {!loading && !dateError && !error && report && hasData && (
        <>
          <Table
            columns={[
              { key: 'room_type', title: 'Категория' },
              { key: 'bookings', title: 'Броней' },
              { key: 'nights', title: 'Ночей' },
              {
                key: 'revenue',
                title: 'Выручка',
                render: (item) => <span className={pageStyles.nowrap}>{formatPrice(item.revenue)}</span>,
              },
              {
                key: 'avg_price_per_night',
                title: 'Средняя цена за ночь',
                render: (item) => (
                  <span className={pageStyles.nowrap}>{formatPrice(item.avg_price_per_night)}</span>
                ),
              },
            ]}
            data={report.items}
          />
          <p className={styles.total}>
            Итого: {totalBookings} броней, {totalNights} ночей, выручка{' '}
            <strong>{formatPrice(report.total_revenue)}</strong>
          </p>
        </>
      )}
    </div>
  )
}
