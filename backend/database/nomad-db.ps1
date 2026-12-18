<#
.SYNOPSIS
  Nomad's local PostgreSQL in one script. Run it from the repository root:

    .\backend\database\nomad-db.ps1 setup        create the login and databases, set a new password everywhere
    .\backend\database\nomad-db.ps1 status       is Postgres up, can nomad_app log in, what is in the tables
    .\backend\database\nomad-db.ps1 shell        open psql on nomad (add -Test for nomad_test)
    .\backend\database\nomad-db.ps1 backup       save nomad to backend\database\backups\ (git-ignored)
    .\backend\database\nomad-db.ps1 reset-test   empty nomad_test; never touches nomad
    .\backend\database\nomad-db.ps1 users        who has signed in, and their role (add -Test for nomad_test)
    .\backend\database\nomad-db.ps1 set-role 'DOMAIN\name' Manager
                                         give an account a role: Guest, Developer or Manager
                                         (add -Test for nomad_test; the API must have started once)
    .\backend\database\nomad-db.ps1 compact-rosters
                                         count stored days that equal the person's roster (changes nothing);
                                         add -Apply to delete them, -Test for nomad_test

  The nomad_app password lives in backend\appsettings.Local.json
  (git-ignored). This script never prints it.
#>
param(
    [Parameter(Position = 0)]
    [ValidateSet('setup', 'status', 'shell', 'backup', 'reset-test', 'users', 'set-role', 'compact-rosters')]
    [string]$Command = 'status',
    [Parameter(Position = 1)]
    [string]$Account,
    [Parameter(Position = 2)]
    [ValidateSet('Guest', 'Developer', 'Manager')]
    [string]$Role,
    [switch]$Test,
    [switch]$Apply
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path $PSScriptRoot -Parent
$SettingsFile = Join-Path $Root 'appsettings.Local.json'
$Databases = @('nomad', 'nomad_test')
$Tables = @('departments', 'teams', 'employees', 'shift_codes', 'schedule_entries')

function Find-Tool([string]$Name) {
    $found = Get-Command "$Name.exe" -ErrorAction SilentlyContinue
    if ($found) { return $found.Source }
    $installed = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\$Name.exe" -ErrorAction SilentlyContinue |
        Sort-Object { [int]($_.Directory.Parent.Name -replace '\D', '') } -Descending | Select-Object -First 1
    if ($installed) { return $installed.FullName }
    throw "Can't find $Name.exe. Install PostgreSQL, or add its bin folder to PATH."
}

function Get-Plain([Security.SecureString]$Secure) {
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Secure)
    try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}

function New-Password {
    $chars = [char[]]'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
    $bytes = New-Object byte[] 32
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    -join ($bytes | ForEach-Object { $chars[$_ % $chars.Length] })
}

# Runs psql with the password only in this process's environment, never on the command line.
function Invoke-Psql([string]$User, [string]$Password, [string]$Database, [string[]]$Arguments, [string]$Sql) {
    $env:PGPASSWORD = $Password
    $env:PGCONNECT_TIMEOUT = '5'
    try {
        $base = @('-h', $script:Server, '-p', $script:Port, '-U', $User, '-d', $Database, '-X', '-q', '-v', 'ON_ERROR_STOP=1')
        if ($Sql) { $Sql | & $script:Psql @base @Arguments }
        else { & $script:Psql @base @Arguments }
        if ($LASTEXITCODE -ne 0) { throw "psql stopped with exit code $LASTEXITCODE (user $User, database $Database)." }
    } finally {
        Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
    }
}

function Read-Settings {
    if (-not (Test-Path $SettingsFile)) { throw "No $SettingsFile yet. Run: .\backend\database\nomad-db.ps1 setup" }
    $strings = (Get-Content $SettingsFile -Raw | ConvertFrom-Json).ConnectionStrings
    $result = @{}
    foreach ($key in 'Nomad', 'NomadTest') {
        $text = $strings.$key
        if (-not $text -or $text -match '<password>') { throw "$key in appsettings.Local.json has no password yet. Run: .\backend\database\nomad-db.ps1 setup" }
        $part = @{}
        foreach ($m in [regex]::Matches($text, "(\w+)=('(?:[^']|'')*'|[^;]*)")) {
            $value = $m.Groups[2].Value
            if ($value.StartsWith("'")) { $value = $value.Substring(1, $value.Length - 2).Replace("''", "'") }
            $part[$m.Groups[1].Value] = $value
        }
        $result[$key] = $part
    }
    $result
}

