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
│   │   ├── Endpoints/
│   │   │   ├── AccountEndpoints.cs
│   │   │   ├── HealthEndpoints.cs
│   │   │   ├── ImportEndpoints.cs
│   │   │   └── ScheduleEndpoints.cs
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
│       ├── Repositories/
│       │   ├── RosterRepository.cs
│       │   ├── CodeRepository.cs
│       │   ├── ScheduleRepository.cs
│       │   └── BrowserImportRepository.cs
│       └── Nomad.Data.csproj           also embeds ../../../database/0*.sql
└── tests/
    └── Nomad.Tests/                    xUnit
        ├── TestDatabase.cs
        ├── Sample.cs
        ├── MigratorTests.cs
        ├── SchemaTests.cs
        ├── RepositoryTests.cs
        ├── BrowserImportCheckTests.cs
        └── Nomad.Tests.csproj
```

## What each file does

### Nomad.Api

| File | What it does |
| --- | --- |
| `Program.cs` | Starts the app: loads settings (including `appsettings.Local.json`), connects the database, runs migrations, adds the error handler and request timeouts, maps every endpoint. |
| `DatabaseSetup.cs` | Reads `ConnectionStrings:Nomad`. If it's set, registers the database and the four repositories. If it's missing or still says `<password>`, the API starts without a database and logs a warning. Also runs the migrator on start. |
| `DatabaseErrors.cs` | When Postgres can't be reached (down, wrong password, timeout), every endpoint answers 503 "Can't reach the database" instead of crashing. |
| `Endpoints/AccountEndpoints.cs` | `GET /api/me`: the Windows user the API runs as, for the user card. |
| `Endpoints/HealthEndpoints.cs` | `GET /api/health`: 204 when Postgres answers, 503 otherwise. The sidebar's Online/Offline uses it. |
| `Endpoints/ScheduleEndpoints.cs` | `GET /api/roster`, `/api/codes` and `/api/schedule?year=`: what the frontend loads on start. |
| `Endpoints/ImportEndpoints.cs` | `POST /api/import/browser`: moves the schedule from browser storage into an empty database, once. |
| `Import/BrowserImportCheck.cs` | Checks an import before it reaches the database and explains problems in plain words, e.g. "Register number X is used twice." |
| `Properties/launchSettings.json` | `dotnet run` profiles; the `http` profile listens on http://localhost:5240. |
| `appsettings.json`, `appsettings.Development.json` | Log levels. No secrets. |
| `appsettings.Local.example.json` | What `appsettings.Local.json` looks like, with `<password>` placeholders. |
| `appsettings.Local.json` | The real connection strings with the password. Written by `database\nomad-db.ps1 setup`. Never committed. |

### Nomad.Data

| File | What it does |
| --- | --- |
| `Database.cs` | Holds the Npgsql connection pool: opens connections and checks that Postgres answers. |
| `Migrator.cs` | Runs each `database/0*.sql` once, in name order, and records it in `schema_versions`. A lock stops two copies of the API migrating at once. |
| `Models.cs` | What reads return: `Department`, `Team`, `Employee`, `ShiftCode`, `Roster`, `YearSchedule`. |
| `ImportModels.cs` | What the browser import sends and returns: `BrowserImport`, `ImportTeam`, `ImportEmployee`, `ImportCode`, `ImportResult`, and the error for a database that isn't empty. |
| `Repositories/RosterRepository.cs` | Reads departments, teams and current (not archived) employees in one round trip. |
| `Repositories/CodeRepository.cs` | Reads shift codes in display order. |
| `Repositories/ScheduleRepository.cs` | Reads one year of the schedule as one code per day per employee (`""` for an empty day). |
| `Repositories/BrowserImportRepository.cs` | Writes a whole browser import in one transaction. Refuses if the database already has people, so it can never overwrite real data; if anything fails, nothing is written. |

### Nomad.Tests

| File | What it tests |
| --- | --- |
| `TestDatabase.cs` | Test helper: finds `ConnectionStrings:NomadTest`, empties `nomad_test` before a test, and refuses any database not named `*_test`. Database tests are skipped while it isn't set. |
| `Sample.cs` | A small made-up import (three employees, three codes) the tests share. |
| `MigratorTests.cs` | Scripts ship in order; migrating twice creates the tables once. |
| `SchemaTests.cs` | The table rules: a schedule entry saves and reads back; a duplicate register number, an unknown code, two codes on one day, and deleting a team that still has people are refused. |
| `RepositoryTests.cs` | Import, then read back; a second import is refused; a failed import writes nothing; an empty database reads as empty. |
| `BrowserImportCheckTests.cs` | Each plain-words import message. |

## Endpoints

| Method | Path | Answer |
| --- | --- | --- |
| GET | `/api/health` | 204 when the API and Postgres both answer, 503 otherwise |
| GET | `/api/me` | `{ name, account, domain, verifiedAt }` |
| GET | `/api/roster` | `{ departments, teams, employees }` |
| GET | `/api/codes` | `[{ code, nameMn, nameEn, color, sortOrder }]` |
| GET | `/api/schedule?year=2026` | `{ year, days: { employeeId: ["UB", "", ...] } }`; year 2000 to 2100 |
| POST | `/api/import/browser` | 200 with counts; 400 with a plain message if the data has a problem; 409 if the database already has people; 503 without a database |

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
