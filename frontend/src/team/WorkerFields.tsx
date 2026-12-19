import { headers, type Worker } from './team'

/**
 * A worker's fields: surname, given name and worker ID (required), then the
 * optional Register No (10 letters and digits), work phone (8 digits) and job
 * title. Field names are the team headers, so updateWorker/parseTeam read them.
 */
export function WorkerFields({ worker }: { worker?: Worker }) {
  const required = [worker?.surname, worker?.givenName, worker?.workerId]
  return (
    <>
      {[1, 2, 3].map((i) => (
        <label key={headers[i]}>
          <span>{headers[i]}</span>
          <input
            name={headers[i]}
            defaultValue={required[i - 1]}
            required
            type="text"
          />
        </label>
      ))}
      <label>
        <span>{headers[7]} (optional)</span>
        <input
          name={headers[7]}
          defaultValue={worker?.registerNo}
          type="text"
          maxLength={10}
          autoCapitalize="characters"
          title="10 letters and digits, like УБ90010112"
          placeholder="10 letters and digits"
        />
      </label>
      <label>
        <span>{headers[4]} (optional)</span>
        <input
          name={headers[4]}
          defaultValue={worker?.phone}
          type="tel"
          inputMode="numeric"
          maxLength={8}
          title="8 digits, like 99112233"
          placeholder="8 digits"
        />
      </label>
      <label>
        <span>{headers[6]} (optional)</span>
        <input name={headers[6]} defaultValue={worker?.jobTitle} type="text" />
      </label>
    </>
  )
}
