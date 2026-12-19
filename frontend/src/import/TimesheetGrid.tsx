import { useEffect, useMemo } from 'react'
import { GridCell } from './GridCell'
import {
  editedValue,
  resetEdit,
  setEdit,
  type EditField,
  type Edits,
} from './edits'
import { codeColor, type PreviewPerson, type TimesheetPreview } from './timesheet'

const statusText: Record<PreviewPerson['status'], string> = {
  new: 'New',
  update: 'Update',
  same: '',
  error: 'Error',
}

/** The cell a picked problem points at; column null marks the whole row. */
export type Focus = { row: number; column: string | null } | null

/**
 * One row per person: No., code, name and job title stay put while the
 * days scroll sideways. Click a code, name, title or day to change it; the
 * change is checked again at once and saved instead of the file's value.
 * Day cells are coloured by the kind of day, weekends are shaded, and the
 * app's allowance totals sit at the end with the file's own value where
 * they differ.
 */
export function TimesheetGrid({
  preview,
  edits,
  onEdit,
  focus,
}: {
  preview: TimesheetPreview
  edits: Edits
  onEdit: (next: Edits) => void
  focus: Focus
}) {
  const codes = useMemo(
    () => new Map(preview.codes.map((c) => [c.code, c])),
    [preview.codes],
  )
  // Codes a day can be set to: every code the app or the file's legend knows.
  const choices = useMemo(
    () => preview.codes.filter((c) => c.status !== 'unknown').map((c) => c.code),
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

  // What a cell shows and starts editing from: the edit, else the file's value.
  const cell = (p: PreviewPerson, field: EditField, fileValue: string) => {
    const edit = editedValue(edits, p.row, field)
    return {
      value: edit ?? fileValue,
      edited: edit !== undefined,
      onCommit: (v: string) => onEdit(setEdit(edits, p.row, field, v)),
      onReset: () => onEdit(resetEdit(edits, p.row, field)),
    }
  }

  return (
    <div className="timesheet-grid" role="region" aria-label="Timesheet preview" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th className="frozen no-col">No.</th>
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
            const code = cell(p, 'employeeCode', p.intern ? '' : p.employeeCode)
            const name = cell(p, 'name', p.fullName)
            const title = cell(p, 'jobTitle', p.jobTitle)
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
                <td className="frozen no-col">{p.number}</td>
                <GridCell
                  as="th"
                  className="frozen code-col"
                  label={'Employee code, row ' + p.row}
                  title={
                    p.intern && !code.value
                      ? 'No employee code in the file. Saved as ' +
                        p.employeeCode +
                        ' until a real code is added.'
                      : undefined
                  }
                  {...code}
                >
                  {code.value || <span className="no-code">No code</span>}
                  <small>
                    Row {p.row}
                    {statusText[p.status] && ' · ' + statusText[p.status]}
                  </small>
                </GridCell>
                <GridCell
                  className="frozen name-col"
                  label={'Name, row ' + p.row}
                  title={p.changes.join('\n') || undefined}
                  {...name}
                >
                  {name.value}
                  {p.changes.length > 0 && <small>{p.changes.join(' ')}</small>}
                </GridCell>
                <GridCell className="frozen title-col" label={'Job title, row ' + p.row} {...title}>
                  {title.value}
                </GridCell>
                {p.codes.map((fileCode, i) => {
                  const day = preview.days[i]
                  const here = rowFocus && focus?.column === day.column
                  const d = cell(p, { day: day.column }, fileCode)
                  return (
                    <GridCell
                      key={day.column}
                      id={'ts-' + p.row + '-' + day.column}
                      className={
                        (day.weekend ? 'weekend' : '') +
                        (here ? ' focused' : '') +
                        (codes.get(d.value)?.status === 'unknown' ? ' unknown' : '')
                      }
                      style={{ backgroundColor: codeColor(d.value, codes) }}
                      title={d.value ? d.value + ' · ' + (codes.get(d.value)?.nameEn ?? '') : undefined}
                      label={p.fullName + ', ' + day.date}
                      options={choices}
                      {...d}
                    >
                      {d.value}
                    </GridCell>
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
