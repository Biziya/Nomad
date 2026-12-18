# Nomad database

Nomad keeps everything in PostgreSQL 17: the team, the shift codes and the schedule. This
folder holds the table scripts and `nomad-db.ps1`, one script for everything you do by hand.

There are two databases. `nomad` holds the real data. `nomad_test` is for tests only, so a test
can never touch real data. Run every command below from the repository root in PowerShell.

## Create the database

On a new PC, after installing PostgreSQL 17:

```powershell
.\backend\database\nomad-db.ps1 setup
```

It asks for the `postgres` admin password once. Then it creates the login `nomad_app` and both
databases, gives `nomad_app` a new random password, and writes that password to
`backend/appsettings.Local.json`. Both get the same password in one run, so they always match.
That file is git-ignored, so the password never reaches Git. Running `setup` again is safe; it
keeps your data. (Not run while writing this guide, because it changes the password.)

You don't create tables yourself. The API creates them the first time it starts.

If PowerShell refuses to run the script, allow local scripts for your user once:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

(Not run while writing this guide: this PC already allows local scripts.)

## Check that it works

```powershell
.\backend\database\nomad-db.ps1 status
```

It checks the Postgres service, logs in to both databases, lists the scripts that have run and
counts the rows in each table. It changes nothing.

## Back up

```powershell
.\backend\database\nomad-db.ps1 backup
```

The backup goes to `backend/database/backups/nomad-YYYY-MM-DD-HHmm.dump`. That folder is
git-ignored because it holds employee data.

## Restore a backup

Restoring replaces everything in `nomad` with the backup, so make a fresh backup first.
Then stop the API and run, with your file name:

```powershell
& "C:\Program Files\PostgreSQL\17\bin\pg_restore.exe" -h localhost -U nomad_app -d nomad --clean backend\database\backups\nomad-2026-12-18-1041.dump
```

It asks for the `nomad_app` password from `backend/appsettings.Local.json`. (Not run while
writing this guide, because it overwrites `nomad`.)

## Add a migration

To change the tables, add a new script with the next number and a short name, for example
`008_add_notes.sql`. Then restart the API: it runs every script it hasn't run yet, in name
order, each in its own transaction, and records the file name in `schema_versions`.

Never edit a script that has already run anywhere. The API only remembers the file name, so it
would skip your edited file, and the change would never reach a database that ran the old one.
Fix a mistake with a new script instead.

The scripts are built into the API, so a new one needs a rebuild; `dotnet watch` does that for
you.

## Give someone a role

Everyone who opens the app starts as a Guest, who can only look. Give a person a role with:

```powershell
.\backend\database\nomad-db.ps1 set-role 'DOMAIN\name' Manager
```

The roles are Guest, Developer and Manager. The change applies from their next request. See who has
signed in, and their roles:

```powershell
.\backend\database\nomad-db.ps1 users
```

Add `-Test` to either command to work on `nomad_test` instead.

## More details

**Other commands.** `shell` opens `psql` on `nomad` (add `-Test` for `nomad_test`; `\q` leaves).
`reset-test` empties `nomad_test` and refuses any database whose name doesn't end in `_test`.
Neither was run while writing this guide: one is interactive, and the other empties the test
database. `compact-rosters` counts stored days that equal the person's roster and changes
nothing; add `-Apply` to delete them. Each of those days still shows the same code, from the
roster.

**How the schedule is stored.** Each person can follow a roster (14/14 or 5/4) from a cycle
start, and the API works out every day from it. Only days that differ from the roster are stored
in `schedule_entries`, and a stored empty code means "left empty on purpose". That is why any
year works without setting it up first.

**Tables.**

```
departments 1─* teams 1─* employees 1─* schedule_entries *─1 shift_codes
```

`roster_periods` holds each person's roster history, and `app_users` holds accounts and roles.
People, teams and departments are archived rather than deleted, so old schedules always point at
real rows. The app does not use `change_log`; its rows are kept.
