# Nomad

Shift scheduler for field and office teams. One repository, three parts:

| Folder | What it is | Details |
| --- | --- | --- |
| `frontend/` | React + Vite app | [frontend/README.md](frontend/README.md) |
| `backend/` | ASP.NET Core API (`Nomad.Api`) and data layer (`Nomad.Data`, Dapper) | [backend/README.md](backend/README.md) |
| `database/` | PostgreSQL tables, seed data and one-time setup, as plain SQL | [backend/README.md#tables](backend/README.md#tables) |

Only `backend/src/Nomad.Data` talks to the database; the frontend talks only to the API.
Keep every source file under 350 lines.

## Run locally

```
dotnet run --project backend/src/Nomad.Api --launch-profile http
cd frontend; npm run dev
```

First time only: set up PostgreSQL as described in
[backend/README.md](backend/README.md#one-time-database-setup).
