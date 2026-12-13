import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { ChartPoint, Period } from '../../types/report'
import { formatPrice } from '../../utils/labels'

interface RevenueChartProps {
  data: ChartPoint[]
  period: Period
}

// Подпись точки: "15 дек" для дней и "дек 2026" для месяцев (период "год")
function formatPoint(value: string, period: Period) {
  const date = new Date(value)
  if (period === 'year') {
    return date.toLocaleDateString('ru-RU', { month: 'short', year: 'numeric' })
  }
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}

// 125000 -> "125 тыс.", чтобы подписи оси не занимали полграфика
function formatAxis(value: number) {
  if (value >= 1000) {
    return `${(value / 1000).toLocaleString('ru-RU')} тыс.`
  }
  return value.toLocaleString('ru-RU')
}

export function RevenueChart({ data, period }: RevenueChartProps) {
  // Recharts нужны числа, а API отдаёт суммы строками
  const points = data.map((point) => ({ date: point.date, amount: Number(point.amount) }))

  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={points} margin={{ top: 10, right: 20, bottom: 0, left: 10 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
        <XAxis dataKey="date" tickFormatter={(value) => formatPoint(value, period)} />
        <YAxis tickFormatter={formatAxis} width={70} />
        <Tooltip
          formatter={(value) => [formatPrice(String(value)), 'Выручка']}
          labelFormatter={(label) => formatPoint(String(label), period)}
        />
        <Line
          type="monotone"
          dataKey="amount"
          stroke="#2e86c1"
          strokeWidth={2}
          dot={period !== 'month'}
          name="Выручка"
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
