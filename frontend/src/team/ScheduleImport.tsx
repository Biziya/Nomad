import { useState } from 'react'
import { Download } from 'lucide-react'
import { api, ApiError } from '../shared/api'
import { importSchedule } from '../app/importExcel'
import { MonthPreview } from '../components/MonthPreview'
import { Dropdown } from '../components/Dropdown'
import { daysIn, months } from '../schedule/calendar'
import type { Entry } from '../data'
import { displayName, type Roster } from './team'

type Sheet = { name: string; month: number | null }
type Ready = ReturnType<typeof importSchedule> & { file: string }

/**
 * Schedule import, one month at a time: choose the month, upload the file,
 * pick the sheet that holds it (the one named like the month is picked for
 * you), check the preview, then add it (one undo step) and Save to database.
 */
export function ScheduleImport({
  roster,
  base,
  cells,
  year,
  lookup,
  shown,
  onCells,
}: {
  roster: Roster
  base: (workerId: string) => readonly string[] | undefined
  cells: Record<string, string>
  year: number
  lookup: Record<string, Entry>
  /** The month on screen, where the import starts. */
  shown: number
  onCells: (next: Record<string, string>, message: string) => boolean
}) {
  const [month, setMonth] = useState(shown)
  const [file, setFile] = useState<File | null>(null)
  const [sheets, setSheets] = useState<Sheet[]>([])
  const [sheet, setSheet] = useState('')
  const [busy, setBusy] = useState(false)
  const [problems, setProblems] = useState<string[]>([])
  const [ready, setReady] = useState<Ready | null>(null)

  const matching = (list: Sheet[], m: number) =>
    list.find((s) => s.month === m + 1)?.name ?? list[0]?.name ?? ''
  function fail(error: unknown) {
    const list = error instanceof ApiError ? error.problems : []
    setProblems([(error as Error).message, ...list])
  }
  async function open(picked: File) {
    setBusy(true)
    setProblems([])
    setReady(null)
    setFile(picked)
    try {
      const found = (await api.excelSheets(picked)).sheets
      setSheets(found)
      setSheet(matching(found, month))
    } catch (error) {
      setSheets([])
      fail(error)
    } finally {
      setBusy(false)
    }
  }
  async function read() {
    if (!file || !sheet) return
    setBusy(true)
    setProblems([])
    try {
      const { cells: found } = await api.readSchedule(file, year, {
        month,
        sheet,
      })
      setReady({
        ...importSchedule(roster.workers, base, cells, found),
        file: file.name,
      })
    } catch (error) {
      fail(error)
    } finally {
      setBusy(false)
    }
  }

  const people = ready
    ? roster.workers
        .filter((w) => ready.ids.includes(w.id))
        .map((w) => ({
          id: w.id,
          name: displayName(w),
          days: [...(base(w.id) ?? Array<string>(daysIn(year)).fill(''))],
        }))
    : []
  const label = months[month] + ' ' + year
  // The chosen sheet's name looks like another month (1–12), or 0.
  const named = sheets.find((s) => s.name === sheet)?.month ?? 0
  const mismatch = named && named !== month + 1 ? named : 0
  return (
    <>
      <p>
        One month at a time. The sheet needs a Register no. column and day
        columns 1–31. The file wins: an empty day clears that day for everyone
        listed.
      </p>
      <div className="import-steps">
        <label>
          <span>1. Month to fill</span>
          <Dropdown
            className="w-[170px]"
            value={String(month)}
            disabled={busy}
            options={months.map((m, i) => ({
              value: String(i),
              label: m + ' ' + year,
              text: m,
            }))}
            onChange={(v) => {
              setMonth(+v)
              setSheet(matching(sheets, +v))
              setReady(null)
            }}
          />
        </label>
        <a
          className="file-label inline-flex"
          href={api.templateUrl('schedule', year, month)}
          download
        >
          <Download /> Template for {label}
        </a>
        <label>
          <span>2. Excel file</span>
          <input
            type="file"
            aria-label="Excel file"
            accept=".xlsx"
            disabled={busy}
            onChange={(e) => {
              const picked = e.target.files?.[0]
              e.target.value = ''
              if (picked) void open(picked)
            }}
          />
          {file && <small>{file.name}</small>}
        </label>
        {sheets.length > 0 && (
          <label>
            <span>3. Sheet with {label}</span>
            <Dropdown
              className="w-[230px]"
              value={sheet}
              disabled={busy}
              options={sheets.map((s) => ({
                value: s.name,
                label:
                  s.name +
                  (s.month ? ' (looks like ' + months[s.month - 1] + ')' : ''),
              }))}
              onChange={(name) => {
                setSheet(name)
                setReady(null)
              }}
            />
          </label>
        )}
        {sheets.length > 0 && (
          <button
            type="button"
            className="control"
            disabled={busy || !sheet}
            onClick={() => void read()}
          >
            Preview {sheet} as {label}
          </button>
        )}
      </div>
      {mismatch > 0 && (
        <p className="text-warning">
          Sheet {sheet} looks like {months[mismatch - 1]}, but it will be read
          as {label}. Pick another sheet if that's not what you want.
        </p>
      )}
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
          <MonthPreview
            people={people}
            before={cells}
            after={ready.next}
            year={year}
            lookup={lookup}
          />
          <p className="mt-[10px]">
            {ready.changed}{' '}
            {ready.changed === 1 ? 'day changes' : 'days change'} for{' '}
            {ready.people} {ready.people === 1 ? 'person' : 'people'}.
          </p>
          <button
            className="primary"
            disabled={!ready.changed}
            onClick={() =>
              onCells(
                ready.next,
                'Schedule for ' + label + ' from ' + ready.file + ' added.',
              ) && setReady(null)
            }
          >
            Add to schedule
          </button>
        </div>
      )}
    </>
  )
}
