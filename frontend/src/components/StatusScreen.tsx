import { DatabaseZap, LoaderCircle, RotateCw } from 'lucide-react'

/** Full-page loading or "can't reach the database" state. */
export function StatusScreen({
  error,
  retry,
}: {
  error?: string
  retry?: () => void
}) {
  return (
    <main className="grid h-dvh place-items-center p-6">
      {error ? (
        <div
          role="alert"
          className="grid max-w-[420px] justify-items-center gap-3 text-center"
        >
          <DatabaseZap className="size-10 text-red-600" />
          <h1 className="text-[20px] font-[680]">Can’t reach the database</h1>
          <p className="text-[14px] text-muted">{error}</p>
          <p className="text-[13px] text-muted">
            Nothing was changed. Check that the backend and PostgreSQL are
            running, then try again.
          </p>
          <button className="primary mt-2" onClick={retry}>
            <RotateCw className="size-4" /> Retry
          </button>
        </div>
      ) : (
        <p
          role="status"
          className="flex items-center gap-2 text-[14px] text-muted"
        >
          <LoaderCircle className="size-5 motion-safe:animate-spin" />
          Loading schedule…
        </p>
      )}
    </main>
  )
}
