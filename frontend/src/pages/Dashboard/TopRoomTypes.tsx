import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { RoomTypeRevenue } from '../../types/report'
import { formatPrice } from '../../utils/labels'

// Горизонтальные столбцы: названия категорий длинные и слева читаются лучше
export function TopRoomTypes({ data }: { data: RoomTypeRevenue[] }) {
  const items = data.map((item) => ({ name: item.room_type, revenue: Number(item.revenue) }))

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={items} layout="vertical" margin={{ top: 10, right: 20, bottom: 0, left: 10 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" horizontal={false} />
        <XAxis type="number" tickFormatter={(value) => `${value / 1000} тыс.`} />
        <YAxis type="category" dataKey="name" width={120} />
        <Tooltip formatter={(value) => [formatPrice(String(value)), 'Выручка']} />
        <Bar dataKey="revenue" fill="#2e86c1" radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
