# Nomad

Nomad plans who works where, day by day, for field and office teams. It replaces a shared Excel
roster with one schedule that everyone sees the same way, where each change is checked and saved
once.

<!-- Screenshot: the schedule page. Save one as docs/schedule.png and show it here with
![The Nomad schedule](docs/schedule.png) -->

## Quick start

You need PostgreSQL 17, the .NET 10 SDK and Node 24. Open PowerShell in this folder.

**1. Database** (once per PC). This creates the databases and saves their password locally:

```powershell
.\backend\database\nomad-db.ps1 setup
```

**2. Backend.** In one PowerShell window:

```powershell
cd backend
```

```powershell
dotnet watch
```

Leave it running. The first start creates the tables.

**3. Frontend.** In a second window:

```powershell
cd frontend
```

```powershell
npm ci
```

```powershell
npm run dev
```

Open http://localhost:5173. You sign in with your Windows account. Who may use Nomad, and with
which role, comes from AD groups; on your PC the check is off and you are a Guest, who can only
look. To edit locally, copy the `Auth` block from `backend/appsettings.Local.example.json` into
`backend/appsettings.Local.json` and restart the backend. See
[backend/Auth/README.md](backend/Auth/README.md).

## How it fits together

```
browser ──► frontend ──/api/*──► backend ──SQL──► PostgreSQL
```

The frontend only talks to the API, and only the backend talks to the database. That way every
save is checked in one place, whoever sends it.

## Folders

- [`frontend/`](frontend/README.md): the app people use.
- [`backend/`](backend/README.md): the API.
- [`backend/database/`](backend/database/README.md): table scripts, backups and the database helper script.
- `docs/`: notes; `docs/archive/` holds old reviews.

## Before you open a pull request

Run these from this folder. They are what a reviewer will run too.

```powershell
npm --prefix frontend run check
```

```powershell
dotnet build backend
```

```powershell
dotnet test backend/tests/Nomad.Tests
```

Keep every source file under 350 lines, so each one stays readable on its own. Never commit
`appsettings.Local.json` or anything in `backend/database/backups/`: they hold the database
password and employee data.
