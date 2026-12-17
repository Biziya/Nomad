# Writes src/Nomad.Api/appsettings.Local.json (git-ignored) with the
# nomad_app password, asked for with hidden typing. Run from anywhere:
#   & C:\path\to\Nomad-backend\tools\set-db-password.ps1

$target = Join-Path $PSScriptRoot '..\src\Nomad.Api\appsettings.Local.json'
$secure = Read-Host 'nomad_app password' -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
    $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
}
if ([string]::IsNullOrEmpty($plain)) { Write-Error 'No password typed; nothing saved.'; exit 1 }

# Single-quote the value so ; or = in the password can't break the string.
$quoted = "'" + $plain.Replace("'", "''") + "'"
$settings = @{
    ConnectionStrings = [ordered]@{
        Nomad     = "Host=localhost;Database=nomad;Username=nomad_app;Password=$quoted"
        NomadTest = "Host=localhost;Database=nomad_test;Username=nomad_app;Password=$quoted"
    }
}
$json = $settings | ConvertTo-Json -Depth 3
[IO.File]::WriteAllText([IO.Path]::GetFullPath($target), $json, [Text.UTF8Encoding]::new($false))
Write-Host "Saved $([IO.Path]::GetFullPath($target))" -ForegroundColor Green
