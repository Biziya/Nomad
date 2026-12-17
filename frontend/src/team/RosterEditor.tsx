import { Trash2, UserRoundPen, PencilLine } from 'lucide-react'
import { Modal } from '../components/Modal'
import { Review, type Change } from '../components/Review'
import { useState } from 'react'
import {
  displayName,
  headers,
  updateWorker,
  withRoster,
  renameDepartment,
  renameTeam,
  removeEmpty,
  removeWorker,
  type Unit,
  type Roster,
  type Worker,
} from './team'
import { RosterFields, rosterFieldChanges } from './RosterFields'

export type EditTarget =
  | { kind: 'department'; name: string }
  | { kind: 'team'; unit: Unit }
  | { kind: 'worker'; worker: Worker }
  | { kind: 'delete'; name: string; team?: string }

export function editMessage(target: EditTarget) {
  switch (target.kind) {
    case 'delete':
      return target.team ? 'Team deleted.' : 'Department deleted.'
    case 'worker':
      return 'Worker updated.'
    case 'department':
      return 'Department renamed.'
    case 'team':
      return 'Team renamed.'
  }
}

export function RosterDialog({
  target,
  roster,
  apply,
  close,
}: {
  target: EditTarget
  roster: Roster
  apply: (next: Roster, message?: string) => void
  close: () => void
}) {
  return (
    <Modal
      icon={
        target.kind === 'delete'
          ? Trash2
          : target.kind === 'worker'
            ? UserRoundPen
            : PencilLine
      }
      title={
        target.kind === 'delete'
          ? target.team
            ? 'Delete team?'
            : 'Delete department?'
          : target.kind === 'worker'
            ? 'Edit ' + displayName(target.worker)
            : 'Rename ' + target.kind
      }
      close={close}
    >
      <RosterEditor
        roster={roster}
        target={target}
        apply={apply}
        close={close}
      />
    </Modal>
  )
}

export function WorkerFields({ worker }: { worker?: Worker }) {
  const values = [
    worker?.surname,
    worker?.givenName,
    worker?.register,
    worker?.phone,
  ]
  return (
    <>
      {headers.slice(1, 5).map((h, i) => (
        <label key={h}>
          <span>
            {h}
            {i === 3 ? ' (optional)' : ''}
          </span>
          <input
            name={h}
            defaultValue={values[i]}
            required={i !== 3}
            type={i === 3 ? 'tel' : 'text'}
          />
        </label>
      ))}
    </>
  )
}

export function Placement({
  roster,
  current,
  worker,
  mode,
}: {
  roster: Roster
  current: string
  worker?: Worker
  mode: 'Team' | 'Worker' | 'Edit'
}) {
  const [dept, setDept] = useState(current || roster.departments[0] || '')
  const options = roster.teams.filter((t) => t.department === dept)
  const [team, setTeam] = useState(worker?.team || options[0]?.name || '')
  return (
    <>
      <label>
        <span>Department</span>
        <select
          name={dept ? 'Department' : undefined}
          value={dept}
          required={!!dept}
          onChange={(e) => {
            const d = e.target.value
            setDept(d)
            setTeam(roster.teams.find((t) => t.department === d)?.name || '')
          }}
        >
          {roster.departments.map((d) => (
            <option key={d}>{d}</option>
          ))}
          {mode !== 'Edit' && <option value="">+ New department</option>}
        </select>
      </label>
      {!dept && (
        <label>
          <span>New department name</span>
          <input type="hidden" name="newDepartment" value="yes" />
          <input name="Department" required />
        </label>
      )}
      {mode !== 'Team' && options.length > 0 && (
        <label>
          <span>Team</span>
          <select
            name={team ? 'Team' : undefined}
            value={team}
            required={!!team}
            onChange={(e) => setTeam(e.target.value)}
          >
            {options.map((t) => (
              <option key={t.name}>{t.name}</option>
            ))}
            <option value="">+ New team</option>
          </select>
        </label>
      )}
      {(!team || mode === 'Team') && (
        <label>
          <span>New team name</span>
          <input type="hidden" name="newTeam" value="yes" />
          <input name="Team" required />
        </label>
      )}
    </>
  )
}

