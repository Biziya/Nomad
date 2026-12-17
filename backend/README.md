# Nomad backend

ASP.NET Core API for the Nomad shift scheduler, storing data in PostgreSQL
through Dapper. Requires the .NET 10 SDK and PostgreSQL 17.

## Layout

| Folder | What it holds |
| --- | --- |
| `src/Nomad.Api` | HTTP endpoints only. Checks input and calls Nomad.Data; never writes SQL. |
| `src/Nomad.Data` | The only code that talks to Postgres (Dapper + Npgsql): connection, migrator, repositories. |
| `../database/` | Plain SQL at the repository root. `0*.sql` are the tables and seed data, applied in order on start. `setup.sql` is run once by hand. |
| `tests/Nomad.Tests` | xUnit tests. Database tests use the throwaway `nomad_test` database only. |

## Tables

```
departments 1─* teams 1─* employees 1─* schedule_entries *─1 shift_codes
```

- An empty schedule cell has no row; `(employee_id, work_date)` is the key, so any year works.
- Removing an employee sets `archived_at`; their past schedule stays.
- A team or department can't be deleted while something still points at it.
- `schema_versions` records which `database/0*.sql` scripts have run.

To change the tables, add a new numbered script (for example `003_add_notes.sql`);
never edit one that has already run.

## One-time database setup

1. From the repository root, create the `nomad_app` login and the `nomad` and `nomad_test` databases.
   psql asks for the postgres password, then for a new `nomad_app` password you choose:

   ```
   & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -f database\setup.sql
   ```

2. Run `backend\tools\set-db-password.ps1`; it asks for the password from step 1 (hidden) and writes
   `src/Nomad.Api/appsettings.Local.json`. Or copy `src/Nomad.Api/appsettings.Local.example.json` to that file
   and replace both `<password>` placeholders with the password from step 1.
   Git ignores `appsettings.Local.json`, so the password never gets committed.

The API creates the tables on first start. While `ConnectionStrings:Nomad` is unset
or still says `<password>`, it starts anyway, logs a warning, and `/api/health` returns 503.
Environment variables (`ConnectionStrings__Nomad`, `ConnectionStrings__NomadTest`) work too
and win over the file.

## Run locally

```
dotnet run --project src/Nomad.Api --launch-profile http
```

The API listens on http://localhost:5240. The `frontend` dev server
proxies `/api/*` here; the sidebar shows Online when `/api/health` returns HTTP 204.

## Check

```
dotnet build Nomad.slnx
dotnet test Nomad.slnx
```

Database tests skip until `ConnectionStrings:NomadTest` is set in `appsettings.Local.json`. They wipe
`nomad_test` and refuse to run against a database whose name doesn't end in `_test`.

## Endpoints

| Method | Path | Response |
| --- | --- | --- |
| GET | `/api/health` | 204 when the API and Postgres both answer, 503 otherwise |
| GET | `/api/me` | `{ name, account, domain, verifiedAt }`: the Windows user the API runs as |

Commands under Run and Check are run from this `backend` folder.
Schedule, team and code data still live in browser storage on the frontend until phase 2.
Keep files under 350 lines.
