/** A short random seed, new for every form that opens. */
export const newSeed = () => Math.random().toString(36).slice(2, 8)

/** Props that keep autofill off one text input. Starts read-only: see unlock. */
export function autofillOff(field: string, seed: string, n: number) {
  const name = `nmd-${seed}-${n}`
  return {
    name,
    id: name,
    autoComplete: 'off',
    'data-field': field,
    'data-lpignore': 'true',
    'data-1p-ignore': 'true',
    'data-form-type': 'other',
    readOnly: true,
    onFocus: unlock,
  }
}

// Keep the visible label as an accessible description without exposing
// personal field names in the identifiers or autocomplete hints.
export function workerInput(field: string, seed: string, n: number) {
  const props = autofillOff(field, seed, n)
  return {
    ...props,
    'aria-label': 'Worker field ' + n,
    'aria-describedby': props.id + '-hint',
  }
}

/**
 * Browsers don't offer saved info for a read-only field, so inputs start
 * read-only and become editable the moment they get focus.
 */
function unlock(e: { currentTarget: { readOnly: boolean } }) {
  e.currentTarget.readOnly = false
}

/**
 * Reads a form's values by meaning: a key is a data-field (whatever random
 * name its input has) or else a plain input name. Values are trimmed.
 */
export function pickFields(
  data: { get(name: string): unknown },
  named: Record<string, string>,
) {
  return (key: string) => String(data.get(named[key] ?? key) ?? '').trim()
}

/** pickFields for a live form. */
export function readFields(form: HTMLFormElement) {
  const named: Record<string, string> = {}
  for (const el of form.querySelectorAll<HTMLInputElement>('[data-field]'))
    if (!el.disabled && el.dataset.field) named[el.dataset.field] = el.name
  return pickFields(new FormData(form), named)
}
