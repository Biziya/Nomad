import { FileSpreadsheet } from 'lucide-react'
import { useState } from 'react'
import { useWorkspace } from '../app/workspace'
import { api } from '../shared/api'
import { scheduleExport } from './export'

export function ExportButton() {
  const { year, month, rows, days, cells, entries, view, notify } =
    useWorkspace()
  const [busy, setBusy] = useState(false)
  async function download() {
    setBusy(true)
    try {
      const data = scheduleExport(
        year,
        month,
        rows,
        days,
        cells,
        entries,
        view.entries,
      )
      const file = await api.exportSchedule(data)
      const link = document.createElement('a')
      link.download =
        'Nomad-Schedule-' +
        year +
        '-' +
        String(data.month).padStart(2, '0') +
        '.xlsx'
      link.href = URL.createObjectURL(file)
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
      notify('success', 'Schedule exported.')
    } catch (error) {
      notify('error', (error as Error).message, 'Export failed')
    } finally {
      setBusy(false)
    }
  }
  return (
    <button
      className="control"
      onClick={download}
      disabled={busy || !rows.length}
      aria-busy={busy}
    >
      <FileSpreadsheet /> {busy ? 'Exporting…' : 'Export'}
    </button>
  )
}
