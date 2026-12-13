import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import { reportsApi } from '../../api/reports'
import { ChartContainer } from '../../components/reports/ChartContainer'
import { useNotification } from '../../components/Notification/NotificationContext'
import { Button } from '../../components/ui/Button'
import type { ChartPoint, DashboardKPI, Period, RoomTypeRevenue } from '../../types/report'
import { handleApiError } from '../../utils/apiErrorHandler'
import { formatDate, formatPrice } from '../../utils/labels'
import styles from './Dashboard.module.css'
import { KPICard } from './KPICard'
import { RevenueChart } from './RevenueChart'
import { TopRoomTypes } from './TopRoomTypes'

const periods: { value: Period; title: string }[] = [
  { value: 'week', title: 'Неделя' },
  { value: 'month', title: 'Месяц' },
  { value: 'year', title: 'Год' },
]

// Показатели и график зависят от периода, загружаем их вместе
interface PeriodData {
  kpi: DashboardKPI
  chart: ChartPoint[]
}

export function Dashboard() {
  const showNotification = useNotification()
  const [period, setPeriod] = useState<Period>('month')

  const [data, setData] = useState<PeriodData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [top, setTop] = useState<RoomTypeRevenue[]>([])
  const [topLoading, setTopLoading] = useState(true)
  const [topError, setTopError] = useState<string | null>(null)

  const [reloadKey, setReloadKey] = useState(0)

  // Кэш уже загруженных периодов: при возврате на прошлый период
  // данные показываются сразу, без нового запроса. Сбрасывается кнопкой «Обновить»
  const cache = useRef(new Map<Period, PeriodData>())

  useEffect(() => {
    const cached = cache.current.get(period)
    if (cached) {
      setData(cached)
      setError(null)
      setLoading(false)
      return
    }
    const controller = new AbortController()

    async function loadPeriodData() {
      try {
        setLoading(true)
        setError(null)
        // Два запроса параллельно, а не друг за другом
        const [kpi, chart] = await Promise.all([
          reportsApi.getKPI(period, controller.signal),
          reportsApi.getRevenueChart(period, controller.signal),
        ])
        const result = { kpi, chart }
        cache.current.set(period, result)
        setData(result)
      } catch (err) {
        if (axios.isCancel(err)) return
        setError(handleApiError(err))
        showNotification('Не удалось загрузить показатели', 'error')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadPeriodData()
    return () => controller.abort()
  }, [period, reloadKey, showNotification])

  // Топ категорий не зависит от периода
  useEffect(() => {
    const controller = new AbortController()

    async function loadTop() {
      try {
        setTopLoading(true)
        setTopError(null)
        setTop(await reportsApi.getTopRoomTypes(5, controller.signal))
      } catch (err) {
        if (axios.isCancel(err)) return
        setTopError(handleApiError(err))
      } finally {
        if (!controller.signal.aborted) setTopLoading(false)
      }
    }

    loadTop()
    return () => controller.abort()
  }, [reloadKey])

  function handleRefresh() {
    cache.current.clear()
    setReloadKey(reloadKey + 1)
  }

  const kpi = data?.kpi
  const chart = data?.chart ?? []
  // Все точки нулевые: оплат за период не было
  const chartEmpty = chart.every((point) => Number(point.amount) === 0)

  return (
    <div>
      <div className={styles.header}>
        <h1>Дашборд</h1>
        <div className={styles.periods}>
          {periods.map((item) => (
            <Button
              key={item.value}
              variant={item.value === period ? 'primary' : 'secondary'}
              onClick={() => setPeriod(item.value)}
            >
              {item.title}
            </Button>
          ))}
          <Button variant="secondary" onClick={handleRefresh}>
            Обновить
          </Button>
        </div>
      </div>

      {error && !loading && (
        <div className={styles.error}>
          {error}
          <Button variant="secondary" onClick={() => setReloadKey(reloadKey + 1)}>
            Повторить
          </Button>
        </div>
      )}

      <div className={styles.kpiGrid}>
        <KPICard
          title="Выручка"
          value={loading || !kpi ? '...' : formatPrice(kpi.revenue)}
          hint={kpi && !loading ? `${kpi.payments} оплат с ${formatDate(kpi.date_from)}` : undefined}
        />
        <KPICard title="Новые брони" value={loading || !kpi ? '...' : kpi.bookings} hint="без отменённых" />
        <KPICard
          title="Средняя стоимость брони"
          value={loading || !kpi ? '...' : formatPrice(kpi.avg_booking_price)}
        />
        <KPICard title="Новые гости" value={loading || !kpi ? '...' : kpi.new_guests} hint="зарегистрировались" />
      </div>

      <div className={styles.charts}>
        <ChartContainer
          title={period === 'year' ? 'Выручка по месяцам' : 'Выручка по дням'}
          loading={loading}
          error={error}
          empty={chartEmpty}
          emptyText="За выбранный период оплат не было"
          onRetry={() => setReloadKey(reloadKey + 1)}
        >
          <RevenueChart data={chart} period={period} />
        </ChartContainer>

        <ChartContainer
          title="Самые доходные категории"
          loading={topLoading}
          error={topError}
          empty={top.length === 0}
          emptyText="Броней пока нет"
          onRetry={() => setReloadKey(reloadKey + 1)}
        >
          <TopRoomTypes data={top} />
        </ChartContainer>
      </div>
    </div>
  )
}
