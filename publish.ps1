# Builds Nomad for the server (see README, Deploy to the server):
#   frontend/publish  -> the IIS site on http://10.27.27.140:5175
#   backend/publish   -> the IIS site on http://10.27.27.140:5275
# The frontend build calls the API address in frontend/.env.production.
# Run from anywhere:  .\publish.ps1
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot

Write-Host 'Frontend: building into frontend/publish ...'
npm --prefix "$root/frontend" run build -- --outDir publish --emptyOutDir
if ($LASTEXITCODE -ne 0) { throw 'The frontend build failed.' }

# The address the built site calls, so a wrong build never reaches the server.
$api = (Get-Content "$root/frontend/.env.production" |
    Where-Object { $_ -match '^VITE_API_BASE_URL=' }) -replace '^VITE_API_BASE_URL=', ''
$built = Get-ChildItem "$root/frontend/publish/assets" -Filter *.js |
    Select-String -SimpleMatch $api -List
if (-not $api -or -not $built) { throw "The built site does not call the API at '$api'." }

Write-Host 'Backend: publishing into backend/publish ...'
# Start empty, so files from an older publish (or a local appsettings.Local.json) never linger.
if (Test-Path "$root/backend/publish") { Remove-Item "$root/backend/publish/*" -Recurse -Force }
dotnet publish "$root/backend/Nomad.Api.csproj" -c Release -o "$root/backend/publish"
if ($LASTEXITCODE -ne 0) { throw 'The backend publish failed.' }

foreach ($local in 'appsettings.Local.json', 'appsettings.Development.json', 'database.yaml') {
    if (Test-Path "$root/backend/publish/$local") {
        throw "backend/publish/$local is a local file: delete it, never copy it to the server."
    }
}

Write-Host ''
Write-Host "Done. The site calls the API at $api."
Write-Host 'Copy frontend/publish and backend/publish to the server (see README, Deploy to the server).'
