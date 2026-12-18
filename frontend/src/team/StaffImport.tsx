import { useState } from 'react'
import { Download } from 'lucide-react'
import { api, ApiError } from '../shared/api'
import { importRoster } from '../app/importExcel'
import type { Roster } from './team'

type Ready = { summary: string; apply: () => boolean }

const plural = (n: number, word: string, many = word + 's') =>
  n + ' ' + (n === 1 ? word : many)

/**
 * Staff list import: the backend reads and checks the file; a clean file
 * becomes team changes (one undo step) when you choose Add to team; they
 * reach the database with Save to database.
 */
export function StaffImport({
  roster,
  year,
  onRoster,
}: {
  roster: Roster
  /** The year on screen, for the template. */
  year: number
  onRoster: (next: Roster, message: string) => boolean
}) {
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
      <p>
        First sheet, with the columns Department · Surname · Given name ·
        Register no. · Work phone · Team. A known register number updates that
        person; a new one adds a person. A blank team means General.
      </p>
      <a
        className="file-label mr-3 mb-[12px] inline-flex"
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
            Add to team
          </button>
        </div>
      )}
    </div>
  )
}
