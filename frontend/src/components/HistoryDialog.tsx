import { useEffect, useState } from 'react'
import { History } from 'lucide-react'
import { Modal } from './Modal'
import { Dropdown } from './Dropdown'
import { api, type HistoryEntry } from '../shared/api'
import { months } from '../schedule/calendar'
import { displayName, type Roster } from '../team/team'
import { historyText, shortAccount } from '../app/historyLines'

const everyone = ''
const wholeYear = 'year'

/**
 * History: saved changes, newest first, with who made them and when.
 * Filter by month (of the year on screen) and by person.
 */
export function HistoryDialog({
  year,
  month: shown,
  roster,
  close,
}: {
  year: number
  month: number
  roster: Roster
  close: () => void
}) {
  const [month, setMonth] = useState(String(shown))
  const [person, setPerson] = useState(everyone)
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null)
  const [problem, setProblem] = useState('')
  useEffect(() => {
    let current = true
    setEntries(null)
    setProblem('')
    api
      .history(year, month === wholeYear ? undefined : Number(month), person)
      .then((list) => current && setEntries(list))
      .catch((error) => current && setProblem((error as Error).message))
    return () => {
      current = false
    }
  }, [year, month, person])
  const people = [...roster.workers].sort((a, b) =>
    displayName(a).localeCompare(displayName(b)),
  )
  return (
    <Modal icon={History} title="History" close={close}>
      <div className="history-filters mt-3 grid grid-cols-2 gap-2">
        <Dropdown
          label="Month"
          value={month}
          onChange={setMonth}
          options={[
            ...months.map((m, i) => ({
              value: String(i),
              label: m + ' ' + year,
            })),
            { value: wholeYear, label: 'All of ' + year },
          ]}
        />
        <Dropdown
          label="Person"
          value={person}
          onChange={setPerson}
          options={[
            { value: everyone, label: 'Everyone' },
            ...people.map((w) => ({ value: w.id, label: displayName(w) })),
          ]}
        />
      </div>
      {problem && <p role="alert">{problem}</p>}
      {!entries && !problem && <p className="history-note">Loading…</p>}
      {entries && !entries.length && (
        <p className="history-note">No saved changes here yet.</p>
      )}
      {entries && entries.length > 0 && (
        <ol className="history-list">
          {entries.map((entry, i) => (
            <li key={i}>
              <span>{historyText(entry)}</span>
              <small title={entry.by}>
                {shortAccount(entry.by)} ·{' '}
                {new Date(entry.at).toLocaleString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </small>
            </li>
          ))}
        </ol>
      )}
    </Modal>
  )
}
