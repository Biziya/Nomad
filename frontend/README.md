# Local frontend checks

Use Node 24 or newer with native TypeScript support. From `frontend/`, run
`npm ci` on a fresh checkout. Run `npm run check` before opening a PR.
It runs the Node tests, checks TypeScript, then builds the Vite app.
Use `npm test` to run the tests alone. To verify the backend
separately, run `dotnet build ../backend/Nomad.slnx` with the .NET 10 SDK.

Run `npm run preview` after a build. For a fresh browser profile, use a
separate test profile or a new local port. Never clear a manager's storage.
The optional local `src/shifts.json` is bundled when present. Use a clean
checkout for shared demos and keep private builds, environment files and
employee data out of Git. The Excel fixture in `tests/fixtures` is synthetic.

## Backend status

From the repository root, run `dotnet run --project backend/src/Nomad.Api --launch-profile http`.
Vite forwards `/api/*` (health check and the `/api/me` user card) to the local API on port 5240. For a deployed build,
route that path to the API on the same origin. The sidebar checks every 15
seconds and shows Online for HTTP 204. A failed check or four-second timeout
shows Offline. Schedule edits still use browser storage in either state.

## Review checklist

- Keep the storage keys and legacy shapes in [the review](../docs/frontend-review.md).
  Check reload, failed writes and stale tabs. A register edit or transfer must
  preserve the worker ID and shifts.
- Verify weekend UB, cross-month travel pairs, selection, overlapping moves,
  Ctrl-drag copies, undo and redo. Check sticky columns on wide and narrow screens.
- Preview all three roles. Guests see only Schedule. Check Manager confirmations,
  empty-only deletion and importing the fixture twice to test duplicate rejection.
- Keep surname first, both code descriptions and the current colors.
  For rendering changes, compare 67 and 500 synthetic workers under the same conditions.
- Keep changes focused. Use the local Prettier settings if your editor supports them.

## Frontend map

- `schedule/` owns calendar, selection, validation and table rendering.
- `team/` owns roster edits, worker transfers and workbook imports.
- `settings/` owns code management. Reusable UI lives in `components/`.
- `shared/` holds browser storage, history and notifications.
- Use Tailwind utilities for layout. Keep shared tokens, reusable control styles
  and sticky table rules in `src/index.css`. Native form defaults are intentional.

## Refresh and feedback checks

Open two tabs at the same disposable demo origin. Make an edit in tab A
and refresh using the arrows next to Help. Undo must remain available.
Load tab B, edit a different cell there, then try another edit in A.
The stale save must fail with a persistent message. Close the picker.
Cancel the refresh prompt and verify that the old values remain. Confirm
refresh and check that B’s value appears, history clears and scroll stays put.
Try the same flow with a search and department filter. Verify that a bad
weekend assignment shows a warning in the picker and a successful single
edit stays silent. Never run these checks against a manager’s saved schedule.
