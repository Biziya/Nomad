# Local frontend checks

Use Node 24 or newer with native TypeScript support. From `frontend/`, run
`npm ci` on a fresh checkout. Run `npm run check` before opening a PR.
It runs the Node tests, checks TypeScript, then builds the Vite app.
Use `npm test` to run the tests alone. To verify the unchanged backend
separately, run `dotnet build ../backend` with the .NET 10 SDK.

Run `npm run preview` after a build. For a fresh browser profile, use a
separate test profile or a new local port. Never clear a manager's storage.
The optional local `src/shifts.json` is bundled when present. Use a clean
checkout for shared demos and keep private builds, environment files and
employee data out of Git. The Excel fixture in `tests/fixtures` is synthetic.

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
