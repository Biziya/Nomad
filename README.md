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

Open http://localhost:5173.

### Access and roles

On a server, who may use Nomad, and with which role, comes from AD groups (Windows sign-in):
Manager, Developer, or Guest (read only); anyone else sees an access-denied page. Ask IT to be
added to a group.

On your own PC, `appsettings.Local.json` copied from the example turns on the **local developer
sign-in**: in Development, requests from this PC only are signed in as Local Developer with full
Developer rights; the user card at the top right says "Local Developer". Set `Auth:DevAuthRole` to `Manager`,
`Guest` or `None` to test other roles. Without it you sign in with Windows, and the group check is
off locally, so you are a Guest. `GET /api/me` says which mode you are in (`authMode`). The API
refuses to start if the bypass is set anywhere but Development. The group table, server settings
and details are in [backend/Auth/README.md](backend/Auth/README.md).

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

## Deploy to the server

The server runs two IIS sites: the website on **http://10.27.27.140:5175** and the API on
**http://10.27.27.140:5275**. Locally nothing changes: `npm run dev` still sends `/api` to
`localhost:5240`.

**Build.** From this folder:

```powershell
.\publish.ps1
```

It builds `frontend/publish` and `backend/publish`. The frontend build calls the API address in
`frontend/.env.production` (`VITE_API_BASE_URL`), and the script stops if the built site doesn't
contain it. To move the API, change that line and the API's `Cors:AllowedOrigins`, then build again.
Local settings files (`appsettings.Local.json`, `appsettings.Development.json`) are never published.

**First time on the server:**

1. Install the .NET 10 Hosting Bundle, then restart IIS.
2. Make the API site: port 5275, the folder you copied `backend/publish` into, an app pool with
   **No Managed Code**. Under Authentication turn on **Windows Authentication** and keep
   **Anonymous Authentication** on: the API asks for the Windows sign-in itself, and the browser's
   CORS pre-check comes without one.
3. Next to `Nomad.Api.dll`, create `appsettings.Local.json` for the server. A new publish never
   overwrites it, and it never goes into git:

   ```json
   {
     "ConnectionStrings": { "Nomad": "Host=<db host>;Database=nomad;Username=nomad_app;Password=<password>" },
     "Auth": { "DevAuthBypass": false }
   }
   ```

   The AD groups come from `appsettings.json` (`BDOM\Nomad_Users`, `BDOM\Nomad_Developers`,
   `BDOM\Nomad_Managers`); add an `Auth` list here to use others. The API makes or updates the
   tables itself when it starts.
4. Make the website site: port 5175, the folder you copied `frontend/publish` into. It only serves
   files; its `web.config` makes browsers pick up a new build straight away.
5. Open ports 5175 and 5275 in the Windows firewall.
6. Check: http://10.27.27.140:5275/api/health answers 204 (503 means the database is not reachable),
   then http://10.27.27.140:5175 loads and shows your name.

**Each update:** run `.\publish.ps1`, put an `app_offline.htm` file in the API folder (IIS then
stops the API and frees its files), copy `backend/publish` over it except `appsettings.Local.json`,
delete `app_offline.htm`, then replace the website folder with `frontend/publish`.

**If it doesn't work:** "The API did not answer" with the health check fine usually means
`Cors:AllowedOrigins` doesn't match the site's address exactly. A 500.30 page means the API
didn't start: set `stdoutLogEnabled="true"` in its `web.config` and read `logs\`.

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
