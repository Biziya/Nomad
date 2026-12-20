import { headers, type Worker } from './team'

/**
 * Field names the browser can't guess. Names like "phone", "name" or "job
 * title" (and type="tel") make Chrome and Edge offer their own saved personal
 * info; these don't, and each input's autocomplete is a token they don't know.
 */
export const fieldName: Record<string, string> = {
  Surname: 'nmd-f1',
  'Given name': 'nmd-f2',
  'Worker ID': 'nmd-f3',
  'Work phone': 'nmd-f4',
  'Job title': 'nmd-f6',
  'Register No': 'nmd-f7',
}

/** Props that keep browser autofill off one input. */
const noAutofill = (header: string) => ({
  name: fieldName[header],
  id: fieldName[header],
  autoComplete: fieldName[header],
  'data-lpignore': 'true',
  'data-1p-ignore': 'true',
  'data-form-type': 'other',
})

/**
 * A worker's fields: surname, given name and worker ID (required), then the
 * optional Register No (10 letters and digits), work phone (8 digits) and job
 * title. readWorkerForm reads them back in the team headers' order.
 */
export function WorkerFields({ worker }: { worker?: Worker }) {
  const required = [worker?.surname, worker?.givenName, worker?.workerId]
  return (
    <>
      {[1, 2, 3].map((i) => (
        <label key={headers[i]} htmlFor={fieldName[headers[i]]}>
          <span>{headers[i]}</span>
          <input
            {...noAutofill(headers[i])}
            defaultValue={required[i - 1]}
            required
            type="text"
          />
        </label>
      ))}
      <label htmlFor={fieldName[headers[7]]}>
        <span>{headers[7]} (optional)</span>
        <input
          {...noAutofill(headers[7])}
          defaultValue={worker?.registerNo}
          type="text"
          maxLength={10}
          autoCapitalize="characters"
          title="10 letters and digits, like УБ90010112"
          placeholder="10 letters and digits"
        />
      </label>
      <label htmlFor={fieldName[headers[4]]}>
        <span>{headers[4]} (optional)</span>
        <input
          {...noAutofill(headers[4])}
          defaultValue={worker?.phone}
          type="text"
          inputMode="numeric"
          maxLength={8}
          title="8 digits, like 99112233"
          placeholder="8 digits"
        />
      </label>
      <label htmlFor={fieldName[headers[6]]}>
        <span>{headers[6]} (optional)</span>
        <input
          {...noAutofill(headers[6])}
          defaultValue={worker?.jobTitle}
          type="text"
        />
      </label>
    </>
  )
}
