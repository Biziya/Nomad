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

## Create the database on the server

The server's PostgreSQL (10.27.27.140:5432) holds two empty databases: `TeamPlaning` for the
website and `TeamPlaningDev` for `dotnet watch` on your PC. You don't write `CREATE TABLE`: the
API runs every script in this folder the first time it starts on an empty database. You do these
steps yourself, in pgAdmin on the server.

1. **Let your PC reach it** (only needed for `TeamPlaningDev` from your PC). In
   `postgresql.conf` set `listen_addresses = '*'`; in `pg_hba.conf` add
   `host  all  all  10.27.27.0/24  scram-sha-256`; restart the PostgreSQL service; open port 5432
   in the server's Windows firewall.
2. **Make the app's own login**, so the API never uses the `postgres` admin. In the Query Tool on
   the `postgres` database, with a new password of your own:

   ```sql
   CREATE ROLE teamplanning_app LOGIN PASSWORD '<a new strong password>';
   ALTER DATABASE "TeamPlaning"    OWNER TO teamplanning_app;
   ALTER DATABASE "TeamPlaningDev" OWNER TO teamplanning_app;
   ```

   Then in the Query Tool on each of the two databases:

   ```sql
   ALTER SCHEMA public OWNER TO teamplanning_app;
   ```

   Keep the double quotes: the names have capital letters, and Postgres needs them exactly.
3. **Write the connection strings.** Copy `backend/database.example.yaml` to `database.yaml`
   and put the `teamplanning_app` password in both lines, inside the single quotes. On your PC it
   goes in `backend/`; on the server, next to `Nomad.Api.dll`. It is git-ignored and never
   published.
4. **Start the API once for each database.** `dotnet watch` on your PC fills `TeamPlaningDev`;
   the IIS site on the server fills `TeamPlaning`. The log shows
   `Database: TeamPlaningDev on 10.27.27.140:5432 as teamplanning_app`, then
   `Database ready; applied 10 new script(s): 001_create_tables.sql, ...`.
5. **Check.** In pgAdmin, Schemas > public > Tables lists `departments`, `teams`, `employees`,
   `shift_codes`, `schedule_entries`, `schema_versions` and the rest;
   `SELECT * FROM schema_versions;` gives one row per script; and
   http://10.27.27.140:5275/api/health answers 204.

**Your existing data** (optional): to start `TeamPlaning` with what is in your local `nomad`,
make a backup (`nomad-db.ps1 backup`), then, **before** step 4 for that database, while it is
still empty:

```powershell
& "C:\Program Files\PostgreSQL\17\bin\pg_restore.exe" -h 10.27.27.140 -U teamplanning_app -d TeamPlaning --no-owner backend\database\backups\nomad-YYYY-MM-DD-HHmm.dump
```

It asks for the `teamplanning_app` password. The API then finds every script already recorded
in `schema_versions` and applies none.

**A new table later:** add a script, as in [Add a migration](#add-a-migration). `dotnet watch`
adds it to `TeamPlaningDev`; after `.\publish.ps1` and the update on the server, the API adds it to
`TeamPlaning` when it starts.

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

## Roles

Roles (Guest, Developer, Manager) and who may use Nomad come from AD groups, not from this
database: see [../Auth/README.md](../Auth/README.md). The old `set-role` command is gone. See who
has used Nomad, and when they were last seen:

```powershell
.\backend\database\nomad-db.ps1 users
```

Add `-Test` to work on `nomad_test` instead.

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

`roster_periods` holds each person's roster history, and `app_users` holds accounts, names and
`last_seen` (its `role` column is no longer read).
People, teams and departments are archived rather than deleted, so old schedules always point at
real rows. The app does not use `change_log`; its rows are kept.