function Write-Settings([string]$Password) {
    $settings = @{
        ConnectionStrings = [ordered]@{
            Nomad     = "Host=$Server;Port=$Port;Database=nomad;Username=nomad_app;Password=$Password"
            NomadTest = "Host=$Server;Port=$Port;Database=nomad_test;Username=nomad_app;Password=$Password"
        }
    }
    $json = $settings | ConvertTo-Json -Depth 3
    [IO.File]::WriteAllText($SettingsFile, $json, (New-Object Text.UTF8Encoding $false))
}

function Show-Service {
    $service = Get-Service 'postgresql*' -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $service) { Write-Host 'Postgres service: not found (it may run another way)' -ForegroundColor Yellow }
    elseif ($service.Status -ne 'Running') { throw "Postgres service $($service.Name) is $($service.Status). Start it in Services, then try again." }
    else { Write-Host "Postgres service: $($service.Name) is running" -ForegroundColor Green }
}

function Invoke-Setup {
    Show-Service
    $admin = Get-Plain (Read-Host 'Password for the postgres admin user' -AsSecureString)
    $password = New-Password
    $sql = @"
SELECT 'CREATE ROLE nomad_app LOGIN' WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nomad_app')\gexec
ALTER ROLE nomad_app LOGIN NOSUPERUSER PASSWORD '$password';
SELECT format('CREATE DATABASE %I OWNER nomad_app TEMPLATE template0 ENCODING ''UTF8''', d)
  FROM unnest(ARRAY['nomad', 'nomad_test']) AS d
 WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = d)\gexec
ALTER DATABASE nomad OWNER TO nomad_app;
ALTER DATABASE nomad_test OWNER TO nomad_app;
REVOKE ALL ON DATABASE nomad, nomad_test FROM PUBLIC;
"@
    Invoke-Psql 'postgres' $admin 'postgres' @() $sql
    Write-Host 'Login nomad_app and databases nomad, nomad_test: ready' -ForegroundColor Green

    Write-Settings $password
    Write-Host "New password saved to $SettingsFile" -ForegroundColor Green

    foreach ($db in $Databases) {
        Invoke-Psql 'nomad_app' $password $db @('-tAc', 'SELECT 1') | Out-Null
        Write-Host "nomad_app can log in to $db" -ForegroundColor Green
    }
    Write-Host 'Done. Start the API and it creates the tables.'
}

function Invoke-Status {
    Show-Service
    $settings = Read-Settings
    foreach ($key in 'Nomad', 'NomadTest') {
        $s = $settings[$key]
        $db = $s['Database']
        try { Invoke-Psql $s['Username'] $s['Password'] $db @('-tAc', 'SELECT 1') | Out-Null }
        catch { Write-Host "$db : nomad_app can't log in. Run: .\backend\database\nomad-db.ps1 setup" -ForegroundColor Red; continue }
        Write-Host "`n$db : nomad_app logs in" -ForegroundColor Green
        $check = "SELECT to_regclass('schema_versions') IS NOT NULL"
        $hasTables = (Invoke-Psql $s['Username'] $s['Password'] $db @('-tAc', $check)) -eq 't'
        if (-not $hasTables) { Write-Host '  No tables yet; the API creates them on start.'; continue }
        $versions = Invoke-Psql $s['Username'] $s['Password'] $db @('-tAc', "SELECT script || '  ' || to_char(applied_at, 'YYYY-MM-DD HH24:MI') FROM schema_versions ORDER BY script")
        foreach ($v in $versions) { Write-Host "  migration $v" }
        $counts = ($Tables | ForEach-Object { "SELECT '$_' AS name, count(*) FROM $_" }) -join ' UNION ALL '
        $rows = Invoke-Psql $s['Username'] $s['Password'] $db @('-tAF', ' ', '-c', $counts)
        foreach ($r in $rows) { $name, $n = $r -split ' '; Write-Host ('  {0,-17} {1,6} rows' -f $name, $n) }
    }
}

function Get-Target {
    (Read-Settings)[$(if ($Test) { 'NomadTest' } else { 'Nomad' })]
}

function Invoke-Shell {
    $s = Get-Target
    Write-Host "psql on $($s['Database']) as $($s['Username']). Type \dt for tables, \q to leave."
    Invoke-Psql $s['Username'] $s['Password'] $s['Database'] @()
}

