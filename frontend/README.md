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

edit cells / add code / team edit ─► usePending (shown at once, one undo step) ─► useAutosave
   ─► POST /api/changes ─► saved: quiet reload, "Saved · Undo" │ conflict: nothing written,
      cells outlined in red, message names who changed them, screen shows theirs
```

Schedule cells, codes (added or deleted) and team edits (add, edit, move, remove or
restore people; add, rename or delete departments and teams) **save on their own**, one at a
time and in order. While a change is on its way its cell or person shows an amber bar and the
header says **Saving…**; then **All changes saved**, and a toast offers **Undo**. Undo and redo
(Ctrl+Z, Ctrl+Y) send the reverse change, so they work after the save too. If someone else
changed the same cells first, nothing of yours is written: those cells get a red outline, the
message says who changed them, the screen reloads their values, and undo starts again.

Excel files (the staff list, or one month of the schedule) are read by the backend on the
**Import** page; **Save to database** there saves them as one undo step. For a schedule you
choose the month first, then the file; the sheet named like that month is picked for you (you
can pick another), and a month preview shows each changed day first.

**History** (the clock in the header) lists saved changes, newest first: who, what and when,
for a month of the year on screen or the whole year, and for everyone or one person.

**Years.** The app opens on today's year. Clicking the month (e.g. **December 2026**) opens a
panel with the year (‹ 2026 ›) and its 12 months; it and the month arrows
(past December or before January) open another year; a year with nothing saved opens empty,
with the whole team listed. Undo steps belong to their year and are dropped on leaving it; a
change still saving makes the switch wait.

> **Not in the app for now:** Fill rotation, Fill from rosters and Went to site are no longer
> wired into the screen. Their dialogs, `app/useRotation.tsx` and `schedule/rotation.ts` stay
> for the planned roster-based schedule, which reuses their logic.

**Fill rotation** (managers, above the grid) repeats a pattern of codes for chosen people
from a start day to an end day: ready-made 14/14, 14/14 with travel, 5/4 weeks, 28/28 and 21/7, or your
own steps (code × days). It can start partway through the cycle, and either fills only empty
days or overwrites. A month preview outlines each changed day (hover: old → new); **Apply**
turns them into changes (one undo step), checked by the same rules as cell edits.

**Rosters.** Each person can follow a roster: **14/14** (14 days site, 14 rest) or **5/4**
(35 site, 28 rest), counted from a **cycle start** (the first site day). Set it in Edit worker
or with the Roster and Cycle start columns of a roster file; a tag after the name shows it.
Like every team edit it saves right away.

**Fill from rosters** (managers, above the grid) fills everyone with a roster, or the people
selected, from a start day to the end of the year: each person follows their own 14/14 or 5/4
rotation counted from their own cycle start. It fills only empty days or overwrites, shows
the month preview, and Apply makes one undo step of changes.

**Went to site** (managers; select one day of one person) is for someone who goes to site
early or late. The app says how far it is from their planned start (e.g. "went 3 days early,
planned 20 Mar 2027"); their rotation restarts from that day: their days up to 31 Dec are
filled again and their cycle start becomes that day, in one undo step. Earlier days stay as
they are.

## Colours and buttons

Every colour comes from the named colours in `src/index.css`; don't add a new hex value.

| Colour | Name                                                                        | Means                                                |
| ------ | --------------------------------------------------------------------------- | ---------------------------------------------------- |
| Green  | `primary` (`-hover`, `-tint`, `-soft`, `-line`)                             | The main action, the selection, today                |
| Red    | `danger` (`-hover`, `-soft`, `-line`)                                       | Removes or clears something                          |
| Amber  | `unsaved` (`-ink`)                                                          | Only to flag changes still saving: marks in the grid |
| Greys  | `ink`, `muted`, `subtle`, `line`, `line-strong`, `hover`, `panel`, `canvas` | Text, borders and surfaces                           |

Notices keep their own colours: toasts and the Online / Offline dot use `success`, `warning`,
`error` and `info`. Department tints, shift-code colours, the logo and the avatar are data or
decoration, not rules.

Buttons have four styles (`src/styles/buttons.css`):

| Style                   | Classes                                               | Use for                                                      |
| ----------------------- | ----------------------------------------------------- | ------------------------------------------------------------ |
| Primary, solid green    | `.primary`, `.primary-action`                         | The one main action in a place: Save to database, Apply, Add |
| Secondary, grey outline | `.action-button`, `.team-button`, `button.control`    | Everything else: Cancel, Back                                |
| Danger, red             | `.danger-action` (outline), `.primary.danger` (solid) | Remove person, Clear, Discard, confirming a delete           |
| Icon                    | `.icon-button`                                        | Small icon-only buttons; a bin icon turns red on hover       |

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
| `usePending.ts`        | Edits on their way to the database: shown at once, recorded as undo steps, settled (or dropped) when their save finishes.                                       |
| `useAutosave.ts`       | Saves each edit in the background, one save at a time; "Saved · Undo"; on a conflict marks the cells, names who changed them and reloads.                       |
| `steps.ts`             | Pure undo-step logic: what an edit changed, and how to undo or redo it on top of what the database now holds.                                                   |
| `historyLines.ts`      | Pure wording for History lines ("A.Altan · 3 Mar: UB → R").                                                                                                     |
| `useYearSwitch.ts`     | Opens a month in any year; waits while a change is still saving, and drops undo steps on leaving a year.                                                        |
| `rosterChanges.ts`     | Pure team-diff logic: compares the team on screen with the database's and finds new departments, teams and people, edits, moves and renames.                    |
| `importExcel.ts`       | Pure logic that turns the backend's rows into team changes (known register = update, new = add) and its cells into unsaved cells (the file wins, empty clears). |
| `useCodeEdits.ts`      | Adding and deleting codes, each saved right away with undo; a code in use on screen can't be deleted.                                                           |
| `useTeamEdits.tsx`     | Manager team edits and imports, each saved right away as one undo step; also the drag, move and edit dialogs.                                                   |
| `useWorkspaceState.ts` | Everything the pages share: data, role, page, edits and undo, month, filters, cell selection, autosave, year switch, History.                                   |
| `workspace.tsx`        | The React context that hands that shared state to the pages (`useWorkspace()`).                                                                                 |
| `route.ts`             | The pages (`#schedule`, `#people`, `#import`, `#settings`) and who may open each.                                                                               |
| `useRoute.ts`          | Follows the address; a page the role may not open shows the schedule.                                                                                           |
| `useRotation.tsx`      | Not wired in for now. Opens Fill rotation, Fill from rosters or Went to site from the grid's selection (its people and first day).                              |
| `useEditControls.tsx`  | Undo/redo buttons and their shortcuts (Ctrl+Z, Ctrl+Y); paused while a dialog is open or a save runs.                                                           |
| `account.ts`           | Loads `GET /api/me` once and shares the signed-in account with every caller.                                                                                    |
| `roles.ts`             | Role order (Guest, Developer, Manager) and which preview a role may use; Guest while unknown.                                                                   |
| `usePreviewRole.ts`    | The role from `/api/me`. Development builds can preview a lower role for this tab; the server still checks the real one.                                        |
| `shortcuts.ts`         | Keyboard shortcuts (Ctrl+Z undo, Ctrl+Y redo) and small input helpers.                                                                                          |

