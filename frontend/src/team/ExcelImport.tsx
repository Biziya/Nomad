import { useState } from 'react'
import { Download } from 'lucide-react'
import { api, ApiError } from '../shared/api'
import { importRoster } from '../app/importExcel'
import type { Entry } from '../data'
import { ScheduleImport } from './ScheduleImport'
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
  lookup,
  month,
  onRoster,
  onCells,
}: {
  roster: Roster
  base: (workerId: string) => readonly string[] | undefined
  cells: Record<string, string>
  year: number
  lookup: Record<string, Entry>
  /** The month on screen; the schedule import starts on it. */
  month: number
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
      {kind === 'schedule' ? (
        <ScheduleImport
          roster={roster}
          base={base}
          cells={cells}
          year={year}
          lookup={lookup}
          shown={month}
          onCells={onCells}
        />
      ) : (
        <>
          <p>
            First sheet, with the columns Department · Surname · Given name ·
            Register no. · Work phone · Team. A known register number updates
            that person; a new one adds a person. A blank team means General.
          </p>
          <a
            className="file-label mb-[12px] inline-flex"
            href={api.templateUrl('roster', year)}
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
        </>
      )}
    </div>
  )
}