function Invoke-Backup {
    $s = (Read-Settings)['Nomad']
    $folder = Join-Path $PSScriptRoot 'backups'
    New-Item -ItemType Directory -Force $folder | Out-Null
    $file = Join-Path $folder ("nomad-{0:yyyy-MM-dd-HHmm}.dump" -f (Get-Date))
    $env:PGPASSWORD = $s['Password']
    try {
        & (Find-Tool 'pg_dump') -h $Server -p $Port -U $s['Username'] -d $s['Database'] -Fc -f $file
        if ($LASTEXITCODE -ne 0) { throw "pg_dump stopped with exit code $LASTEXITCODE." }
    } finally { Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue }
    Write-Host "Saved $file" -ForegroundColor Green
}

function Invoke-ResetTest {
    $s = (Read-Settings)['NomadTest']
    if (-not $s['Database'].EndsWith('_test')) { throw "Refusing: $($s['Database']) doesn't end in _test." }
    Invoke-Psql $s['Username'] $s['Password'] $s['Database'] @() 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;'
    Write-Host "$($s['Database']) is empty. Tests and the API recreate the tables." -ForegroundColor Green
}

function Invoke-Users {
    $s = Get-Target
    Write-Host "Accounts in $($s['Database']):"
    Invoke-Psql $s['Username'] $s['Password'] $s['Database'] @('-c',
        "SELECT account, role, to_char(last_seen, 'YYYY-MM-DD HH24:MI') AS last_seen FROM app_users ORDER BY lower(account)")
}

# The account and role reach psql as variables, never pasted into the SQL text.
function Invoke-SetRole {
    if (-not $Account -or -not $Role) {
        throw "Usage: .\backend\database\nomad-db.ps1 set-role 'DOMAIN\name' Manager   (Guest, Developer or Manager)"
    }
    $s = Get-Target
    $sql = @"
INSERT INTO app_users (account, display_name, role)
VALUES (:'account', regexp_replace(:'account', '^.*\\', ''), :'role')
ON CONFLICT ((lower(account))) DO UPDATE SET role = EXCLUDED.role;
"@
    Invoke-Psql $s['Username'] $s['Password'] $s['Database'] @('-v', "account=$Account", '-v', "role=$Role") $sql
    Write-Host "$Account is now $Role in $($s['Database']). It applies on their next request." -ForegroundColor Green
}

# Stored days that equal the roster's code are not exceptions: the schedule
# shows the same without them. Counts first; -Apply deletes them in one transaction.
function Invoke-CompactRosters {
    $s = Get-Target
    $redundant = @"
FROM schedule_entries s
JOIN employees e ON e.id = s.employee_id
WHERE coalesce(s.code, '') = coalesce(nomad_roster_code(s.employee_id, s.work_date), '')
"@
    $count = @"
SELECT (SELECT count(*) FROM schedule_entries) AS stored_days,
       count(*) AS equal_to_roster,
       count(DISTINCT s.employee_id) AS people
$redundant;
"@
    Write-Host "In $($s['Database']):"
    Invoke-Psql $s['Username'] $s['Password'] $s['Database'] @('-c', $count)
    if (-not $Apply) {
        Write-Host 'Nothing was changed. Add -Apply to delete the days counted in equal_to_roster.' -ForegroundColor Yellow
        return
    }
    $delete = @"
BEGIN;
DELETE FROM schedule_entries t USING (SELECT s.employee_id, s.work_date $redundant) r
 WHERE t.employee_id = r.employee_id AND t.work_date = r.work_date;
COMMIT;
"@
    Invoke-Psql $s['Username'] $s['Password'] $s['Database'] @() $delete
    Write-Host 'Deleted. Each of those days still shows the same code, now from the roster.' -ForegroundColor Green
    Invoke-Psql $s['Username'] $s['Password'] $s['Database'] @('-c', $count)
}

$Psql = Find-Tool 'psql'
$Server = 'localhost'
$Port = '5432'
if ($Command -ne 'setup' -and (Test-Path $SettingsFile)) {
    try {
        $first = (Read-Settings)['Nomad']
        if ($first['Host']) { $Server = $first['Host'] }
        if ($first['Port']) { $Port = $first['Port'] }
    } catch { }
}

switch ($Command) {
    'setup' { Invoke-Setup }
    'status' { Invoke-Status }
    'shell' { Invoke-Shell }
    'backup' { Invoke-Backup }
    'reset-test' { Invoke-ResetTest }
    'users' { Invoke-Users }
    'set-role' { Invoke-SetRole }
    'compact-rosters' { Invoke-CompactRosters }
}
