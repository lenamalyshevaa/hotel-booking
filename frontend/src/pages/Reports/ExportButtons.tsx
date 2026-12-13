import { useState } from 'react'
import { reportsApi } from '../../api/reports'
import { useNotification } from '../../components/Notification/NotificationContext'
import { Button } from '../../components/ui/Button'
import type { ExportFormat } from '../../types/report'
import { handleApiError } from '../../utils/apiErrorHandler'
import { downloadBlob } from '../../utils/download'
import styles from './Reports.module.css'

interface ExportButtonsProps {
  dateFrom: string
  dateTo: string
  disabled?: boolean
}

const fileNames: Record<ExportFormat, string> = {
  csv: 'revenue-by-room-type.csv',
  excel: 'revenue-by-room-type.xlsx',
}

export function ExportButtons({ dateFrom, dateTo, disabled = false }: ExportButtonsProps) {
  const showNotification = useNotification()
  // Какой файл сейчас готовится, чтобы показать это на кнопке
  const [exporting, setExporting] = useState<ExportFormat | null>(null)

  async function handleExport(format: ExportFormat) {
    try {
      setExporting(format)
      const blob = await reportsApi.exportRevenueByRoomType(
        { date_from: dateFrom || undefined, date_to: dateTo || undefined },
        format,
      )
      downloadBlob(blob, fileNames[format])
    } catch (err) {
      showNotification(`Не удалось выгрузить отчёт: ${handleApiError(err)}`, 'error')
    } finally {
      setExporting(null)
    }
  }

  return (
    <div className={styles.exportButtons}>
      <Button variant="secondary" disabled={disabled || exporting !== null} onClick={() => handleExport('csv')}>
        {exporting === 'csv' ? 'Готовим CSV...' : 'Скачать CSV'}
      </Button>
      <Button disabled={disabled || exporting !== null} onClick={() => handleExport('excel')}>
        {exporting === 'excel' ? 'Готовим Excel...' : 'Скачать Excel'}
      </Button>
    </div>
  )
}
