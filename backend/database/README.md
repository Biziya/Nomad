# Nomad database

PostgreSQL 17 holds all of Nomad's data: departments, teams, employees, shift codes and the
schedule. This folder is plain SQL plus one PowerShell script. Only the backend's
`backend/Data` code talks to the database; the frontend never does.

## Folder tree

```
database/
├── README.md                  this file
├── nomad-db.ps1               create, check, open, back up and reset the local database
├── 001_create_tables.sql      the five tables and their indexes
├── 002_seed_shift_codes.sql   the 28 standard shift codes (UB, S, R, ...)
├── 003_archive_teams.sql      teams and departments are archived, not deleted
├── 004_employee_rosters.sql   each person's roster (14/14 or 5/4) and cycle start
├── 005_app_users.sql          who may sign in, and their role
├── 006_change_log.sql         old change log; no longer written, rows kept
├── 007_roster_periods.sql     roster periods, empty-on-purpose days, nomad_roster_code()
└── backups/                   made by "nomad-db.ps1 backup"; git-ignored (employee data)
```

| File                       | What it does                                                                                                                             |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `nomad-db.ps1`             | One script for everything you do by hand. See [The script](#the-script).                                                                 |
| `001_create_tables.sql`    | Creates `departments`, `teams`, `employees`, `shift_codes`, `schedule_entries`. Runs once per database.                                  |
| `002_seed_shift_codes.sql` | Fills `shift_codes` with the 28 standard codes. Safe to run again: existing codes are kept.                              |
| `003_archive_teams.sql`    | Adds `archived_at` to `departments` and `teams`; names only need to be unique among active ones, so a removed name can be used again.    |
| `004_employee_rosters.sql` | Adds `roster` ('14/14' or '5/4') and `cycle_start` (the first site day the rotation counts from) to `employees`; both set or both empty. |
| `005_app_users.sql`        | Adds `app_users`: Windows account (`DOMAIN\name`, any case), display name, role (Guest, Developer or Manager) and when they were last seen. A first visit adds the account as Guest. |
| `006_change_log.sql`       | Adds `change_log`: one row per saved cell (person, day, code before and after) or other change (a plain-words summary), with who saved it and when. The app no longer writes or reads it; the table and its rows stay. |
| `007_roster_periods.sql`   | The schedule becomes roster plus exceptions. Adds `roster_periods` (each restart or new roster starts a period; earlier days keep theirs), lets `schedule_entries.code` be NULL (a day left empty on purpose), and adds `nomad_roster_code(person, day)`: S, R or NULL. Existing rosters become their first period. |

## How the database gets created

```
nomad-db.ps1 setup                         API start (or dotnet test)
──────────────────                         ──────────────────────────
login     nomad_app  ──┐                   reads appsettings.Local.json
database  nomad        ├── Postgres  ◄──── runs 001, 002, ... once each
database  nomad_test ──┘                   records them in schema_versions
password ─► backend/appsettings.Local.json
```

1. **`nomad-db.ps1 setup`** connects as the `postgres` admin (it asks for that password once) and:
   - creates the login `nomad_app` if missing. It's an ordinary login, not an admin.
   - creates the databases `nomad` (real data) and `nomad_test` (tests only) if missing, both owned by `nomad_app`
   - gives `nomad_app` a new random password and writes the same password to
     `backend/appsettings.Local.json` in the same run, so they always match
   - logs in as `nomad_app` to both databases to prove the password works
2. **Tables.** When the API starts, `Migrator` (in `backend/Data`) runs every
   `database/0*.sql` file it hasn't run before, in name order, each in its own transaction.
   The table `schema_versions` remembers which files have run. The tests do the same in `nomad_test`.

`appsettings.Local.json` is git-ignored, so the password is never committed.

## The script

Run from the repository root in PowerShell:

```powershell
.\backend\database\nomad-db.ps1 setup
```

| Command      | What it does                                                                                                                                                                                               |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `setup`      | Creates the login and both databases if missing; sets a new password in Postgres and `appsettings.Local.json`. Run it on a new PC, or whenever the API says it can't log in. Safe to repeat; data is kept. |
| `status`     | Checks the Postgres service, logs in to both databases, lists the migrations that have run and how many rows each table has. Changes nothing.                                                              |
| `shell`      | Opens `psql` on `nomad` as `nomad_app`. Add `-Test` for `nomad_test`. `\dt` lists tables, `\q` leaves.                                                                                                     |
| `backup`     | Saves `nomad` to `backend/database/backups/nomad-YYYY-MM-DD-HHmm.dump`.                                                                                                                                            |
| `users`      | Lists the accounts that have signed in and their roles. Add `-Test` for `nomad_test`. |
| `set-role`   | `set-role 'DOMAIN\name' Manager` gives an account a role (Guest, Developer or Manager), adding it if new. Add `-Test` for `nomad_test`. Use it to make the first manager. |
| `compact-rosters` | Counts stored days that equal the person's roster code (they are not exceptions) and changes nothing. Add `-Apply` to delete them in one transaction; each still shows the same code, from the roster. Add `-Test` for `nomad_test`. |
| `reset-test` | Empties `nomad_test`. Refuses any database whose name doesn't end in `_test`, so `nomad` is never touched.                                                                                                 |

If PowerShell refuses to run scripts, allow local scripts once for your user:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

To restore a backup into `nomad` (this replaces what's there):

```powershell
& "C:\Program Files\PostgreSQL\17\bin\pg_restore.exe" -h localhost -U nomad_app -d nomad --clean backend\database\backups\<file>.dump
```

## Tables

```
departments 1─* teams 1─* employees 1─* schedule_entries *─1 shift_codes
```

| Table              | Columns                                                                                                                                            | Notes                                                                                                                                                                                                                          |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `departments`      | `id`, `name`, `sort_order`, `archived_at`                                                                                                          | e.g. GEOLOGY. Name is unique among active departments; deleting one sets `archived_at`.                                                                                                                                        |
| `teams`            | `id`, `department_id`, `name`, `archived_at`                                                                                                       | Name is unique among the department's active teams; deleting one sets `archived_at`.                                                                                                                                           |
| `employees`        | `id`, `team_id`, `surname`, `given_name`, `register_no` (unique), `work_phone`, `roster`, `cycle_start`, `archived_at`, `created_at`, `updated_at` | `roster` is 14/14 (14 site, 14 rest) or 5/4 (35 site, 28 rest) with its `cycle_start`, or both empty. Removing someone sets `archived_at`; their past schedule stays and they can be restored. A register number stays theirs. |
| `shift_codes`      | `code` (key), `name_mn`, `name_en`, `color` (`#rrggbb`), `sort_order`                                                                              | Renaming a code updates the schedule too.                                                                                                                                                                                      |
| `schedule_entries` | `employee_id`, `work_date`, `code`, `updated_at`, `updated_by`                                                                                     | One row per filled cell; key is `(employee_id, work_date)`. An empty cell has no row, so any year works.                                                                                                                       |
| `schema_versions`  | `script`, `applied_at`                                                                                                                             | Made by the migrator: which `0*.sql` files have run.                                                                                                                                                                           |

Rules the database enforces: names can't be blank, colours must be `#rrggbb`, and a
code that a day still uses can't be deleted. People, teams and departments are never deleted, only
archived, so old schedules always point at real rows.

## Changing the tables

Add a new numbered file, for example `003_add_notes.sql`. Never edit a file that has
already run: the migrator skips it, so your change would never reach existing databases.
Files here are built into `Nomad.Api`, so rebuild the backend after adding one.
