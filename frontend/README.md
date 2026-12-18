# Nomad frontend

React 19 + Vite + TypeScript + Tailwind app for the Nomad shift scheduler. It shows the
year's schedule as a grid, lets managers edit shifts and the team, and talks only to the
backend API (`/api/*`), never to the database.

## How data flows

```
start ─► useDatabase ─► api.ts ─► GET /api/roster, /api/codes, /api/schedule?year=
              │
              ▼
        fromDatabase.toView ─► App ─► ScheduleTable (grid), TeamDirectory, SettingsPage
              │
   API down?  └─► StatusScreen: "Can't reach the database" + Retry

edit cells / add code / team edit ─► usePending (shown at once, one undo step)
   Save to database (or Ctrl+S) ─► useSave ─► POST /api/changes ─► saved: reload, undo list cleared
      │ conflict: nothing written, clashing cells outlined in red and dropped, other edits stay
```

Schedule cells, codes (added or deleted) and team edits (add, edit, move, remove or
restore people; add, rename or delete departments and teams) wait on screen, with an amber
mark, until you press the blue **Save to database** button in the header (or Ctrl+S). The
button counts them and sends them all in one request; the database saves all or nothing.
Undo and redo (Ctrl+Z, Ctrl+Y) work on unsaved edits only; saving clears them. Closing the
tab with unsaved edits makes the browser ask first. If someone else changed the same cells
first, nothing is written: those cells get a red outline and show their value, the message
says who changed them, and your other edits stay for the next save.

Excel files (the staff list, or one month of the schedule) are read by the backend on the
**Import** page; **Add to team** or **Add to schedule** there adds them as one undo step,
and **Save to database** saves them. For a schedule you
choose the month first, then the file; the sheet named like that month is picked for you (you
can pick another), and a month preview shows each changed day first.

**Years.** The app opens on today's year. Clicking the month (e.g. **December 2026**) opens a
panel with the year (‹ 2026 ›) and its 12 months; it and the month arrows
(past December or before January) open another year; a year with nothing saved opens empty,
with the whole team listed. Leaving a year with unsaved edits asks first:
**Save**, **Discard** or **Stay**. Undo steps are dropped on leaving a year.

**Rosters make the schedule.** Each person can follow a roster: **14/14** (14 days S, 14 R)
or **5/4** (35 S, 28 R), counted from a **cycle start** (the first site day). Set it in Edit
worker or with the Roster and Cycle start columns of a staff list file; a tag after the name
shows it. The backend works out every day from the roster, for any year, so a new year needs
no set-up. Only days that differ from the roster are stored: these **exceptions** get a small
dark corner mark. Setting a day back to its roster code removes the exception; clearing a
roster day keeps it empty on purpose.

**Restart cycle from this day** (managers; in the code picker for one day of a person with a
roster) is for someone who goes to site early or late: their roster starts again from that day.
Earlier days keep their codes. It is an undoable edit like any other.

## Colours and buttons

Every colour comes from the named colours in `src/index.css`; don't add a new hex value.

| Colour | Name                                                                        | Means                                                              |
| ------ | --------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Green  | `primary` (`-hover`, `-tint`, `-soft`, `-line`)                             | The main action, the selection, today                              |
| Red    | `danger` (`-hover`, `-soft`, `-line`)                                       | Removes or clears something                                        |
| Amber  | `unsaved` (`-ink`)                                                          | Only to flag unsaved changes: marks in the grid and the Save count |
| Greys  | `ink`, `muted`, `subtle`, `line`, `line-strong`, `hover`, `panel`, `canvas` | Text, borders and surfaces                                         |

Notices keep their own colours: toasts and the Online / Offline dot use `success`, `warning`,
`error` and `info`. Department tints, shift-code colours, the logo and the avatar are data or
decoration, not rules.

Buttons have four styles (`src/styles/buttons.css`):

| Style                   | Classes                                               | Use for                                                |
| ----------------------- | ----------------------------------------------------- | ------------------------------------------------------ |
| Primary, solid green    | `.primary`, `.primary-action`                         | The one main action in a place: Apply, Add             |
| Secondary, grey outline | `.action-button`, `.team-button`, `button.control`    | Everything else: Cancel, Back                          |
| Danger, red             | `.danger-action` (outline), `.primary.danger` (solid) | Remove person, Clear, Discard, confirming a delete     |
| Icon                    | `.icon-button`                                        | Small icon-only buttons; a bin icon turns red on hover |

Bar buttons are 32px high, form and dialog buttons 38px. All share one green focus ring.

## Folder tree

