import { useCallback, useEffect, useState } from 'react'
import { RotateCcw, Trash2 } from 'lucide-react'
import { api, type RemovedPerson } from '../shared/api'
import { Modal } from '../components/Modal'
import { Review } from '../components/Review'
import { PeopleTable } from './PeopleTable'
import { SelectionBar } from './SelectionBar'
import { peopleView, type PersonRow, type TableState } from './peopleView'
import { TeamPicker } from './TeamPicker'
import { nameList, restoredWorker, restoreToOldTeams, unitLabel } from './bulk'
import type { Roster, Unit, Worker } from './team'

/**
 * People removed in earlier saves, in a light red box. Tick people to restore
 * them to their old team or to a team you pick (unsaved until Save to
 * database), or to delete them for good: that deletes them and their past
 * schedule straight away and can't be undone.
 */
export function RemovedPeople({
  roster,
  restore,
  table,
}: {
  roster: Roster
  restore: (workers: Worker[], message: string) => boolean
  /** This tab's column filters and sort. */
  table: TableState
}) {
  const [people, setPeople] = useState<RemovedPerson[] | null>(null)
  const [problem, setProblem] = useState('')
  const [note, setNote] = useState('')
  const [ticked, setTicked] = useState<Set<string>>(new Set())
  const [unit, setUnit] = useState<Unit | null>(null)
  const [deleting, setDeleting] = useState<RemovedPerson[] | null>(null)
  const [busy, setBusy] = useState(false)
  const load = useCallback(
    () => api.removed().then(setPeople, (e: Error) => setProblem(e.message)),
    [],
  )
  useEffect(() => void load(), [load])

  if (problem && !people) return <p role="alert">{problem}</p>
  if (!people) return <p>Loading removed people…</p>
  const back = new Set(roster.workers.map((w) => w.id))
  const shown = people.filter((p) => !back.has(String(p.id)))
  const chosen = shown.filter((p) => ticked.has(String(p.id)))
  const rows: PersonRow[] = shown.map((p) => ({
    key: String(p.id),
    department: p.department,
    team: p.team,
    note: p.teamActive ? '' : '(team removed)',
    jobTitle: p.jobTitle ?? '',
    givenName: p.givenName,
    surname: p.surname,
    workerId: p.workerId ?? '',
    registerNo: p.registerNo ?? '',
    phone: p.workPhone ?? '',
  }))
  const { searched, shown: visible } = peopleView(rows, '', table)
  const filtered = Object.keys(table.filters).length > 0
  function set(next: string[], on: boolean) {
    setTicked((old) => {
      const copy = new Set(old)
      for (const k of next) {
        if (on) copy.add(k)
        else copy.delete(k)
      }
      return copy
    })
  }
  const clear = () => {
    setTicked(new Set())
    setProblem('')
    setNote('')
  }

  function restoreOld() {
    const { back: workers, homeless } = restoreToOldTeams(roster, chosen)
    if (workers.length) restore(workers, count(workers.length) + ' restored.')
    setTicked(new Set(homeless.map((p) => String(p.id))))
    setNote(
      homeless.length
        ? nameList(homeless) +
            ': their old team is gone. Pick a team and use Restore to.'
        : '',
    )
  }
  function restoreTo(to: Unit) {
    if (restore(chosen.map((p) => restoredWorker(p, to)), count(chosen.length) + ' restored to ' + unitLabel(to) + '.'))
      clear()
  }
  async function deleteForGood(list: RemovedPerson[]) {
    setBusy(true)
    try {
      await api.deleteRemoved(list.map((p) => p.id))
      setDeleting(null)
      clear()
      setNote(count(list.length) + ' deleted for good.')
      await load()
    } catch (e) {
      setDeleting(null)
      setProblem((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="people-list removed-box" aria-label="Removed people">
      <SelectionBar
        count={chosen.length}
        clear={clear}
        danger
        hint="Tick people to restore them or delete them for good."
      >
        <button type="button" className="control" onClick={restoreOld}>
          <RotateCcw /> Restore to old team
        </button>
        <span className="text-[13px] text-muted">or to</span>
        <TeamPicker roster={roster} value={unit} onChange={setUnit} />
        <button
          type="button"
          className="control"
          disabled={!unit}
          onClick={() => unit && restoreTo(unit)}
        >
          <RotateCcw /> Restore
        </button>
        <button
          type="button"
          className="control danger-action"
          onClick={() => setDeleting(chosen)}
        >
          <Trash2 /> Delete for good
        </button>
      </SelectionBar>
      {problem && <p role="alert">{problem}</p>}
      {note && <p role="status">{note}</p>}
      <div className="people-head">
        <strong>Removed people</strong>
        <small>
          {visible.length} of {rows.length} people · Restored people come back
          with their past schedule once saved.
        </small>
        {filtered && (
          <button type="button" className="clear-filters" onClick={table.clear}>
            Clear all filters
          </button>
        )}
      </div>
      <PeopleTable
        rows={visible}
        searched={searched}
        table={table}
        ticked={ticked}
        set={set}
        empty={filtered ? 'No one matches your filters.' : 'No one has been removed.'}
      />
      {deleting && (
        <Modal
          icon={Trash2}
          title={'Delete ' + count(deleting.length) + ' for good?'}
          close={() => !busy && setDeleting(null)}
        >
          <Review
            changes={[{ label: 'People', after: nameList(deleting) }]}
            note="This cannot be undone. They and their past schedule are deleted from the database now, not at Save to database."
            action={busy ? 'Deleting…' : 'Delete for good'}
            cancel="Cancel"
            danger
            onCancel={() => !busy && setDeleting(null)}
            onAccept={() => !busy && void deleteForGood(deleting)}
          />
        </Modal>
      )}
    </section>
  )
}

const count = (n: number) => (n === 1 ? '1 person' : n + ' people')
