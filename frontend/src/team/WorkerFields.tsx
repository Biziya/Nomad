import { headers, type Worker } from './team'

/** A worker's name, register number, phone (8 digits) and job title fields. */
export function WorkerFields({ worker }: { worker?: Worker }) {
  const values = [
    worker?.surname,
    worker?.givenName,
    worker?.register,
    worker?.phone,
  ]
  return (
    <>
      {headers.slice(1, 5).map((h, i) =>
        i === 3 ? (
          <label key={h}>
            <span>{h} (optional)</span>
            <input
              name={h}
              defaultValue={values[i]}
              type="tel"
              inputMode="numeric"
              maxLength={8}
              title="8 digits, like 99112233"
              placeholder="8 digits"
            />
          </label>
        ) : (
          <label key={h}>
            <span>{h}</span>
            <input name={h} defaultValue={values[i]} required type="text" />
          </label>
        ),
      )}
      <label>
        <span>{headers[6]} (optional)</span>
        <input name={headers[6]} defaultValue={worker?.jobTitle} type="text" />
      </label>
    </>
  )
}