```
frontend/
├── README.md
├── index.html                 the page Vite serves; mounts src/main.tsx
├── package.json               scripts and packages (npm run dev / check / test / build)
├── package-lock.json          exact package versions
├── vite.config.ts             Vite + React + Tailwind; sends /api/* to http://localhost:5240
├── tsconfig.json              TypeScript settings
├── .prettierrc.json           code formatting
├── .env.example               optional environment values
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── data.ts
│   ├── index.css
│   ├── app/          start-up, database loading, shared state, page routes
│   ├── pages/        one component per page: Schedule, People, Import, Settings
│   ├── components/   reusable pieces: layout, dialogs, toasts, user card
│   ├── schedule/     the grid: calendar, selection, rules, rendering
│   ├── settings/     shift code management
│   ├── shared/       API calls, undo history, notifications
│   ├── styles/       CSS split by area
│   └── team/         roster, transfers, removed people, Excel upload
└── tests/            Node test runner (*.test.mjs)
```

## What each file does

### src/pages/

| File               | What it does                                                              |
| ------------------ | ------------------------------------------------------------------------- |
| `SchedulePage.tsx` | The month grid: toolbar, selection bar, table and code picker.            |
| `PeoplePage.tsx`   | People & teams (managers): departments, teams, workers, removed people.   |
| `ImportPage.tsx`   | Import (managers): **Schedule** (one month) or **Staff list** from Excel. |
| `SettingsPage.tsx` | The shift codes, with Add code and delete.                                |

### src/

| File        | What it does                                                                                                                      |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `main.tsx`  | Starts React and renders `App`.                                                                                                   |
| `App.tsx`   | Waits for the database, then lays out the sidebar, header and the page the address asks for, inside the shared workspace context. |
| `data.ts`   | The `Entry` type: a shift code with its Mongolian and English names and its colour. Codes come from the database.                 |
| `index.css` | Tailwind setup, the named colours (the colour rules) and shared control styles; imports `styles/*.css`.                           |

### src/app/

| File                   | What it does                                                                                                                                                    |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useDatabase.ts`       | Loads roster, codes and one year's schedule. Switching years loads quietly (late answers dropped). `reload()` fetches again.                                    |
| `fromDatabase.ts`      | Turns API answers into what the screen uses (`toView`).                                                                                                         |
| `pending.ts`           | Pure logic for edits on their way: which cells really changed, the request body, date labels and the conflict message.                                          |
| `usePending.ts`        | Unsaved edits: shown at once, each one an undo step (a snapshot), cleared by a save; a refused save drops only the clashing cells.                              |
| `useSave.ts`           | Save to database: one request for every unsaved edit; on a conflict marks the cells and names who changed them; warns before closing the tab with edits.        |
| `useYearSwitch.ts`     | Opens a month in any year; with unsaved edits it asks Save, Discard or Stay first, and drops undo steps on leaving a year.                                      |
| `rosterChanges.ts`     | Pure team-diff logic: compares the team on screen with the database's and finds new departments, teams and people, edits, moves and renames.                    |
| `importExcel.ts`       | Pure logic that turns the backend's rows into team changes (known register = update, new = add) and its cells into unsaved cells (the file wins, empty clears). |
| `useCodeEdits.ts`      | Adding and deleting codes, with undo until saved; a code in use on screen can't be deleted.                                                                     |
| `useTeamEdits.tsx`     | Manager team edits and imports, each one undo step until saved; also the drag, move and edit dialogs.                                                           |
| `useWorkspaceState.ts` | Everything the pages share: data, role, page, edits and undo, month, filters, cell selection, Save to database, year switch.                                    |
| `workspace.tsx`        | The React context that hands that shared state to the pages (`useWorkspace()`).                                                                                 |
| `route.ts`             | The pages (`#schedule`, `#people`, `#import`, `#settings`) and who may open each.                                                                               |
| `useRoute.ts`          | Follows the address; a page the role may not open shows the schedule.                                                                                           |
| `useEditControls.tsx`  | Undo/redo buttons and their shortcuts (Ctrl+Z, Ctrl+Y); paused while a dialog is open or a save runs.                                                           |
| `account.ts`           | Loads `GET /api/me` once and shares the signed-in account with every caller.                                                                                    |
| `roles.ts`             | Role order (Guest, Developer, Manager) and which preview a role may use; Guest while unknown.                                                                   |
| `usePreviewRole.ts`    | The role from `/api/me`. Development builds can preview a lower role for this tab; the server still checks the real one.                                        |
| `shortcuts.ts`         | Keyboard shortcuts (Ctrl+Z undo, Ctrl+Y redo, Ctrl+S save) and small input helpers.                                                                             |

### src/components/

