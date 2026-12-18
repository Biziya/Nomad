# Nomad frontend

The frontend is the Nomad app people use: the year's schedule as a grid, the team, imports and
the shift codes. It is React, Vite and TypeScript, and it gets all its data from the backend
API, never from the database or the browser's storage.

## Run the app

You need Node 24 and the backend running on port 5240 (see
[../backend/README.md](../backend/README.md#run-the-api)). From `frontend/`, the first time:

```powershell
npm ci
```

Then, each time:

```powershell
npm run dev
```

Open the address it prints (http://localhost:5173). The dev server passes every `/api/*` call to
the backend and signs you in with your Windows account.

To use another API, for example a test copy on a spare port, set `NOMAD_API` before
`npm run dev`:

```powershell
$env:NOMAD_API = "http://localhost:5299"
```

## Check your changes

```powershell
npm run check
```

It runs the tests, the linter (oxlint), TypeScript and a production build, and stops at the first
problem. Lint warnings count as failures, so they get fixed while they're small. Run it before
every pull request. Try your change against `nomad_test`, never the real database.

## How saving works

Your edits show at once with an amber mark, and the blue **Save to database** button in the
header counts them. Nothing reaches the database until you press it (or Ctrl+S); then everything
is saved in one go, or nothing is. Undo and redo (Ctrl+Z, Ctrl+Y) work until you save.

If someone else saved the same day first, nothing is saved. That day gets a red outline and shows
their value, and the rest of your edits stay for the next save. Closing the tab or switching year
with unsaved edits asks first, so you can't lose them by accident.

## Roles

Each person's role is stored in the database and checked by the API, so hiding a button is never
the only protection.

| Role      | Can                                                                             |
| --------- | ------------------------------------------------------------------------------- |
| Guest     | Look at the schedule. This is everyone's role until someone gives them another. |
| Developer | Edit the schedule and the shift codes, and save.                                |
| Manager   | Everything a Developer can, plus People & teams, Import and Restart cycle.      |

In `npm run dev`, a Developer can switch the view to any role from the user card, to see what
others see. That only changes the screen; the API still treats them as a Developer.

## Folders

- `src/pages/`: one component per page: Schedule, People & teams, Import, Settings.
- `src/app/`: state the pages share: loading, unsaved edits, saving, undo, roles and routes.
- `src/schedule/`: the grid, the month picker, selection and the schedule rules.
- `src/team/`: people and teams: dialogs, drag and drop, and the Excel imports.
- `src/settings/`: the shift code list and Add code.
- `src/components/`: shared pieces such as the header, sidebar, dialogs and toasts.
- `src/shared/`: API calls, the undo stack and notifications.
- `src/styles/`: CSS on top of Tailwind.
- `tests/`: Node tests for the logic that doesn't need a browser.

## More details

**Rosters.** A person can follow a roster, 14/14 (14 days on site, 14 off) or 5/4 (35 on, 28
off), from a cycle start. The backend works out every day from it, so a new year needs no set-up.
Days that differ from the roster are exceptions and get a small dark corner mark. A manager can
use **Restart cycle from this day** when someone goes to site early or late.

**Imports.** On the Import page, the backend reads an Excel staff list or one month of the
schedule. **Add to team** or **Add to schedule** turns the file into unsaved edits, which you
check and then save like any other.

**Colours.** Every colour comes from the named colours in `src/index.css`, so the app stays
consistent; don't add new hex values. Green is the main action and the selection, red removes
or clears, and amber only marks unsaved edits. Blue is kept for Save to database alone, so it
always stands out.

**Buttons.** There are four styles in `src/styles/buttons.css`: primary (solid green, the one
main action in a place), secondary (grey outline), danger (red) and icon-only. Bar buttons are
32px high, and form and dialog buttons 38px.

**House rules.** Keep every file under 350 lines; a test fails if one grows past that. Keep
surnames first and both code descriptions (Mongolian and English). Check your change as a Guest,
a Developer and a Manager. Never commit `.env` files or employee data.
