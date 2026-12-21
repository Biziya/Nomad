import { useState } from 'react'
import { workerInput, newSeed } from '../shared/formFields'
import { headers, type Worker } from './team'

export function WorkerFields({ worker }: { worker?: Worker }) {
  const [seed] = useState(newSeed)
  const off = (header: string) =>
    workerInput(header, seed, headers.indexOf(header))
  const values = [worker?.surname, worker?.givenName, worker?.workerId]
  return (
    <>
      {[1, 2, 3].map((i) => (
        <div className="worker-field" key={headers[i]}>
          <span
            id={off(headers[i]).id + '-hint'}
            data-label={headers[i] + (i === 3 ? ' (optional)' : '')}
          />
          <input
            {...off(headers[i])}
            data-autofocus={(!worker && i === 1) || undefined}
            defaultValue={values[i - 1]}
            required={i === 2 || (i === 1 && worker?.surname !== '')}
            type="text"
          />
        </div>
      ))}
      <div className="worker-field">
        <span
          id={off(headers[7]).id + '-hint'}
          data-label={headers[7] + ' · 10 letters and digits'}
        />
        <input
          {...off(headers[7])}
          defaultValue={worker?.registerNo}
          type="text"
          maxLength={10}
          autoCapitalize="characters"
          title="10 letters and digits, like УБ90010112"
        />
      </div>
      <div className="worker-field">
        <span
          id={off(headers[4]).id + '-hint'}
          data-label={headers[4] + ' · 8 digits'}
        />
        <input
          {...off(headers[4])}
          defaultValue={worker?.phone}
          type="text"
          inputMode="numeric"
          maxLength={8}
          title="8 digits, like 99112233"
        />
      </div>
      <div className="worker-field">
        <span
          id={off(headers[6]).id + '-hint'}
          data-label={headers[6] + ' (optional)'}
        />
        <input
          {...off(headers[6])}
          defaultValue={worker?.jobTitle}
          type="text"
        />
      </div>
    </>
  )
}
