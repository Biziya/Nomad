import type { Notify } from '../shared/toasts'
import type { useWorkerDrag } from './useWorkerDrag'

import { useState, type ReactNode } from 'react'
import { displayName, findTeam, headers, parseTeam, type Roster } from './team'
import { Placement, WorkerFields, type EditTarget } from './RosterEditor'
import { Pencil, Trash2, GripVertical } from 'lucide-react'
import type { SheetData } from 'read-excel-file/browser'

export function ManageTeam({
  roster,
  current,
  apply,
  edit,
  drag,
  controls,
  notify,
}: {
  notify: Notify
  drag: ReturnType<typeof useWorkerDrag>
  controls: ReactNode
  roster: Roster
  current: string
  apply: (batch: Roster, message: string) => boolean
  edit: (target: EditTarget) => void
}) {
  const names = roster.departments
  const registers = roster.workers.map((w) => w.register)
  const [tab, setTab] = useState('Departments & teams')
  const [problem, setError] = useState('')
  const [batch, preview] = useState<Roster | null>(null)
  const [loading, setLoading] = useState(false)
  const [lastDepartment, setLastDepartment] = useState(current)

  const directory = tab === 'Departments & teams'
  function check(data: SheetData) {
    try {
      const parsed = parseTeam(data, names, registers, roster.teams)
      if (tab === 'Import Excel') preview(parsed)
      else
        return apply(
          parsed,
          parsed.workers.length
            ? 'Worker added.'
            : parsed.departments.length
              ? 'Department created.'
              : 'Team created.',
        )
    } catch (e) {
      const message = (e as Error).message
      setError(
        tab === 'Import Excel' ? message : message.replace(/^Row 2 · /, ''),
      )
    }
  }
  return (
    <>
      <div className="line team-tools">
        <div className="tabs">
          {['Departments & teams', 'Worker', 'Import Excel'].map((t) => (
            <button
              key={t}
              disabled={loading}
              aria-pressed={t === tab}
              onClick={() => {
                setTab(t)
                setError('')
                preview(null)
              }}
            >
              {t}
            </button>
          ))}
        </div>
        {controls}
      </div>
      <div
        className={
          directory
            ? 'organization grid grid-cols-[minmax(210px,1fr)_minmax(0,1.7fr)] gap-[24px] max-[721px]:block'
            : ''
        }
      >
        <div>
          {tab === 'Import Excel' ? (
            <div className="import">
              <p>Use these headers on the first sheet of your .xlsx file.</p>
              <b>{headers.join(' · ')}</b>
              <p>
                Format register numbers and phones as text. Work phone is
                optional.
              </p>
              <p>
                Give each new department a team. If a worker’s team is blank,
                they’ll join General.
              </p>
              <label htmlFor="team-file" className="file-label mb-[8px] block">
                Excel file
              </label>
              <input
                id="team-file"
                required
                type="file"
                aria-label="Excel file"
                accept=".xlsx"
                disabled={loading}
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  preview(null)
                  setError('')
                  setLoading(true)
                  try {
                    const { readSheet } =
                      await import('read-excel-file/browser')
                    check(await readSheet(file, 1))
                  } catch {
                    notify(
                      'warning',
                      'We couldn’t open this file. Try another .xlsx file.',
                    )
                  } finally {
                    setLoading(false)
                  }
                }}
              />
              {loading && <p>Reading workbook…</p>}
              {batch && (
                <>
                  <p>
                    {[
                      [batch.departments.length, 'department'],
                      [batch.teams.length, 'team'],
                      [batch.workers.length, 'worker'],
                    ]
                      .filter(([n]) => n)
                      .map(
                        ([n, label]) =>
                          n + ' new ' + label + (n === 1 ? '' : 's'),
                      )
                      .join(' · ')}
                  </p>
                  <div className="mb-[16px] max-h-[190px] overflow-auto wrap-anywhere">
                    {batch.teams.map((t) => (
                      <div key={JSON.stringify(t)}>
                        {t.department} / {t.name}
                      </div>
                    ))}
                    {batch.workers.map((w) => (
                      <div key={w.register}>
                        {w.department} / {w.team} · {w.surname} {w.givenName} ·{' '}
                        {w.register} {w.phone}
                      </div>
                    ))}
                  </div>
                  <button
                    className="primary"
                    onClick={() => {
                      const count = batch.workers.length
                      const message = count
                        ? count +
                          (count === 1
                            ? ' employee imported.'
                            : ' employees imported.')
                        : 'Teams imported.'
                      if (apply(batch, message)) {
                        preview(null)
                        setTab('Departments & teams')
                      }
                    }}
                  >
                    Import
                  </button>
                </>
              )}
            </div>
          ) : (
            <form
              key={tab}
              className={directory ? 'create-team' : undefined}
              onSubmit={(e) => {
                e.preventDefault()
                const form = new FormData(e.currentTarget)
                const values = headers.map((h) =>
                  String(form.get(h) ?? '').trim(),
                )
                const [department, surname, givenName, id, , team] = values
                if (
                  form.has('newDepartment') &&
                  names.some(
                    (n) => n.toUpperCase() === department.toUpperCase(),
                  )
                )
                  return setError('This department already exists.')
                if (!team) return setError('Enter a team name.')
                if (
                  form.has('newTeam') &&
                  findTeam(roster.teams, department, team)
                )
                  return setError('This team already exists.')
                if (tab === 'Worker' && (!surname || !givenName || !id))
                  return setError(
                    'Enter a surname, given name and register number.',
                  )
                setError('')
                if (check([headers, values]) && directory) {
                  setLastDepartment(department)
                  requestAnimationFrame(() => {
                    const units = document.querySelectorAll<HTMLElement>(
                      '.directory [data-unit]',
                    )
                    Array.from(units)
                      .find(
                        (el) =>
                          el.dataset.unit ===
                          JSON.stringify([department, team]),
                      )
                      ?.scrollIntoView({ block: 'nearest' })
                  })
                  const input =
                    e.currentTarget.querySelector<HTMLInputElement>(
                      'input[name=Team]',
                    )
                  if (input) input.value = ''
                }
              }}
            >
              {directory && <strong>Add a team</strong>}
              <Placement
                key={directory ? JSON.stringify(names) : tab}
                roster={roster}
                current={
                  names.includes(lastDepartment) ? lastDepartment : current
                }
                mode={directory ? 'Team' : 'Worker'}
              />
              {tab === 'Worker' && <WorkerFields />}
              <button className="primary">
                {directory ? 'Add team' : 'Add worker'}
              </button>
            </form>
          )}
          {problem && <p role="alert">{problem}</p>}
          {directory && (
            <p className="mt-[14px] text-[12px] text-muted">
              Choose <strong>+ New department</strong> to add a department and
              its first team.
            </p>
          )}
        </div>
        {directory && (
          <div className="directory max-h-[62vh] overflow-auto border-0 border-l border-solid border-line pr-[10px] pl-[22px] max-[721px]:max-h-none max-[721px]:border-0 max-[721px]:p-0">
            <p>
              Open a team, then drag a worker to another team. Only empty teams
              and departments can be deleted.
            </p>
            {!names.length && <p>No departments yet.</p>}
            {names.map((name) => {
              const units = roster.teams.filter((t) => t.department === name)
              return (
                <div
                  className="border-0 border-t border-solid border-line py-[10px]"
                  key={name}
                >
                  <div className="directory-row">
                    <strong>{name}</strong>
                    <button
                      aria-label={'Rename department ' + name}
                      onClick={() => edit({ kind: 'department', name })}
                    >
                      <Pencil />
                    </button>
                    <button
                      disabled={units.length > 0}
                      title={
                        units.length
                          ? 'Remove teams first'
                          : 'Delete department'
                      }
                      aria-label={'Delete department ' + name}
                      onClick={() => edit({ kind: 'delete', name })}
                    >
                      <Trash2 />
                    </button>
                  </div>
                  {!units.length && <small>No teams</small>}
                  {units.map((unit) => {
                    const members = roster.workers.filter(
                      (w) => w.department === name && w.team === unit.name,
                    )
                    const count = members.length
                    return (
                      <details
                        key={unit.name}
                        className="unit-details"
                        data-unit={JSON.stringify([name, unit.name])}
                      >
                        <summary
                          className="directory-row unit"
                          {...drag.destination(unit)}
                        >
                          <span>{unit.name}</span>
                          <small>
                            {count} {count === 1 ? 'worker' : 'workers'}
                          </small>
                          <button
                            aria-label={
                              'Rename team ' + unit.name + ' in ' + name
                            }
                            onClick={() => edit({ kind: 'team', unit })}
                          >
                            <Pencil />
                          </button>
                          <button
                            disabled={!!count}
                            title={count ? 'Move workers first' : 'Delete team'}
                            aria-label={
                              'Delete team ' + unit.name + ' in ' + name
                            }
                            onClick={() =>
                              edit({ kind: 'delete', name, team: unit.name })
                            }
                          >
                            <Trash2 />
                          </button>
                        </summary>
                        {members.map((w) => (
                          <button
                            key={w.id}
                            className="w-full cursor-grab justify-start py-[8px] pr-[12px] pl-[26px] text-left wrap-anywhere hover:bg-[#eff8f5]"
                            {...drag.source(w)}
                            onClick={() => edit({ kind: 'worker', worker: w })}
                          >
                            <GripVertical className="w-[15px] text-muted" />
                            {displayName(w)}
                            <small className="ml-auto">{w.register}</small>
                          </button>
                        ))}
                        {!count && (
                          <small className="block px-[26px] py-[7px]">
                            Drop workers on the team name.
                          </small>
                        )}
                      </details>
                    )
                  })}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}