function RosterEditor({
  target,
  roster,
  apply,
  close,
}: {
  target: EditTarget
  roster: Roster
  apply: (r: Roster, message?: string) => void
  close: () => void
}) {
  const [issue, setError] = useState('')
  const [removing, setRemoving] = useState(false)
  const [pending, confirm] = useState<{
    roster: Roster
    changes: Change[]
  } | null>(null)
  if (target.kind === 'delete')
    return (
      <Review
        changes={[
          { label: 'Department', after: target.name },
          ...(target.team ? [{ label: 'Team', after: target.team }] : []),
        ]}
        note="It stays until you save. Saving keeps the record, so nothing that used it breaks."
        action={target.team ? 'Delete team' : 'Delete department'}
        danger
        onCancel={close}
        onAccept={() => {
          try {
            apply(removeEmpty(roster, target.name, target.team))
          } catch (e) {
            setError((e as Error).message)
          }
        }}
      >
        {issue && <p role="alert">{issue}</p>}
      </Review>
    )
  const worker = target.kind === 'worker' ? target.worker : null
  if (worker && removing)
    return (
      <Review
        changes={[
          { label: 'Person', after: displayName(worker) },
          { label: 'Team', after: worker.department + ' / ' + worker.team },
        ]}
        note="Their past schedule stays. After saving, People & teams → Removed people can bring them back."
        action="Remove person"
        cancel="Back"
        danger
        onCancel={() => setRemoving(false)}
        onAccept={() =>
          apply(removeWorker(roster, worker.id), 'Person removed.')
        }
      />
    )
  const original =
    target.kind === 'team'
      ? target.unit.name
      : target.kind === 'worker'
        ? displayName(target.worker)
        : target.name
  return (
    <>
      <form
        hidden={!!pending}
        onSubmit={(e) => {
          e.preventDefault()
          setError('')
          const data = new FormData(e.currentTarget)
          const get = (key: string) => String(data.get(key) ?? '').trim()
          try {
            if (worker) {
              const { updated, next } = withRoster(
                updateWorker(roster, worker, headers.map(get)),
                get('Roster'),
                get('Cycle start'),
              )
              const fields = [
                'department',
                'surname',
                'givenName',
                'register',
                'phone',
                'team',
              ] as const
              const changes = [
                ...fields.map((key, i) => ({
                  label: headers[i],
                  before: worker[key],
                  after: updated[key],
                })),
                ...rosterFieldChanges(worker, updated),
              ].filter((c) => c.before !== c.after)
              if (!changes.length) throw Error('Nothing changed.')
              confirm({ roster: next, changes })
            } else if (target.kind === 'department' || target.kind === 'team') {
              const name = get('name')
              if (name === original) throw Error('Enter a different name.')
              const next =
                target.kind === 'department'
                  ? renameDepartment(roster, original, name)
                  : renameTeam(roster, target.unit, name)
              confirm({
                roster: next,
                changes: [
                  ...(target.kind === 'team'
                    ? [{ label: 'Department', after: target.unit.department }]
                    : []),
                  { label: 'Name', before: original, after: name },
                ],
              })
            }
          } catch (e) {
            setError((e as Error).message)
          }
        }}
      >
        {worker ? (
          <>
            <Placement
              mode="Edit"
              roster={roster}
              current={worker.department}
              worker={worker}
            />
            <WorkerFields worker={worker} />
            <RosterFields worker={worker} />
          </>
        ) : (
          <label>
            <span>New name</span>
            <input name="name" required defaultValue={original} />
          </label>
        )}
        {issue && <p role="alert">{issue}</p>}
        <div className="line">
          {worker && (
            <button
              type="button"
              className="control danger-action mr-auto"
              onClick={() => setRemoving(true)}
            >
              <Trash2 /> Remove person
            </button>
          )}
          <button type="button" className="control" onClick={close}>
            Cancel
          </button>
          <button className="primary">Review changes</button>
        </div>
      </form>
      {pending && (
        <Review
          changes={pending.changes}
          cancel="Back"
          action={worker ? 'Apply changes' : 'Rename ' + target.kind}
          onCancel={() => confirm(null)}
          onAccept={() => apply(pending.roster)}
        />
      )}
    </>
  )
}
