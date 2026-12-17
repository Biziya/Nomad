import { useMemo, useState } from 'react'
import { DatabaseBackup } from 'lucide-react'
import { Modal } from '../components/Modal'
import { api } from '../shared/api'
import type { Notify } from '../shared/toasts'
import type { BrowserImport } from '../shared/api'
import type { Records } from '../shared/storage'
import { sampleRoster } from '../data'
import { loadRoster } from '../team/team'
import { sampleDays } from '../schedule/groups'
import {
  importSummary,
  toBrowserImport,
  type DatabaseView,
} from './fromDatabase'

/** The browser copy only ever held 2026 ("nomad.schedule.2026"). */
const browserYear = 2026

/** What this browser would move, or null once the database has people. */
export function useMoveData(view: DatabaseView, records: Records) {
  return useMemo(
    () =>
      view.roster.workers.length
        ? null
        : toBrowserImport(
            loadRoster(records['nomad.team'], sampleRoster),
            records['nomad.codes'],
            records['nomad.schedule.2026'],
            sampleDays,
            browserYear,
            365,
          ),
    [view, records],
  )
}

/**
 * Shown once while the database is empty: moves what this browser shows
 * into the database. The browser copy is left as it is.
 */
export function MoveDataDialog({
  data,
  notify,
  later,
  moved,
}: {
  data: BrowserImport
  notify: Notify
  later: () => void
  moved: () => void
}) {
  const [busy, setBusy] = useState(false)
  const count = useMemo(() => importSummary(data), [data])
  async function confirm() {
    setBusy(true)
    try {
      const result = await api.importBrowser(data)
      notify(
        'success',
        result.employees +
          ' people and ' +
          result.days.toLocaleString() +
          ' filled days are now in the database.',
        'Data moved',
      )
      moved()
    } catch (error) {
      notify('error', (error as Error).message, 'Couldn’t move the data')
      setBusy(false)
    }
  }
  const rows: [string, number][] = [
    ['Departments', count.departments],
    ['Teams', count.teams],
    ['People', count.employees],
    ['Custom codes', count.codes],
    ['Filled days', count.days],
  ]
  return (
    <Modal
      icon={DatabaseBackup}
      title="Move your data to the database"
      close={() => !busy && later()}
    >
      <p className="mt-3 text-[13px]">
        The database is empty. This copies the schedule this browser shows into
        it, so everyone sees the same data. Your browser copy stays as it is.
      </p>
      <dl className="move-summary">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value.toLocaleString()}</dd>
          </div>
        ))}
      </dl>
      <div className="line">
        <button
          type="button"
          className="control"
          disabled={busy}
          onClick={later}
        >
          Not now
        </button>
        <button
          type="button"
          className="primary"
          disabled={busy}
          onClick={confirm}
        >
          {busy ? 'Moving…' : 'Move data'}
        </button>
      </div>
    </Modal>
  )
}
