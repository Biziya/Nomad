# Access and roles

## In short

- Windows tells the API who you are. The browser signs in by itself on every request (Negotiate:
  Kerberos, or NTLM). Nomad has no password, token, cookie or session of its own.
- AD groups decide whether you may use Nomad, and with which role.
- The backend enforces it. A request with no Windows sign-in gets `401`. A signed-in user outside
  the groups gets `403` on every data route.
- The frontend only chooses what to show: the app, or a warning window that names your account.
  `GET /api/me` answers even a refused user, with `isAuthorized: false`.
- The model is copied from Acquire Offline Logging, so both apps behave the same.
- On a developer's own PC, the local developer sign-in can stand in for Windows and the groups
  (see below). It never runs on a server.

## Groups and roles

| You are in | Role | May use Nomad |
| --- | --- | --- |
| a Manager group | Manager: reads, edits shifts, people and imports | yes |
| a Developer group (and no Manager group) | Developer: reads and edits shifts | yes |
| only the access group | Guest: reads only | yes |
| none of them | none | no: warning window, `403` on data |

Manager wins when you are in both. A Developer or Manager group also lets you in, without the
access group. Guest has no group of its own.

The role is worked out from the groups on every request (`RoleClaims`). It is never read from the
database. `app_users` keeps only the name and `last_seen`; its `role` column is no longer read.

## Temporary: open to everyone

Until the AD groups can be created, `appsettings.json` uses Windows' built-in
**Authenticated Users** group, SID `S-1-5-11`, as the access, Developer and Manager group:

```json
"Auth": {
  "AccessGroups":    [ "S-1-5-11" ],
  "DeveloperGroups": [ "S-1-5-11" ],
  "ManagerGroups":   [ "S-1-5-11" ]
}
```

- Everyone signed in to Windows gets in as **Manager** (Manager wins over Developer), so they can edit shifts, people, imports and the schedule order. The role switch on the site can still preview the Developer or Guest view.
- Windows sign-in still runs, so saves still record the account (`BDOM\name`). People with no
  Windows sign-in still get `401`.
- The server checks the real role, so everyone can save everything, whichever view they preview.

To go back once the groups exist:
1. Ask IT to create the groups in AD (security groups, Global scope) and add the people.
2. Put the three names back, as shown in Settings below, and remove the `//Auth` note.
3. Run `.\publish.ps1`, copy `appsettings.json` to the server, and recycle the app pool.

## Settings

In `appsettings.json`, once the AD groups exist:

```json
"Auth": {
  "AccessGroups":    [ "BDOM\\Nomad_Users" ],
  "DeveloperGroups": [ "BDOM\\Nomad_Developers" ],
  "ManagerGroups":   [ "BDOM\\Nomad_Managers" ]
}
```

These names are placeholders until IT gives the real ones. Ask IT (the AD administrators) to be
added to a group.

- A group can also be written as its SID, e.g. `S-1-5-21-…-1104`, so renaming it in AD doesn't
  break access. A SID is matched against the group SIDs in the Windows sign-in, never looked up as
  a name. Find it with `Get-ADGroup Nomad_Users | Select SID`.
- Nested groups work with no extra setting: the Windows sign-in already lists every group a
  user is in, directly or through another group.

- A domain group is written `BDOM\\Group`. A local group on the API server is written `.\\Group`,
  and `.` becomes the server's name. JSON doubles the backslash.
- An empty `AccessGroups` turns the access check off: everyone signed in to Windows gets in, as a
  Guest unless a Developer or Manager group says otherwise.
- `appsettings.Development.json` blanks each list with `[ "" ]`, so the check is off on a
  developer's PC. Use a blank entry, not `[]`: .NET merges arrays by position, so `[]` would keep
  the base file's groups. Add one `""` for each group in the base file.
- To turn it on locally, copy the `Auth` block from `appsettings.Local.example.json` into your
  `appsettings.Local.json`. The example lets everyone on the PC in (`BUILTIN\\Users`) as a
  Developer.
- On IIS, use environment variables: `Auth__AccessGroups__0`, `Auth__DeveloperGroups__0`,
  `Auth__ManagerGroups__0`, then `__1` and so on. Keep both **Windows Authentication** and
  **Anonymous Authentication** on: the API decides which routes need a sign-in.
