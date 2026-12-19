import { Info } from 'lucide-react'
import type { Entry } from '../data'

/**
 * "What file can I upload?": the timesheet the departments fill in, what
 * it needs, and the codes with their meanings (from Тайлбар once a file is
 * read, else the app's own list).
 */
export function ImportInfo({
  codes,
}: {
  codes: { code: string; mn: string; en: string }[]
}) {
  return (
    <aside className="import-info" aria-labelledby="import-info-title">
      <h3 id="import-info-title">
        <Info /> What file can I upload?
      </h3>
      <ul>
        <li>One Excel timesheet (.xlsx), as filled in by the department.</li>
        <li>
          It needs a <b>Name/Нэр</b> and an <b>Employee Code/Ажилтны код</b>{' '}
          column, a row of dates and day numbers, and one row per person with
          a code for each day.
        </li>
        <li>
          The period (for example 21 Nov – 31 Dec 2026) and the department are
          read from the file; you don’t pick a month.
        </li>
        <li>
          The file wins inside its own dates, for the people in it: an empty
          day clears that day. Other dates and other people are not touched.
        </li>
      </ul>
      <details>
        <summary>Codes ({codes.length}), as listed in the Тайлбар sheet</summary>
        <dl className="import-codes">
          {codes.map((c) => (
            <div key={c.code}>
              <dt>{c.code}</dt>
              <dd>
                {c.en}
                {c.mn && <small>{c.mn}</small>}
              </dd>
            </div>
          ))}
        </dl>
      </details>
    </aside>
  )
}

/** The app's codes in the shape the info box lists. */
export const listCodes = (entries: Entry[]) =>
  entries.map((e) => ({ code: e.code, mn: e.mn, en: e.en }))
