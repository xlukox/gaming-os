# Closes the running Gaming OS, rebuilds UI + host (Release) and starts it again.
# The desktop shortcut "Gaming OS" points at the Release exe, so it always shows the latest build.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

Get-Process GamingOS -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 1

Push-Location (Join-Path $root 'src/ui')
try { npm run build; if ($LASTEXITCODE -ne 0) { throw 'UI build failed' } } finally { Pop-Location }

dotnet build (Join-Path $root 'src/host/GamingOS.Host') -c Release
if ($LASTEXITCODE -ne 0) { throw 'Host build failed' }

$exe = Join-Path $root 'src/host/GamingOS.Host/bin/Release/net10.0-windows/GamingOS.exe'
Start-Process $exe
Start-Sleep -Seconds 5
Get-Process GamingOS | Select-Object Id, Responding