| File                  | What it does                                                                                                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Sidebar.tsx`         | The sidebar: the pages this role may open, Online/Offline and the version.                                                                                                      |
| `Header.tsx`          | The page header: title, Save to database, Refresh, Help and the user card.                                                                                                      |
| `UserCard.tsx`        | The account card: name, account, domain, access level, last verified (from `/api/me`), and the role preview in development builds; the signed-in name also shows in the header. |
| `StatusScreen.tsx`    | Full-page "Loading" or "Can't reach the database" with a Retry button.                                                                                                          |
| `Modal.tsx`           | The dialog frame every dialog uses: focus, Escape to close.                                                                                                                     |
| `Review.tsx`          | Lists changes for the user to check before confirming them.                                                                                                                     |
| `Dropdown.tsx`        | The one dropdown used instead of the browser's select: chosen value with an arrow, a list with a check on the chosen item, keyboard like a select, a hidden input for forms.    |
| `dropdownKeys.ts`     | Pure keyboard rules for the dropdown: arrows, Home/End, Enter/Space, Esc/Tab, a letter jumps to the next match.                                                                 |
| `MonthPreview.tsx`    | Read-only month grid of what a fill or import would change: changed days outlined, old → new on hover.                                                                          |
| `Toast.tsx`           | Notifications: green done, yellow check this, red failed (stays until closed).                                                                                                  |
| `HelpDialog.tsx`      | The Help & shortcuts window: how to find or change a shift, keyboard and mouse shortcuts.                                                                                       |
| `SaveButton.tsx`      | The blue **Save to database (3)** button in the header; greyed out with nothing to save.                                                                                        |
| `LeaveYearDialog.tsx` | Save, Discard or Stay when switching year with unsaved edits.                                                                                                                   |
| `UndoRedoButtons.tsx` | Undo and redo buttons.                                                                                                                                                          |
| `Badge.tsx`           | A coloured shift code chip.                                                                                                                                                     |

### src/schedule/

| File                   | What it does                                                                                                                                                      |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ScheduleTable.tsx`    | The year grid: sticky name columns, month headers, one cell per day; marks cells still saving, conflicts in red, and exceptions to the roster with a corner mark. |
| `ScheduleToolbar.tsx`  | Search, department filter, month picker and arrows (crossing year ends) and Today above the grid.                                                                 |
| `MonthPicker.tsx`      | The month on screen; opens a panel with the year (‹ 2026 ›) and its 12 months, today's month dotted; arrow keys, Esc and click-outside.                           |
| `SelectionBar.tsx`     | The action bar: undo/redo, employee count and selected-cell actions (Assign code, Clear).                                                                         |
| `CodePicker.tsx`       | Pick a code for the selected cells, clear them, or (one day of a person with a roster) restart their cycle from that day.                                         |
| `DepartmentFilter.tsx` | The department filter dropdown.                                                                                                                                   |
| `calendar.ts`          | Months, today, the year range, days per year (leap years) and month, stepping across year ends, date-input values and the picker's month grid.                    |
| `groups.ts`            | Groups workers by department and team for the grid.                                                                                                               |
| `range.ts`             | Selection maths: which cells a range covers, moving and copying ranges.                                                                                           |
| `useRange.ts`          | Mouse and keyboard selection, drag to move, Ctrl-drag to copy.                                                                                                    |
| `rules.ts`             | Schedule rules, e.g. no UB on a weekend, travel days must pair up.                                                                                                |
| `window.ts`            | Which rows and days are on screen, so only those are drawn.                                                                                                       |
| `useRowWindow.ts`      | Keeps that visible window up to date while scrolling.                                                                                                             |

### src/settings/

| File                | What it does                                                                         |
| ------------------- | ------------------------------------------------------------------------------------ |
| `CodeList.tsx`      | Shift code table with colours and both descriptions, and delete (hidden for guests). |
| `AddCodeDialog.tsx` | Add code: code, colour and both descriptions.                                        |

### src/shared/