- At start the API logs the groups. An empty `AccessGroups` is a warning in Development and an
  error anywhere else.

## Local developer sign-in

On your own PC you can use Nomad without Windows sign-in or AD groups, as **Local Developer**.
It is on only when **all** of these hold:

1. `ASPNETCORE_ENVIRONMENT` is `Development` (what `dotnet run` and `dotnet watch` use).
2. `Auth:DevAuthBypass` is `true`. It is `false` in every committed settings file; set it in
   your git-ignored `appsettings.Local.json` (the example file already does).
3. The request comes from this PC: the connection's own address is `127.0.0.1` or `::1`. Headers
   like `Host` or `X-Forwarded-For` can never turn it on. They can only turn it off: the Vite dev
   server sends `X-Forwarded-For` with the browser's address, so another PC reaching Vite (`npm
   run dev -- --host`) still gets the normal Windows sign-in.

```json
"Auth": {
  "DevAuthBypass": true,
  "DevAuthRole": "Developer"
}
```

- **What you get.** The name "Local Developer", your own `PC\user` account (so saves still
  record who made them) and the role from `Auth:DevAuthRole`. It goes through the same policies as
  everyone else (`Members`, `Editors`); only the group lookup is skipped.
- **Switch roles.** Set `Auth:DevAuthRole` to `Developer` (the default), `Manager`, `Guest` or
  `None` (no role: the access-denied page), and restart the API. On the command line:
  `dotnet run -- --Auth:DevAuthRole=Guest`, or `$env:Auth__DevAuthRole = "Guest"`. Any other
  value stops the API at startup. A Developer can also preview other roles' screens in the user
  card, but that changes only the screen.
- **How you can tell.** The user card at the top right says "Local Developer"; there is no banner.
- **Startup log.** "DEV AUTH BYPASS ENABLED — do not use outside local development."
- **Safety.** With `DevAuthBypass` true and any environment other than `Development` (Staging,
  Production, Testing), the API **refuses to start** and says why. `DevBypassTests` and
  `DevBypassApiTests` fail the build if that ever changes.
- **Turn it off** to test the real Windows sign-in: `"DevAuthBypass": false`, then the rest of this
  page applies as on the server.

## Which mode is the server in?

- `GET /api/me` answers `authMode`: `local-dev` (the local developer sign-in), `ad-groups`
  (Windows sign-in, AD groups checked) or `open` (Windows sign-in, `AccessGroups` empty).
- The startup log names the groups, warns or errs when `AccessGroups` is empty, and warns when
  the bypass is on.
- On a server, `ASPNETCORE_ENVIRONMENT` must be `Staging` or `Production` (unset means
  Production). Never set `Auth__DevAuthBypass` there.

| Setting | Developer PC | Staging / Production (IIS) |
| --- | --- | --- |
| `ASPNETCORE_ENVIRONMENT` | `Development` | `Staging` or `Production` |
| `Auth:DevAuthBypass` | `true` in `appsettings.Local.json` | never set (false) |
| `Auth:DevAuthRole` | optional, default `Developer` | not used |
| `Auth:AccessGroups`, `DeveloperGroups`, `ManagerGroups` | blank (or copy from the example) | the real groups, as `Auth__AccessGroups__0` … |

## Decision table

| Request | AccessGroups empty | Groups set |
| --- | --- | --- |
| `/api/health`, anonymous | 204 | 204 |
| `/api/me`, anonymous | 401 | 401 |
| `/api/me`, signed in | 200, `isAuthorized` true | 200, `isAuthorized` = member |
| read route, anonymous | 401 | 401 |
| read route, member (any role) | 200 | 200 |
| read route, non-member | 200 (Guest) | 403 |
| write route, Guest | 403 | 403 |
| write route, Developer or Manager group | 200 | 200 |
| write route, non-member | 403 | 403 |

`AccessTests` checks every row, in both columns.

## Flow

**One request.**

1. Windows handshake. The browser calls the API, gets `401` with `WWW-Authenticate: Negotiate`,
   signs in with Kerberos or NTLM and sends the request again. NTLM signs in a connection, so the
   Vite dev proxy keeps one API connection per browser connection (`vite.config.ts`).
2. Role. `RoleClaims` adds `nomad:role` (Manager, Developer or Guest) and `nomad:name`. A
   non-member gets no role. The claim is not `ClaimTypes.Role`, so `IsInRole` keeps meaning AD
   groups only.
3. Group check. `AuthGroups.IsMember` is the one access check: in an access, Developer or Manager
   group, or the check is off. It uses `AllowedGroupAccess`, copied from Acquire. A group Windows
   can't resolve counts as "not a member", never a 500.
4. Response. The fallback policy (every route without its own) needs a member. The `Editors`
   policy (every `POST`) needs a member who is a Developer or Manager. It repeats the member check,
   because an endpoint with its own policy skips the fallback. `/api/me` needs only a sign-in, and
   it records members in `app_users`, once per call.

**The frontend gate.**

1. On start, the app calls `GET /api/me` with credentials. It keeps the answer in one shared store
   that the gate, the user card and the role logic all read.
2. `isAuthorized` true: the app opens. False: the warning window opens, with the account, the
   group to ask for and **Check again**. It shows no sidebar and makes no data calls.
3. No answer (offline, `401`, `5xx`): the last saved answer decides (`localStorage`
   `nomad.access`). With no saved answer, a status screen with **Check again**. The saved answer
   only picks the screen; every data call is still checked by the backend.
4. The app asks again every 10 s while unverified, and every 60 s after an answer, so group
   changes show up without a reload.
5. A Developer can preview the Guest or Manager screen in development builds. It changes only the
   screen; the server still uses the real role.

## Operations

- **Add someone.** Ask IT to add them to the access group (read only), or to the Developer or
  Manager group. They must sign out of Windows and back in, because group membership is read when
  they sign in. Then they press **Check again**.
- **Remove someone.** Take them out of the groups. It applies once their Windows sign-in renews:
  Windows reads groups into the Kerberos ticket, which normally lasts up to 10 hours. To make it
  apply at once, the user signs out of Windows and back in, or runs `klist purge`. Nomad has no
  LDAP lookup of its own, so it can't be faster than that.
- **Sign-in log.** The API logs each account's sign-in with the groups it matched and the role
  it got, or that it was refused. Windows signs people in on every request, so each account is
  logged at most once per 15 minutes, or again when its answer changes. Tokens and passwords are
  never logged.
- **See who has used Nomad.** `.\backend\database\nomad-db.ps1 users` lists accounts and when
  they were last seen. Roles are not stored there.

## Troubleshooting

| What you see | Why | What to do |
| --- | --- | --- |
| Warning window right after being added | The Windows sign-in still has the old groups | Sign out of Windows and back in, then Check again |
| Everyone is refused | A group name is wrong, or a placeholder is still set | Look for "could not be resolved" in the API log and fix the name |
| Everyone gets in | `AccessGroups` is empty | The start-up log says so; set the groups |
| Everyone is Guest | Developer and Manager groups are empty or wrong | Set `Auth:DeveloperGroups` / `Auth:ManagerGroups` |
| "Can't verify your Windows account" | The API can't be reached, or Windows sign-in failed | Check the API runs; on IIS check Windows Authentication is on |
| A browser asks for a password | The site isn't in the Local intranet zone | Add it there, or use the server's short name |

## Testing

- `dotnet test tests/Nomad.Tests` runs `AllowedGroupAccessTests`, `RoleTests`, `AccessTests`,
  `SignInLogTests` (SIDs, the sign-in log), `DevBypassTests` (startup guard, loopback only,
  headers only refuse) and `DevBypassApiTests` (the API in Development with the bypass on).
  `TestApi.As(account, groups)` sends `X-Test-User` and `X-Test-Groups`; each group becomes a role
  claim, as with a Windows sign-in. The group lists are given to `TestApi`, never read from the
  settings files.
- TestServer can't run Negotiate, so check the `WWW-Authenticate: Negotiate` header live with
  `curl -i http://localhost:5240/api/roster`.
- `npm run check` in `frontend/` runs `tests/access.test.mjs`: member, non-member, offline with
  and without a saved answer, Check again, credentials and a missing `isAuthorized`.
- Live, as in Acquire: the launch profiles `backend-group-member` (`BUILTIN\Users`) and
  `backend-not-member` (`BUILTIN\Backup Operators`) in `.claude/launch.json`.
