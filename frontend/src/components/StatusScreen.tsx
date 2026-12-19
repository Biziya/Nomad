import { DatabaseZap, LoaderCircle, RotateCw } from 'lucide-react'

/**
 * Full-page loading or problem state: by default "can't reach the
 * database"; the access check passes its own words.
 */
export function StatusScreen({
  error,
  retry,
  title = 'Can’t reach the database',
  hint = 'Nothing was changed. Check that the backend and PostgreSQL are running, then try again.',
  retryLabel = 'Retry',
  loading = 'Loading schedule…',
}: {
  error?: string
  retry?: () => void
  title?: string
  hint?: string
  retryLabel?: string
  loading?: string
}) {
  return (
    <main className="grid h-full place-items-center p-6">
      {error ? (
        <div
          role="alert"
          className="grid max-w-[420px] justify-items-center gap-3 text-center"
        >
          <DatabaseZap className="size-10 text-red-600" />
          <h1 className="text-[20px] font-[680]">{title}</h1>
          <p className="text-[14px] text-muted">{error}</p>
          <p className="text-[13px] text-muted">{hint}</p>
          <button className="primary mt-2" onClick={retry}>
            <RotateCw className="size-4" /> {retryLabel}
          </button>
        </div>
      ) : (
        <p
          role="status"
          className="flex items-center gap-2 text-[14px] text-muted"
        >
          <LoaderCircle className="size-5 motion-safe:animate-spin" />
          {loading}
        </p>
      )}
    </main>
  )
}
