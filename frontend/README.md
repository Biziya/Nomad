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

`npm run build` makes the site for the server: it calls the API at `VITE_API_BASE_URL` from
`.env.production` (http://10.27.27.140:5275), through `src/shared/apiBase.ts`. `npm run dev`
ignores that and keeps using the proxy. See [Deploy to the server](../README.md#deploy-to-the-server).

## Check your changes

```powershell
npm run check
```

It runs the tests, the linter (oxlint), TypeScript and a production build, and stops at the first
problem. Lint warnings count as failures, so they get fixed while they're small. Run it before
every pull request. Try your change against `nomad_test`, never the real database.

## How saving works

Your edits show at once with an amber mark, and the green **Save to database** button in the
header counts them (it is faded while there is nothing to save). Nothing reaches the database until you press it (or Ctrl+S); then everything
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

**Temporary on the server:** `.env.production` sets `VITE_ROLE_PREVIEW=true`, so the built site
shows the switch too, while everyone signs in as Manager (backend/Auth/README.md, "Temporary:
open to everyone"). The server sees everyone as Manager, so saves work whichever view you pick,
including the schedule order. Once the AD groups exist, remove that line and run `.\publish.ps1`.

## Folders

- `src/pages/`: one component per page: Schedule, People & teams, Import, Settings.
- `src/app/`: state the pages share: loading, unsaved edits, saving, undo, roles and routes.
- `src/schedule/`: the grid, the month picker, selection and the schedule rules.
- `src/team/`: people and teams: dialogs and drag and drop.
- `src/import/`: the Import page: drop box, problems list, the editable timesheet grid, and the
  import draft (`importDraft.ts`) that keeps an upload while you visit other pages.
- `src/settings/`: the shift code table, Add / Edit code (one form), Delete and the edit rules (`codeEdits.ts`).
- `src/components/`: shared pieces such as the header, sidebar, dialogs and toasts.
- `src/shared/`: API calls, the undo stack and notifications.
- `src/styles/`: CSS on top of Tailwind.
- `tests/`: Node tests for the logic that doesn't need a browser.

## More details

**Rosters.** A person can follow a roster, 14/14 (14 days on site, 14 off) or 5/4 (35 on, 28
off), from a cycle start. The backend works out every day from it, so a new year needs no set-up.
Days that differ from the roster are exceptions and get a small dark corner mark. A manager can
use **Restart cycle from this day** when someone goes to site early or late.

**Imports.** On the Import page you upload one department timesheet (.xlsx). The backend reads
the staff, every day's code and the code legend from it and answers with a preview: a summary,
the problems (click one to jump to its cell) and a grid coloured by kind of day. Click a code,
name, job title or day to correct it there (edited cells get a blue corner and "Reset to file
value"); every change is checked again at once. The upload, edits and department stay while you
visit other pages or reload the tab, until you save, remove it or upload another file. The one **Save to
database** button (top right, on every page) saves your unsaved edits first; once there are none
and the file has no errors, it saves the timesheet, all at once, straight to the database. The latest import can be undone until someone edits
its days. Details: [backend/Timesheet/README.md](../backend/Timesheet/README.md).

**Schedule columns.** Department, Team, Job title, Employee name, Worker ID and Phone number
stay fixed on the left while the days scroll. Names are short: the surname's initial, then the
given name in full (`B.Munkh-Erdene`, `shortName` in `src/team/team.ts`); the full name is in
the tooltip. The job title comes from the timesheet import or the Edit worker dialog. A phone,
when given, is exactly 8 digits; older numbers stay as they are until someone edits them.
Weekend columns use `--color-weekend-fill`, darker than the grid lines.

**Worker ID and Register No.** The Worker ID is the company code (AMNS062, INTERN-0001), required
and unique. Register No is optional: 10 capitals and digits (like УБ90010112), unique when given.

**People & teams.** Departments & teams has a checkbox per worker and per team; the bar above the
list moves the ticked people to another department / team or removes them, each with one review.
All workers lists everyone in one table with the same bar, and **+ Add new worker** (blue) opens
the worker form in a pop-up (the same form as Edit worker). On All workers and Removed people
every column sorts (click its name) and filters (its ▾ arrow): an Excel-style menu of the
column's values that follows the other filters. The header checkbox ticks every row shown.
The Schedule has the same filter on its Department, Team, Job title, Employee name and Worker ID
columns; they hide people and stay until you clear them (sessionStorage). Worker form fields
get new random names each time the form opens and stay read-only until clicked, so browsers
don't offer saved personal info (shared/formFields.ts; forms read them back by data-field).
Removed people (red) restores ticked
people to their old team or a team you pick, or deletes them for good: that deletes them and
their past schedule straight away and can't be undone. Back up the database before using it.

**Settings.** The code table has a tick, No. (row number, not saved), Code, Утга and Description.
Click a row to edit it; tick rows and press **Delete (n)** to delete them after a confirmation.
A code in use (saved days in any year, days on screen, or S and R from rosters) can be
neither deleted nor renamed. Undo and Redo, top left, cover add, edit and delete.

**Colours.** Every colour comes from the named colours in `src/index.css`, so the app stays
consistent; don't add new hex values. Green is the main action and the selection, red removes
or clears, and amber only marks unsaved edits. Save to database is always solid green (faded
when there is nothing to save); blue is kept for + Add new worker.

**Buttons.** There are four styles in `src/styles/buttons.css`: primary (solid green, the one
main action in a place), secondary (grey outline), danger (red) and icon-only. Bar buttons are
32px high, and form and dialog buttons 38px.

**House rules.** Keep every file under 350 lines; a test fails if one grows past that. Keep
surnames first and both code descriptions (Mongolian and English). Check your change as a Guest,
a Developer and a Manager. Never commit `.env`, `.env.local` or employee data;
`.env.production` holds only the server's API address and is committed.
