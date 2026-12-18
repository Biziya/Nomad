# Nomad backend

ASP.NET Core API for the Nomad shift scheduler. It sits between the frontend and
PostgreSQL: the frontend calls `/api/...`, the API checks the request, and the data
layer reads or writes Postgres through Dapper. Requires the .NET 10 SDK and PostgreSQL 17.

```
frontend ──HTTP /api/*──► Nomad.Api ──calls──► Nomad.Data ──SQL (Dapper)──► PostgreSQL
                          endpoints,            repositories,
                          input checks          the only SQL
```

## Folder tree

```
backend/
├── README.md
├── Nomad.slnx                          the solution: opens all three projects
├── src/
│   ├── Nomad.Api/                      HTTP endpoints; never writes SQL
│   │   ├── Program.cs
│   │   ├── DatabaseSetup.cs
│   │   ├── DatabaseErrors.cs
│   │   ├── Auth/
│   │   │   ├── Access.cs
│   │   │   └── RoleClaims.cs
│   │   ├── Changes/
│   │   │   ├── ChangeCheck.cs
│   │   │   └── RosterCheck.cs
│   │   ├── Endpoints/
│   │   │   ├── AccountEndpoints.cs
│   │   │   ├── ChangeEndpoints.cs
│   │   │   ├── ExcelEndpoints.cs
│   │   │   ├── HealthEndpoints.cs
│   │   │   ├── HistoryEndpoints.cs
│   │   │   ├── ImportEndpoints.cs
│   │   │   └── ScheduleEndpoints.cs
│   │   ├── Excel/
│   │   │   ├── ExcelText.cs
│   │   │   ├── RosterSheet.cs
│   │   │   ├── ScheduleSheets.cs
│   │   │   └── ExcelTemplates.cs
│   │   ├── Import/
│   │   │   └── BrowserImportCheck.cs
│   │   ├── Properties/launchSettings.json
│   │   ├── appsettings.json
│   │   ├── appsettings.Development.json
│   │   ├── appsettings.Local.example.json
│   │   ├── appsettings.Local.json      made by database\nomad-db.ps1 setup; git-ignored
│   │   └── Nomad.Api.csproj
│   └── Nomad.Data/                     the only code that talks to Postgres
│       ├── Database.cs
│       ├── Migrator.cs
│       ├── Models.cs
│       ├── ImportModels.cs
│       ├── ChangeModels.cs
│       ├── RosterChangeModels.cs
│       ├── Repositories/
│       │   ├── RosterRepository.cs
│       │   ├── CodeRepository.cs
│       │   ├── ScheduleRepository.cs
│       │   ├── BrowserImportRepository.cs
│       │   ├── ChangesRepository.cs
│       │   ├── ChangeLog.cs
│       │   ├── RosterPeriods.cs
│       │   ├── HistoryRepository.cs
│       │   ├── UserRepository.cs
│       │   ├── RosterWriter.cs
│       │   └── RosterRemovals.cs
│       └── Nomad.Data.csproj           also embeds ../../../database/0*.sql
└── tests/
    └── Nomad.Tests/                    xUnit
        ├── TestDatabase.cs
        ├── TestApi.cs
        ├── AccessTests.cs
        ├── HistoryTests.cs
        ├── RosterScheduleTests.cs
        ├── Sample.cs
        ├── MigratorTests.cs
        ├── SchemaTests.cs
        ├── RepositoryTests.cs
        ├── BrowserImportCheckTests.cs
        ├── ChangesRepositoryTests.cs
        ├── ChangeCheckTests.cs
        ├── RosterChangesTests.cs
        ├── RosterCheckTests.cs
        ├── RemovalTests.cs
        ├── ExcelTests.cs
        ├── fixtures/example.xlsx         a made-up roster workbook
        └── Nomad.Tests.csproj
```

## What each file does

### Nomad.Api

