import { headers, type Worker } from './team'

/** A worker's name, register number and phone fields. */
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
