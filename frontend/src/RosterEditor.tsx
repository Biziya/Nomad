import { Review, type Change } from './Review'
import { useState } from 'react'
import {
  displayName,
  headers,
  normalize,
  renameDepartment,
  renameTeam,
  removeEmpty,
  type Unit,
  type Roster,
  type Worker,
} from './team'

export type EditTarget =
  | { kind: 'department'; name: string }
  | { kind: 'team'; unit: Unit }
  | { kind: 'worker'; worker: Worker }
  | { kind: 'delete'; name: string; team?: string }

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
          <input name="Team" required />
        </label>
      )}
    </>
  )
}

export function RosterEditor({
  target,
  roster,
  apply,
  close,
}: {
  target: EditTarget
  roster: Roster
  apply: (r: Roster) => void
  close: () => void
}) {
  const [issue, error] = useState('')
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
        note="You can undo this until you reload the page."
        action={target.team ? 'Delete team' : 'Delete department'}
        danger
        onCancel={close}
        onAccept={() => {
          try {
            apply(removeEmpty(roster, target.name, target.team))
          } catch (e) {
            error((e as Error).message)
          }
        }}
      >
        {issue && <p role="alert">{issue}</p>}
      </Review>
    )
  const worker = target.kind === 'worker' ? target.worker : null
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
          error('')
          const data = new FormData(e.currentTarget)
          const get = (key: string) => String(data.get(key) ?? '').trim()
          try {
            if (worker) {
              const [department, surname, givenName, reg, phone, team] =
                headers.map(get)
              const register = reg.toUpperCase()
              if (!surname || !givenName || !normalize(register) || !team)
                throw Error('Fill in the fields marked with *.')
              if (
                roster.workers.some(
                  (w) =>
                    w.id !== worker.id &&
                    normalize(w.register) === normalize(register),
                )
              )
                throw Error('Another worker uses this register number.')
              const found = roster.teams.find(
                (t) =>
                  t.department === department &&
                  t.name.toUpperCase() === team.toUpperCase(),
              )
              const updated = {
                ...worker,
                department,
                team: found?.name ?? team,
                surname,
                givenName,
                register,
                phone,
              }
              const next = {
                ...roster,
                teams: found
                  ? roster.teams
                  : [...roster.teams, { department, name: team }],
                workers: roster.workers.map((w) =>
                  w.id === worker.id ? updated : w,
                ),
              }
              const fields = [
                'department',
                'surname',
                'givenName',
                'register',
                'phone',
                'team',
              ] as const
              const changes = fields
                .map((key, i) => ({
                  label: headers[i],
                  before: worker[key],
                  after: updated[key],
                }))
                .filter((c) => c.before !== c.after)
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
            error((e as Error).message)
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
          </>
        ) : (
          <label>
            <span>New name</span>
            <input name="name" required defaultValue={original} />
          </label>
        )}
        {issue && <p role="alert">{issue}</p>}
        <div className="line">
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
          action={worker ? 'Save changes' : 'Rename ' + target.kind}
          onCancel={() => confirm(null)}
          onAccept={() => apply(pending.roster)}
        />
      )}
    </>
  )
}