| File                                               | What it does                                                                                                                                                                                                                       |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Program.cs`                                       | Starts the app: loads settings (including `appsettings.Local.json`), connects the database, runs migrations, adds the error handler and request timeouts, maps every endpoint.                                                     |
| `DatabaseSetup.cs`                                 | Reads `ConnectionStrings:Nomad`. If it's set, registers the database and the four repositories. If it's missing or still says `<password>`, the API starts without a database and logs a warning. Also runs the migrator on start. |
| `DatabaseErrors.cs`                                | When Postgres can't be reached (down, wrong password, timeout), every endpoint answers 503 "Can't reach the database" instead of crashing.                                                                                         |
| `Auth/Access.cs`                                   | Windows sign-in (Negotiate) for every endpoint but health, and the `Editors` policy (Developer or Manager) on every endpoint that changes data. |
| `Auth/RoleClaims.cs`                               | After sign-in, looks the account up in `app_users` (adding it as Guest on a first visit) and attaches its role. |
| `Endpoints/AccountEndpoints.cs`                    | `GET /api/me`: the signed-in Windows account and its role, for the header and the user card.                                                                                                                                                                |
| `Endpoints/HealthEndpoints.cs`                     | `GET /api/health`: 204 when Postgres answers, 503 otherwise. The sidebar's Online/Offline uses it.                                                                                                                                 |
| `Endpoints/HistoryEndpoints.cs`                    | `GET /api/history?year=&month=&employee=`: saved changes, newest first, for the History panel. Any signed-in role may read it. |
| `Endpoints/ScheduleEndpoints.cs`                   | `GET /api/roster`, `/api/codes` and `/api/schedule?year=`: what the frontend loads on start; `GET /api/roster/removed` for the Restore list.                                                                                       |
| `Endpoints/ExcelEndpoints.cs`                      | Reads uploaded `.xlsx` files (5 MB at most) and answers with clean rows or up to 20 plain-word problems; writes nothing. Also serves the templates.                                                                                |
| `Excel/ExcelText.cs`                               | Shared helpers: header matching ("Register no." = "REGISTER_NO"), cell text as shown, month sheet names (Jan, January, 1, 1-р сар).                                                                                                |
| `Excel/RosterSheet.cs`                             | Reads a roster workbook's first sheet; headers in any order, blank team = General; optional Roster (14/14, 5/4) and Cycle start (a date) columns.                                                                                  |
| `Excel/ScheduleSheets.cs`                          | Lists a workbook's sheets; reads one chosen sheet as a chosen month, or every month sheet: a Register no. column and day columns 1–31; an empty cell clears that day.                                                              |
| `Excel/ExcelTemplates.cs`                          | Builds the roster template (today's people) and the schedule template (12 month sheets, or one, listing today's people).                                                                                                           |
| `Endpoints/ChangeEndpoints.cs`                     | `POST /api/changes`: Save. Writes changed cells and new codes in one transaction; 409 with the list of conflicts if someone saved the same cells first.                                                                            |
| `Changes/RosterCheck.cs`                           | The same for team changes: blank names, a person without a team, the same register number twice, a cell for a new person who isn't in the save.                                                                                    |
| `Changes/ChangeCheck.cs`                           | Checks a Save before it reaches the database, in plain words: day outside the year, the same cell twice, a bad colour, and so on.                                                                                                  |
| `Endpoints/ImportEndpoints.cs`                     | `POST /api/import/browser`: moves the schedule from browser storage into an empty database, once.                                                                                                                                  |
| `Import/BrowserImportCheck.cs`                     | Checks an import before it reaches the database and explains problems in plain words, e.g. "Register number X is used twice."                                                                                                      |
| `Properties/launchSettings.json`                   | `dotnet run` profiles; the `http` profile listens on http://localhost:5240.                                                                                                                                                        |
| `appsettings.json`, `appsettings.Development.json` | Log levels. No secrets.                                                                                                                                                                                                            |
| `appsettings.Local.example.json`                   | What `appsettings.Local.json` looks like, with `<password>` placeholders.                                                                                                                                                          |
| `appsettings.Local.json`                           | The real connection strings with the password. Written by `database\nomad-db.ps1 setup`. Never committed.                                                                                                                          |

### Nomad.Data

| File                                      | What it does                                                                                                                                                                                                                                    |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Database.cs`                             | Holds the Npgsql connection pool: opens connections and checks that Postgres answers.                                                                                                                                                           |
| `Migrator.cs`                             | Runs each `database/0*.sql` once, in name order, and records it in `schema_versions`. A lock stops two copies of the API migrating at once.                                                                                                     |
| `Models.cs`                               | What reads return: `Department`, `Team`, `Employee`, `ShiftCode`, `Roster`, `YearSchedule`.                                                                                                                                                     |
| `ImportModels.cs`                         | What the browser import sends and returns: `BrowserImport`, `ImportTeam`, `ImportEmployee`, `ImportCode`, `ImportResult`, and the error for a database that isn't empty.                                                                        |
| `Repositories/RosterRepository.cs`        | Reads departments, teams and current (not archived) employees in one round trip.                                                                                                                                                                |
| `Repositories/CodeRepository.cs`          | Reads shift codes in display order.                                                                                                                                                                                                             |
| `Repositories/ScheduleRepository.cs`      | Reads one year: each person's roster days (`nomad_roster_code`) with stored exceptions on top, and which days are exceptions. |
| `ChangeModels.cs`                         | What a Save sends and returns: `ChangeSet`, `CellChange` (with the value the screen showed), `Conflict`, `SaveResult`.                                                                                                                          |
| `RosterChangeModels.cs`                   | The team part of a Save: new departments and teams, `Rename`, `NewEmployee` (with a temporary key) and `EmployeeEdit` (with before and after values).                                                                                           |
| `Repositories/RosterWriter.cs`            | Writes the team part inside the Save's transaction: checks edited people against what the screen showed, then adds departments, renames, adds teams, adds people and applies edits. Refuses clashing names and register numbers in plain words. |
| `Repositories/RosterRemovals.cs`          | The removal part, run last: restores people, archives removed people, then archives empty teams and departments. Refuses a team that has people or a department that has teams.                                                                 |
| `Repositories/ChangesRepository.cs`       | Writes one Save in one transaction. Locks the people being changed, compares every cell with what the screen showed, refuses the whole save on any mismatch, then deletes cleared cells and inserts or updates the rest.                        |
| `Repositories/ChangeLog.cs`               | Writes one `change_log` row per saved cell, person, team, department or code, inside the save's transaction. |
| `Repositories/RosterPeriods.cs`           | Keeps `roster_periods` in step with roster edits: a new cycle start or roster begins a period from that day; clearing a roster ends it from today. |
| `Repositories/HistoryRepository.cs`       | Reads `change_log` newest first; a month filter matches a cell's day, or the save day for other changes. |
| `Repositories/BrowserImportRepository.cs` | Writes a whole browser import in one transaction. Refuses if the database already has people, so it can never overwrite real data; if anything fails, nothing is written.                                                                       |