### src/components/

| File                  | What it does                                                                                                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Layout.tsx`          | Sidebar (pages, Online/Offline, user card) and the page header with Save, Refresh and Help.                                                                                     |
| `UserCard.tsx`        | The account card: name, account, domain, access level, last verified (from `/api/me`), and the role preview in development builds; the signed-in name also shows in the header. |
| `StatusScreen.tsx`    | Full-page "Loading" or "Can't reach the database" with a Retry button.                                                                                                          |
| `Modal.tsx`           | The dialog frame every dialog uses: focus, Escape to close.                                                                                                                     |
| `Review.tsx`          | Lists changes for the user to check before confirming them.                                                                                                                     |
| `Dropdown.tsx`        | The one dropdown used instead of the browser's select: chosen value with an arrow, a list with a check on the chosen item, keyboard like a select, a hidden input for forms.    |
| `dropdownKeys.ts`     | Pure keyboard rules for the dropdown: arrows, Home/End, Enter/Space, Esc/Tab, a letter jumps to the next match.                                                                 |
| `MonthPreview.tsx`    | Read-only month grid of what a fill or import would change: changed days outlined, old → new on hover.                                                                          |
| `Toast.tsx`           | Notifications: green done, yellow check this, red failed (stays until closed); one optional button such as Undo.                                                                |
| `SaveStatus.tsx`      | The header's **Saving…** / **All changes saved**.                                                                                                                               |
| `HistoryDialog.tsx`   | History: saved changes, newest first, filtered by month and person.                                                                                                             |
| `HelpDialog.tsx`      | The Help & shortcuts window: how to find or change a shift, keyboard and mouse shortcuts.                                                                                       |
| `HistoryControls.tsx` | Undo and redo buttons.                                                                                                                                                          |
| `Badge.tsx`           | A coloured shift code chip.                                                                                                                                                     |

### src/schedule/

| File                   | What it does                                                                                                                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ScheduleTable.tsx`    | The year grid: sticky name columns, month headers, one cell per day; marks cells and people still saving, and conflicts in red.                                                    |
| `ScheduleToolbar.tsx`  | Search, department filter, month picker and arrows (crossing year ends) and Today above the grid.                                                                                  |
| `MonthPicker.tsx`      | The month on screen; opens a panel with the year (‹ 2026 ›) and its 12 months, today's month dotted; arrow keys, Esc and click-outside.                                            |
| `SelectionBar.tsx`     | The action bar: undo/redo, employee count and selected-cell actions (Assign code, Clear).                                                                                          |
| `rotation.ts`          | Pure rotation logic: presets, the code on each cycle day, step checks, the cells a fill changes, roster fills counted from each cycle start, and how early or late a trip started. |
| `RotationDialog.tsx`   | Fill rotation: pattern steps, dates, cycle start, fill empty or overwrite, preview, Apply.                                                                                         |
| `RosterFillDialog.tsx` | Fill from rosters: people with a roster, dates, fill empty or overwrite, preview, Apply.                                                                                           |
| `WentToSiteDialog.tsx` | Went to site: how early or late, then restarts the person's rotation from that day (days and cycle start), with a preview.                                                         |
| `PeoplePicker.tsx`     | Tick people one by one or a whole team at once.                                                                                                                                    |
| `CodePicker.tsx`       | The list of codes to put in selected cells.                                                                                                                                        |
| `DepartmentFilter.tsx` | The department filter dropdown.                                                                                                                                                    |
| `calendar.ts`          | Months, today, the year range, days per year (leap years) and month, stepping across year ends, date-input values and the picker's month grid.                                     |
| `groups.ts`            | Groups workers by department and team for the grid.                                                                                                                                |
| `range.ts`             | Selection maths: which cells a range covers, moving and copying ranges.                                                                                                            |
| `useRange.ts`          | Mouse and keyboard selection, drag to move, Ctrl-drag to copy.                                                                                                                     |
| `rules.ts`             | Schedule rules, e.g. no UB on a weekend, travel days must pair up.                                                                                                                 |
| `window.ts`            | Which rows and days are on screen, so only those are drawn.                                                                                                                        |
| `useRowWindow.ts`      | Keeps that visible window up to date while scrolling.                                                                                                                              |

