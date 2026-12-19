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

## Settings

In `appsettings.json`:

```json
"Auth": {
  "AccessGroups":    [ "BDOM\\Nomad_Users" ],
  "DeveloperGroups": [ "BDOM\\Nomad_Developers" ],
  "ManagerGroups":   [ "BDOM\\Nomad_Managers" ]
}
```

These names are placeholders until IT gives the real ones.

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
- **Remove someone.** Take them out of the groups. It applies once their Windows sign-in renews
  (at the latest their next sign-in).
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

- `dotnet test tests/Nomad.Tests` runs `AllowedGroupAccessTests`, `RoleTests` and `AccessTests`.
  `TestApi.As(account, groups)` sends `X-Test-User` and `X-Test-Groups`; each group becomes a role
  claim, as with a Windows sign-in. The group lists are given to `TestApi`, never read from the
  settings files.
- TestServer can't run Negotiate, so check the `WWW-Authenticate: Negotiate` header live with
  `curl -i http://localhost:5240/api/roster`.
- `npm run check` in `frontend/` runs `tests/access.test.mjs`: member, non-member, offline with
  and without a saved answer, Check again, credentials and a missing `isAuthorized`.
- Live, as in Acquire: the launch profiles `backend-group-member` (`BUILTIN\Users`) and
  `backend-not-member` (`BUILTIN\Backup Operators`) in `.claude/launch.json`.