### Nomad.Tests

| File                         | What it tests                                                                                                                                                                             |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TestDatabase.cs`            | Test helper: finds `ConnectionStrings:NomadTest`, empties `nomad_test` before a test, and refuses any database not named `*_test`. Database tests are skipped while it isn't set.         |
| `Sample.cs`                  | A small made-up import (three employees, three codes) the tests share.                                                                                                                    |
| `MigratorTests.cs`           | Scripts ship in order; migrating twice creates the tables once.                                                                                                                           |
| `SchemaTests.cs`             | The table rules: a schedule entry saves and reads back; a duplicate register number, an unknown code, two codes on one day, and deleting a team that still has people are refused.        |
| `RepositoryTests.cs`         | Import, then read back; a second import is refused; a failed import writes nothing; an empty database reads as empty.                                                                     |
| `BrowserImportCheckTests.cs` | Each plain-words import message.                                                                                                                                                          |
| `ChangesRepositoryTests.cs`  | Cells and a new code save together; someone saving first writes nothing; unknown codes, unknown people and existing codes are refused.                                                    |
| `ChangeCheckTests.cs`        | Each plain-words Save message.                                                                                                                                                            |
| `RosterChangesTests.cs`      | New department, team and person with cells in one save; edit and move; rename a department then its team; clashes refused; someone editing first writes nothing.                          |
| `TestApi.cs`                 | Test helper: runs the real API in memory on `nomad_test` only, with a stand-in sign-in (the `X-Test-User` header names the account). |
| `AccessTests.cs`             | Signed out gets 401 (health stays open), a first visit is Guest and can read but gets 403 on save and import, a Manager or Developer saves and the row records their account. |
| `HistoryTests.cs`            | A save logs each cell, person and code with who saved it; History filters by month and person and a guest can read it. |
| `RosterScheduleTests.cs`     | Roster days from the cycle start, into the next year; a different code is an exception and the roster code removes it; a stale roster value conflicts; a restart keeps earlier days; clearing ends the roster from today. |
| `RosterCheckTests.cs`        | Each plain-words team-change message.                                                                                                                                                     |
| `ExcelTests.cs`              | Month names, roster headers in any order, row problems, month sheets with cleared days, problems naming sheet and row, templates read back cleanly, the real fixture keeps leading zeros. |
| `RemovalTests.cs`            | Remove a person (schedule kept), archive an empty team and department and reuse the name, refuse non-empty ones, restore, stale removal refused, only unused codes deleted.               |

## Endpoints

Every endpoint except `/api/health` needs Windows sign-in: 401 without it. The browser signs in by
itself on the company network. All `POST` endpoints also need the Developer or Manager role: 403 for a Guest.
Saves record the signed-in account (`DOMAIN\name`) as who changed the data.

| Method | Path                                                                 | Answer                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------ | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/api/import/excel/roster`                                           | Form field `file` (.xlsx). 200 `{ rows: [{ row, department, team, surname, givenName, registerNo, workPhone, roster, cycleStart }] }` (roster and cycleStart null when the file leaves them out); 400 `{ title, problems }`. Writes nothing.                                                                                                                                                                                                |
| POST   | `/api/import/excel/sheets`                                           | Form field `file` (.xlsx). 200 `{ sheets: [{ name, month }] }`: every sheet in order and the month (1–12) its name looks like, or null. Writes nothing.                                                                                                                                                                                                                                                                                     |
| POST   | `/api/import/excel/schedule?year=2027&month=1&sheet=Jan`             | Form field `file` (.xlsx). With `month` and `sheet`, only that sheet is read, as that month (its name needn't be a month); without both, every month sheet. 200 `{ cells: [{ registerNo, day, code }], skipped }` (code "" clears the day); 400 `{ title, problems }`. Writes nothing.                                                                                                                                                      |
| GET    | `/api/import/excel/template?kind=roster\|schedule&year=2027&month=1` | A ready-to-fill `.xlsx`; for a schedule, `month` gives only that month's sheet                                                                                                                                                                                                                                                                                                                                                              |
| GET    | `/api/health`                                                        | 204 when the API and Postgres both answer, 503 otherwise                                                                                                                                                                                                                                                                                                                                                                                    |
| GET    | `/api/me`                                                            | `{ name, account, domain, role, verifiedAt }`: the signed-in account; role is Guest, Developer or Manager                                                                                                                                                                                                                                                                                                                                                                                                     |
| GET    | `/api/roster`                                                        | `{ departments, teams, employees }` (active only); each employee has `roster` ("14/14", "5/4" or null) and `cycleStart` ("2027-01-16" or null)                                                                                                                                                                                                                                                                                              |
| GET    | `/api/roster/removed`                                                | `[{ id, surname, givenName, registerNo, workPhone, department, team, teamActive, removedAt }]`                                                                                                                                                                                                                                                                                                                                              |
| GET    | `/api/codes`                                                         | `[{ code, nameMn, nameEn, color, sortOrder }]`                                                                                                                                                                                                                                                                                                                                                                                              |
| GET    | `/api/schedule?year=2026`                                            | `{ year, days: { employeeId: ["UB", "", ...] }, exceptions: { employeeId: [dayNumbers] } }`: roster days with stored exceptions on top; year 2000 to 2100                                                                                                                                                                                                                                                                                                                                                                        |
| POST   | `/api/changes`                                                       | Body `{ year, cells: [{ employeeId, newKey?, day, before, after }], codes: [...], roster: { departments, teams, renames, newEmployees, employeeEdits, removedEmployees, restoredEmployees, removedTeams, removedDepartments }, removedCodes: [...] }` (day 0 = 1 January, "" = empty). 200 `{ cells, codes, people, removed }`; 400 with a plain message; 409 `{ title, conflicts: [{ employeeId, day, expected, actual, by, at }], people }` if someone saved first (by and at say who saved the value there now, and when); 503 without a database |
| GET    | `/api/history?year=2026&month=12&employee=3`                         | `[{ at, by, what, employeeId, person, day, before, after, summary }]` newest first, at most 300; month and employee are optional |
| POST   | `/api/import/browser`                                                | 200 with counts; 400 with a plain message if the data has a problem; 409 if the database already has people; 503 without a database                                                                                                                                                                                                                                                                                                         |

## Database setup

See [../database/README.md](../database/README.md). In short, from the repository root:

```powershell
.\database\nomad-db.ps1 setup
```

Environment variables `ConnectionStrings__Nomad` and `ConnectionStrings__NomadTest` work too
and win over the file.

## Run

From this `backend` folder:

```powershell
dotnet run --project src/Nomad.Api --launch-profile http
```

The API listens on http://localhost:5240; the frontend dev server sends `/api/*` here.

## Check

```powershell
dotnet build Nomad.slnx
dotnet test Nomad.slnx
```

Keep every file under 350 lines.
