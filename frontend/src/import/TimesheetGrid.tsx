import { useEffect, useMemo } from 'react'
import {
  codeColor,
  type NameFixes,
  type PreviewPerson,
  type TimesheetPreview,
} from './timesheet'

const statusText: Record<PreviewPerson['status'], string> = {
  new: 'New',
  update: 'Update',
  same: '',
  skip: 'Not imported',
  error: 'Error',
}

/** The cell a picked problem points at; column null marks the whole row. */
export type Focus = { row: number; column: string | null } | null

/**
 * One row per person: code, name and job title stay put while the days
 * scroll sideways. Day cells are coloured by the kind of day, weekends are
 * shaded, and the app's allowance totals sit at the end with the file's own
 * value where they differ. "Check name" rows let you fix the split.
 */
export function TimesheetGrid({
  preview,
  fixes,
  onFix,
  focus,
}: {
  preview: TimesheetPreview
  fixes: NameFixes
  onFix: (code: string, givenName: string, surname: string) => void
  focus: Focus
}) {
  const codes = useMemo(
    () => new Map(preview.codes.map((c) => [c.code, c])),
    [preview.codes],
  )
  const marked = useMemo(() => {
    const rows = new Set<number>()
    for (const p of preview.problems)
      if (p.level === 'error') {
        if (p.row !== null) rows.add(p.row)
        if (p.otherRow !== null) rows.add(p.otherRow)
      }
    return rows
  }, [preview.problems])

  useEffect(() => {
    if (!focus) return
    // A day cell when the problem names one, else the row (a code or name column).
    const cell = focus.column
      ? document.getElementById('ts-' + focus.row + '-' + focus.column)
      : null
    ;(cell ?? document.getElementById('ts-' + focus.row))?.scrollIntoView({
      block: 'center',
      inline: cell ? 'center' : 'nearest',
    })
  }, [focus])

  return (
    <div className="timesheet-grid" role="region" aria-label="Timesheet preview" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th className="frozen code-col">Code</th>
            <th className="frozen name-col">Name</th>
            <th className="frozen title-col">Job title</th>
            {preview.days.map((d) => (
              <th
                key={d.column}
                className={(d.weekend ? 'weekend' : '') + (d.counted ? '' : ' later')}
                title={d.date + (d.counted ? '' : ' (not counted in allowances)')}
              >
                <small>{d.weekday}</small>
                {Number(d.date.slice(8))}
              </th>
            ))}
            {preview.allowances.map((a) => (
              <th key={a} className="total" title={a + ' allowance days: app (file)'}>
                {a}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {preview.people.map((p) => {
            const rowFocus = focus?.row === p.row
            const fix = fixes[p.employeeCode]
            return (
              <tr
                key={p.row}
                id={'ts-' + p.row}
                className={
                  p.status +
                  (marked.has(p.row) ? ' marked' : '') +
                  (rowFocus ? ' focused' : '')
                }
              >
                <th className="frozen code-col" scope="row">
                  {p.employeeCode || '—'}
                  <small>
                    Row {p.row}
                    {statusText[p.status] && ' · ' + statusText[p.status]}
                  </small>
                </th>
                <td className="frozen name-col" title={p.changes.join('\n') || undefined}>
                  {p.checkName && p.employeeCode ? (
                    <span className="check-name">
                      <b>Check name</b> {p.fullName}
                      <input
                        aria-label={'Given name for ' + p.fullName}
                        placeholder="Given name"
                        value={fix?.givenName ?? p.givenName}
                        onChange={(e) =>
                          onFix(p.employeeCode, e.target.value, fix?.surname ?? p.surname)
                        }
                      />
                      <input
                        aria-label={'Surname for ' + p.fullName}
                        placeholder="Surname"
                        value={fix?.surname ?? p.surname}
                        onChange={(e) =>
                          onFix(p.employeeCode, fix?.givenName ?? p.givenName, e.target.value)
                        }
                      />
                    </span>
                  ) : (
                    <>
                      {p.fullName}
                      {p.changes.length > 0 && <small>{p.changes.join(' ')}</small>}
                    </>
                  )}
                </td>
                <td className="frozen title-col">{p.jobTitle}</td>
                {p.codes.map((code, i) => {
                  const day = preview.days[i]
                  const here = rowFocus && focus?.column === day.column
                  return (
                    <td
                      key={day.column}
                      id={'ts-' + p.row + '-' + day.column}
                      className={
                        (day.weekend ? 'weekend' : '') +
                        (here ? ' focused' : '') +
                        (codes.get(code)?.status === 'unknown' ? ' unknown' : '')
                      }
                      style={{ background: codeColor(code, codes) }}
                      title={code ? code + ' · ' + (codes.get(code)?.nameEn ?? '') : undefined}
                    >
                      {code}
                    </td>
                  )
                })}
                {p.appTotals.map((n, i) => {
                  const file = p.fileTotals[i]
                  const differs = file !== null && file !== undefined && file !== n
                  return (
                    <td key={i} className={'total' + (differs ? ' differs' : '')}>
                      {n}
                      {differs && <small>file {file}</small>}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
