# Nomad backend

The backend is the API between the Nomad app and its PostgreSQL database. The app only ever
talks to the API, and only the API talks to the database, so every save is checked in one place.

It is one ASP.NET Core project (.NET 10) that you run from this folder. The table scripts and the
database helper script live in [database/](database/README.md).

## Run the API

You need the .NET 10 SDK, and the database set up once (see
[database/README.md](database/README.md#create-the-database)). Then, from `backend/`:

```powershell
dotnet watch
```

The API listens on http://localhost:5240 and restarts when you save a file. On start it runs any
new table scripts; the log says `Database ready; applied 0 new script(s)` when there are none.

## Configure the connection

The connection strings live in `appsettings.Local.json` in this folder. `nomad-db.ps1 setup`
writes it for you, with the password filled in. The file is git-ignored, so the password stays on
your PC. It looks like `appsettings.Local.example.json`:

```json
{
  "ConnectionStrings": {
    "Nomad": "Host=localhost;Database=nomad;Username=nomad_app;Password=<password>",
    "NomadTest": "Host=localhost;Database=nomad_test;Username=nomad_app;Password=<password>"
  }
}
```

`Nomad` is the real database and `NomadTest` is the one the tests empty and refill. The
environment variables `ConnectionStrings__Nomad` and `ConnectionStrings__NomadTest` override the
file, which is handy for pointing a second copy of the API at `nomad_test`.

**The server databases: `database.yaml`.** To use TeamPlaningDev and TeamPlaning on
10.27.27.140, copy `database.example.yaml` to `database.yaml` in this folder and fill in the
password. The API reads the section named after where it runs: `Development` (dotnet watch on
your PC, TeamPlaningDev) or `Production` (the IIS site, TeamPlaning). It wins over
`appsettings.Local.json`; environment variables and command-line settings still win over it. The
file is git-ignored and never published (`DatabaseFile.cs`). At startup the API logs which
database it uses, never the password. The tests never read it: they stay on `nomad_test`, and they
refuse any database whose name doesn't end in `_test`. How to create the tables there:
[database/README.md](database/README.md#create-the-database-on-the-server).

`Cors:AllowedOrigins` lists the website addresses allowed to call the API from the browser
(`SiteOrigins.cs`): the server site, http://10.27.27.140:5175, in `appsettings.json`, and
http://localhost:5173 in Development. Deploying is in
[Deploy to the server](../README.md#deploy-to-the-server).

## Check your changes

```powershell
dotnet build
```

```powershell
dotnet test tests/Nomad.Tests
```

Warnings fail the build, so fix them as they appear instead of letting them pile up. The tests
only ever touch `nomad_test`, and they refuse any database whose name doesn't end in `_test`.

## Endpoints

Everything except `/api/health` needs Windows sign-in; the browser does it by itself on the
company network. Using Nomad needs one of its AD groups, and every `POST` also needs the
Developer or Manager role, both from AD groups. A save records who made it. On a developer's PC, the local developer
sign-in can stand in for Windows (Development and this PC only). See
[Auth/README.md](Auth/README.md) for groups, settings, the local sign-in and the decision table.

| Method | Path                         | What it does                                                  |
| ------ | ---------------------------- | ------------------------------------------------------------- |
| GET    | `/api/health`                | 204 when the API and the database answer, 503 when not        |
| GET    | `/api/me`                    | The signed-in account, its role and `isAuthorized`            |
| GET    | `/api/roster`                | Departments, teams and current people                         |
| GET    | `/api/roster/removed`        | People removed earlier, who can be restored                   |
| GET    | `/api/codes`                 | The shift codes, each with `uses`: saved schedule days using it |
| GET    | `/api/schedule?year=2026`    | Every day of a year, worked out from rosters plus stored days |
| POST   | `/api/changes`               | Saves everything from one Save to database, or nothing        |
| POST   | `/api/import/timesheet/preview` | Reads a department timesheet and shows what a save would do |
| POST   | `/api/import/timesheet`      | Saves a timesheet: people, days, codes, in one transaction    |
| GET    | `/api/import/timesheet/last` | The latest timesheet import, and whether it can be undone     |
| POST   | `/api/import/timesheet/{id}/undo` | Puts back what the latest import changed                 |
| GET    | `/api/import/timesheet/template` | A blank timesheet in the department layout                |
| POST   | `/api/import/browser`        | One-time import of data from the old browser version          |

A timesheet import is previewed first and saved only when you press Save to database on the
Import page; the save reads the file again and writes everything in one transaction. The
uploaded file is never changed. How the file is read, the allowance rules and undo:
[Timesheet/README.md](Timesheet/README.md).

## Fix common problems

**The sidebar says Offline.** The app couldn't get a 204 from `/api/health`. Check that
`dotnet watch` is running in `backend/`. If it is, look at its log: a line like
`Could not reach or update the database` means Postgres is down or the password is wrong. Run
the status check from the repository root, and if `nomad_app` can't log in, run `setup` again:

```powershell
.\backend\database\nomad-db.ps1 status
```

**A migration failed.** The API log shows the database error and `/api/health` answers 503. A
failed script is rolled back and not recorded, so you can fix that new script and save;
`dotnet watch` restarts and tries again. Never edit a script that has already run (see
[Add a migration](database/README.md#add-a-migration)).

**Port 5240 is in use.** Another copy of the API is still running. Stop it with Ctrl+C in its
window, then start `dotnet watch` again.

## More details

**Folders.** `Endpoints/` maps each route and stays short: check the input, call a repository,
return the result. `Data/` is the only code that writes SQL. `Changes/` checks a save before it
reaches the database. `Timesheet/` reads department timesheets and checks them; `Excel/` opens uploads. `Auth/` handles Windows sign-in, the AD
group check and roles ([Auth/README.md](Auth/README.md)). `tests/Nomad.Tests/` is the xUnit test project.

**Code edits.** A save can carry `editedCodes` (saved code, new code, descriptions, colour). A
code keeps its name while saved schedule days use it, and S and R never change name: the roster
formula (`nomad_roster_code`) writes them. Descriptions and colour can always change.

**Conflicts.** `POST /api/changes` sends, for each day, the value the screen showed. If the
database holds something else, someone saved first: nothing is written, and the answer is 409
with each clashing day and who saved it.

**Logging.** Log lines are declared once in `Log.cs`, so their text stays the same everywhere.