| File           | What it does                                                                                                                                       |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api.ts`       | Every call to the backend, each with a time limit; a failed call becomes `ApiError` with the API's message (and the conflicts for a refused Save). |
| `undoStack.ts` | The undo/redo stacks (last 100 steps).                                                                                                             |
| `useUndo.ts`   | Undo/redo as a React hook.                                                                                                                         |
| `toasts.ts`    | The notification queue rules (no duplicates, errors stay).                                                                                         |
| `useToast.ts`  | Shows a notification from any component.                                                                                                           |

### src/team/

| File                 | What it does                                                                                                                                                                                                               |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `team.ts`            | Team logic: workers, departments, teams, renames, moves, form parsing, duplicate checks, roster kinds and `withRoster`.                                                                                                    |
| `TeamDirectory.tsx`  | Departments, teams and workers with rename, delete (empty ones only) and drag targets.                                                                                                                                     |
| `ManageTeam.tsx`     | The People & teams page body: add departments, teams and people, and the Removed people tab.                                                                                                                               |
| `StaffImport.tsx`    | Staff list import: template, upload, problem list or summary, Add to team.                                                                                                                                                 |
| `ScheduleImport.tsx` | Schedule import, one month at a time (starting on the month on screen): month → file → sheet (the one named like the month is picked; a sheet named like another month gets a warning) → month preview → Save to database. |
| `RemovedPeople.tsx`  | People removed in earlier saves, with a team picker and Restore.                                                                                                                                                           |
| `RosterDialog.tsx`   | The add/edit dialog and its message; `RosterEditor.tsx` is its form (edit, Remove person, delete-team review).                                                                                                             |
| `WorkerFields.tsx`   | Name, register number and phone fields.                                                                                                                                                                                    |
| `Placement.tsx`      | Department and team pickers.                                                                                                                                                                                               |
| `RosterFields.tsx`   | Roster (14/14, 5/4 or none) and cycle start in the Edit worker form, and their review lines.                                                                                                                               |
| `TeamDialogs.tsx`    | Manager team dialogs: the schedule's drop list, the move prompt and roster edits.                                                                                                                                          |
| `TransferDialog.tsx` | "Move this worker to ...?" confirmation.                                                                                                                                                                                   |
| `DropList.tsx`       | The teams a dragged worker can be dropped on.                                                                                                                                                                              |
| `useWorkerDrag.ts`   | Dragging a worker to another team.                                                                                                                                                                                         |

### src/styles/

| File           | What it styles                                                                 |
| -------------- | ------------------------------------------------------------------------------ |
| `layout.css`   | Layout, navigation, account card, toolbar controls and the month picker panel. |
| `table.css`    | The schedule grid, sticky columns and the roster tag after a name.             |
| `buttons.css`  | The four button styles: primary, secondary, danger, icon.                      |
| `dropdown.css` | The dropdown's look, including the compact one for the access level.           |
| `actions.css`  | The action bar above the grid.                                                 |
| `dialogs.css`  | Settings, dialogs, forms, filters, the move-data summary.                      |
| `team.css`     | Team directory, transfers, confirmations.                                      |
| `preview.css`  | The month preview grid, the schedule import steps and the roster fields.       |

### tests/

| File                     | What it tests                                                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `rosterChanges.test.mjs` | Moves, renames (by position, and renamed twice), new department, team and person with cells, removals, restores, roster edits. |
| `pending.test.mjs`       | Which cells count as changes, the save request, date labels, conflict message.                                                 |
| `database.test.mjs`      | API answers become the screen's data.                                                                                          |
| `schedule.test.mjs`      | Schedule rules and bulk assignments.                                                                                           |
| `boundaries.test.mjs`    | Travel pairs across months and the year end.                                                                                   |
| `range.test.mjs`         | Selection, move and copy maths.                                                                                                |
| `window.test.mjs`        | Visible rows/days and keyboard reach.                                                                                          |
| `undoStack.test.mjs`     | Undo/redo order, limits, failed saves.                                                                                         |
| `team.test.mjs`          | Roster edits, moves and duplicate checks.                                                                                      |
| `route.test.mjs`         | Which page an address opens and which roles may open it.                                                                       |
| `importExcel.test.mjs`   | Roster update plus new people and teams; schedule overwrite, clear and no-op days, and who changed.                            |
| `toast.test.mjs`         | Notification queue rules.                                                                                                      |
| `dropdown.test.mjs`      | Dropdown keys: opening, moving, stopping at the ends, choosing, closing, letters wrapping.                                     |
| `calendar.test.mjs`      | Leap years, stepping across year ends, days of a month in any year, date-input values, the picker's month grid.                |
| `file-size.test.mjs`     | Fails if any source file is over 350 lines.                                                                                    |

## Run and check

Use Node 24 or newer. From `frontend/`:

```powershell
npm ci
npm run dev
npm run check
```

`npm run dev` needs the backend running on port 5240 (see [../backend/README.md](../backend/README.md)).
To use another API (for example a test one on a spare port), set `NOMAD_API` first: `$env:NOMAD_API = "http://localhost:5299"`.
`npm run check` runs the tests, the linter (oxlint, warnings fail), TypeScript, then a production build. Run it before every PR.

## Rules for changes

- Check changes against `nomad_test`, never the real `nomad` database.
- Keep private builds, `.env` files and employee data out of Git. The Excel fixture in `backend/tests` is made up.
- The app no longer reads browser storage: all data comes from the database. Only the
  development role preview (`nomad.previewRole`, this tab only) is kept in the browser.
- Keep surname first, both code descriptions and the current colours.
- Check all three roles: guests see only Schedule; managers get confirmations.
- Tailwind for layout; shared tokens and sticky table rules in `index.css`. Keep files under 350 lines.
