import { useState } from 'react'
import { autofillOff, newSeed } from '../shared/formFields'
import { headers, type Worker } from './team'

/**
 * A worker's fields: surname, given name and worker ID (required), then the
 * optional Register No (10 letters and digits), work phone (8 digits) and job
 * title. Each input gets a random name every time the form opens, so browser
 * autofill can't recognise it (see shared/formFields); readWorkerForm reads
 * them back by their header.
 */
export function WorkerFields({ worker }: { worker?: Worker }) {
  const [seed] = useState(newSeed)
  const off = (header: string) =>
    autofillOff(header, seed, headers.indexOf(header))
  const required = [worker?.surname, worker?.givenName, worker?.workerId]
  return (
    <>
      {[1, 2, 3].map((i) => (
        <label key={headers[i]}>
          <span>{headers[i]}</span>
          <input
            {...off(headers[i])}
            defaultValue={required[i - 1]}
            required
            type="text"
          />
        </label>
      ))}
      <label>
        <span>{headers[7]} (optional · 10 letters and digits)</span>
        <input
          {...off(headers[7])}
          defaultValue={worker?.registerNo}
          type="text"
          maxLength={10}
          autoCapitalize="characters"
          title="10 letters and digits, like УБ90010112"
        />
      </label>
      <label>
        <span>{headers[4]} (optional · 8 digits)</span>
        <input
          {...off(headers[4])}
          defaultValue={worker?.phone}
          type="text"
          inputMode="numeric"
          maxLength={8}
          title="8 digits, like 99112233"
        />
      </label>
      <label>
        <span>{headers[6]} (optional)</span>
        <input
          {...off(headers[6])}
          defaultValue={worker?.jobTitle}
          type="text"
        />
      </label>
    </>
  )
}