### src/settings/

| File               | What it does                                                                                                              |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `SettingsPage.tsx` | Shift code list with colours and both descriptions; add and delete buttons (saved with the next Save; hidden for guests). |

### src/shared/

| File            | What it does                                                                                                                                       |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api.ts`        | Every call to the backend, each with a time limit; a failed call becomes `ApiError` with the API's message (and the conflicts for a refused Save). |
| `history.ts`    | The undo/redo stacks (last 100 steps).                                                                                                             |
| `useHistory.ts` | Undo/redo as a React hook.                                                                                                                         |
| `toasts.ts`     | The notification queue rules (no duplicates, errors stay).                                                                                         |
| `useToast.ts`   | Shows a notification from any component.                                                                                                           |

### src/team/

| File                  | What it does                                                                                                                                                                                                               |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `team.ts`             | Team logic: workers, departments, teams, renames, moves, form parsing, duplicate checks, roster kinds and `withRoster`.                                                                                                    |
| `TeamDirectory.tsx`   | Departments, teams and workers with rename, delete (empty ones only) and drag targets.                                                                                                                                     |
| `ManageTeam.tsx`      | The People & teams page body: add departments, teams and people, and the Removed people tab.                                                                                                                               |
| `StaffImport.tsx`     | Staff list import: template, upload, problem list or summary, Save to database.                                                                                                                                            |
| `ScheduleImport.tsx`  | Schedule import, one month at a time (starting on the month on screen): month → file → sheet (the one named like the month is picked; a sheet named like another month gets a warning) → month preview → Save to database. |
| `RemovedPeople.tsx`   | People removed in earlier saves, with a team picker and Restore.                                                                                                                                                           |
| `RosterEditor.tsx`    | The add/edit worker form and where they go, Remove person, and the delete-team review.                                                                                                                                     |
| `RosterFields.tsx`    | Roster (14/14, 5/4 or none) and cycle start in the Edit worker form, and their review lines.                                                                                                                               |
| `TeamDialogs.tsx`     | Manager team dialogs: the schedule's drop list, the move prompt and roster edits.                                                                                                                                          |
| `TransferPrompts.tsx` | "Move this worker to ...?" confirmation.                                                                                                                                                                                   |
| `useWorkerDrag.ts`    | Dragging a worker to another team.                                                                                                                                                                                         |

### src/styles/

| File           | What it styles                                                                  |
| -------------- | ------------------------------------------------------------------------------- |
| `layout.css`   | Layout, navigation, account card, toolbar controls and the month picker panel.  |
| `table.css`    | The schedule grid, sticky columns and the roster tag after a name.              |
| `buttons.css`  | The four button styles: primary, secondary, danger, icon.                       |
| `dropdown.css` | The dropdown's look, including the compact one for the access level.            |
| `actions.css`  | The action bar above the grid.                                                  |
| `dialogs.css`  | Settings, dialogs, forms, filters, the move-data summary.                       |
| `team.css`     | Team directory, transfers, confirmations.                                       |
| `preview.css`  | The month preview grid, the schedule import steps and the Fill rotation dialog. |

### tests/

| File                     | What it tests                                                                                                                                                        |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rosterChanges.test.mjs` | Moves, renames (by position, and renamed twice), new department, team and person with cells, removals, restores, roster edits.                                       |
| `pending.test.mjs`       | Which cells count as changes, the save request, date labels, conflict message.                                                                                       |
| `steps.test.mjs`         | Undo and redo of cells, codes and team steps after saving; renames undone newest first.                                                                              |
| `historyLines.test.mjs`  | History wording for cells and other changes.                                                                                                                         |
| `database.test.mjs`      | API answers become the screen's data.                                                                                                                                |
| `schedule.test.mjs`      | Schedule rules and bulk assignments.                                                                                                                                 |
| `boundaries.test.mjs`    | Travel pairs across months and the year end.                                                                                                                         |
| `range.test.mjs`         | Selection, move and copy maths.                                                                                                                                      |
| `window.test.mjs`        | Visible rows/days and keyboard reach.                                                                                                                                |
| `history.test.mjs`       | Undo/redo order, limits, failed saves.                                                                                                                               |
| `team.test.mjs`          | Roster edits, moves and duplicate checks.                                                                                                                            |
| `route.test.mjs`         | Which page an address opens and which roles may open it.                                                                                                             |
| `importExcel.test.mjs`   | Roster update plus new people and teams; schedule overwrite, clear and no-op days, and who changed.                                                                  |
| `toast.test.mjs`         | Notification queue rules.                                                                                                                                            |
| `dropdown.test.mjs`      | Dropdown keys: opening, moving, stopping at the ends, choosing, closing, letters wrapping.                                                                           |
| `calendar.test.mjs`      | Leap years, stepping across year ends, days of a month in any year, date-input values, the picker's month grid.                                                      |
| `rotation.test.mjs`      | Cycle repeats, presets, step checks, filling ranges, starting partway, keeping or overwriting days, leap years, roster fills across year ends, early and late trips. |
| `file-size.test.mjs`     | Fails if any source file is over 350 lines.                                                                                                                          |

## Run and check

Use Node 24 or newer. From `frontend/`:

```powershell
npm ci
npm run dev
npm run check
```

`npm run dev` needs the backend running on port 5240 (see [../backend/README.md](../backend/README.md)).
To use another API (for example a test one on a spare port), set `NOMAD_API` first: `$env:NOMAD_API = "http://localhost:5299"`.
`npm run check` runs the tests, TypeScript, then a production build. Run it before every PR.

## Rules for changes

- Check changes against `nomad_test`, never the real `nomad` database.
- Keep private builds, `.env` files and employee data out of Git. The Excel fixture in `backend/tests` is made up.
- The app no longer reads browser storage: all data comes from the database. Only the
  development role preview (`nomad.previewRole`, this tab only) is kept in the browser.
- Keep surname first, both code descriptions and the current colours.
- Check all three roles: guests see only Schedule; managers get confirmations.
- Tailwind for layout; shared tokens and sticky table rules in `index.css`. Keep files under 350 lines.
