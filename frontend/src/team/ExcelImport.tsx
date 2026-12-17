import { useState } from 'react'
import { Download } from 'lucide-react'
import { api, ApiError } from '../shared/api'
import { importRoster, importSchedule } from '../app/importExcel'
import type { Roster } from './team'

type Kind = 'roster' | 'schedule'
type Ready = { summary: string; apply: () => boolean }

const plural = (n: number, word: string, many = word + 's') =>
  n + ' ' + (n === 1 ? word : many)

/**
 * Import Excel: the backend reads and checks the file; a clean file becomes
 * unsaved changes (one undo step) that the next Save reviews and writes.
 */
export function ExcelImport({
  roster,
  base,
  cells,
  year,
  onRoster,
  onCells,
}: {
  roster: Roster
  base: (workerId: string) => readonly string[] | undefined
  cells: Record<string, string>
  year: number
  onRoster: (next: Roster, message: string) => boolean
  onCells: (next: Record<string, string>, message: string) => boolean
}) {
  const [kind, setKind] = useState<Kind>('roster')
  const [busy, setBusy] = useState(false)
  const [problems, setProblems] = useState<string[]>([])
  const [ready, setReady] = useState<Ready | null>(null)

  async function read(file: File) {
    setBusy(true)
    setProblems([])
    setReady(null)
    try {
      if (kind === 'roster') {
        const { rows } = await api.readRoster(file)
        const result = importRoster(roster, rows)
        setReady({
          summary: [
            plural(result.added, 'new person', 'new people'),
            result.updated + ' updated',
            result.unchanged + ' unchanged',
          ].join(' · '),
          apply: () =>
            onRoster(result.next, 'Roster from ' + file.name + ' added.'),
        })
      } else {
        const { cells: read, skipped } = await api.readSchedule(file, year)
        const result = importSchedule(roster.workers, base, cells, read)
        setReady({
          summary:
            plural(result.changed, 'day') +
            ' change for ' +
            plural(result.people, 'person', 'people') +
            (skipped.length ? ' · skipped sheets: ' + skipped.join(', ') : ''),
          apply: () =>
            result.changed > 0 &&
            onCells(result.next, 'Schedule from ' + file.name + ' added.'),
        })
      }
    } catch (error) {
      const list = error instanceof ApiError ? error.problems : []
      setProblems([(error as Error).message, ...list])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="import">
      <div className="tabs mb-[12px]" role="radiogroup" aria-label="File kind">
        {(['roster', 'schedule'] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            aria-pressed={kind === k}
            disabled={busy}
            onClick={() => {
              setKind(k)
              setProblems([])
              setReady(null)
            }}
          >
            {k === 'roster' ? 'Roster' : 'Schedule ' + year}
          </button>
        ))}
      </div>
      {kind === 'roster' ? (
        <p>
          First sheet, with the columns Department · Surname · Given name ·
          Register no. · Work phone · Team. A known register number updates that
          person; a new one adds a person. A blank team means General.
        </p>
      ) : (
        <p>
          One sheet per month (Jan, January, 1 or 1-р сар) with a Register no.
          column and day columns 1–31. The file wins: an empty day clears that
          day for everyone listed.
        </p>
      )}
      <a
        className="file-label mb-[12px] inline-flex"
        href={api.templateUrl(kind, year)}
        download
      >
        <Download /> Download template
      </a>
      <input
        type="file"
        aria-label="Excel file"
        accept=".xlsx"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void read(file)
        }}
      />
      {busy && <p>Reading the workbook…</p>}
      {problems.length > 0 && (
        <div role="alert" className="mt-[12px]">
          <strong>{problems[0]}</strong>
          <ul className="max-h-[190px] overflow-auto">
            {problems.slice(1).map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}
      {ready && (
        <div className="mt-[12px]">
          <p>{ready.summary}</p>
          <button
            className="primary"
            onClick={() => ready.apply() && setReady(null)}
          >
            Add to unsaved changes
          </button>
        </div>
      )}
    </div>
  )
}
