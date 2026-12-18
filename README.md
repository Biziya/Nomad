# Nomad

Shift scheduler for field and office teams. One repository, two parts:

```
Nomad/
├── frontend/   React + Vite app the user sees           → frontend/README.md
├── backend/    ASP.NET Core API, data layer and database/ → backend/README.md
└── docs/       reviews and notes
```

```
browser ──► frontend ──/api/*──► backend (Endpoints → Data) ──SQL──► PostgreSQL
```

Only `backend/Data` talks to the database; the frontend talks only to the API.
Each part's README has its folder tree and what every file does:
[frontend](frontend/README.md), [backend](backend/README.md), [database](backend/database/README.md).
Keep every source file under 350 lines.

## First time on a new PC

Needs PostgreSQL 17, the .NET 10 SDK and Node 24. From this folder in PowerShell:

```powershell
.\backend\database\nomad-db.ps1 setup
```

```powershell
cd frontend; npm ci
```

## Run

In one PowerShell window:

```powershell
cd backend; dotnet watch
```

In a second one:

```powershell
cd frontend; npm run dev
```

The API creates the tables on its first start. Check the database any time with
`.\backend\database\nomad-db.ps1 status`.
