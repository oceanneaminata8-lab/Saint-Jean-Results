# Makes the locally installed MongoDB Windows service the application database.
# The service starts automatically with Windows (no Docker needed), and is
# converted to a single-node replica set "rs0" so transactions work (NFR5).
#
# Run once, from an ELEVATED PowerShell (Run as administrator):
#   powershell -ExecutionPolicy Bypass -File scripts\setup-local-mongodb.ps1
# Optional: -MigrateFromDocker copies the data of the Docker database (port 27018).
param([switch]$MigrateFromDocker, [string]$ServiceName = "MongoDB", [int]$Port = 27017)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root "backend"

$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  throw "Run this script from PowerShell opened with 'Run as administrator'."
}

# 1. Locate the service configuration file (mongod.cfg).
$service = Get-CimInstance Win32_Service -Filter "Name='$ServiceName'"
if (-not $service) { throw "Windows service '$ServiceName' not found." }
if ($service.PathName -notmatch '--config\s+"?([^"]+\.cfg)"?') { throw "Cannot find --config in: $($service.PathName)" }
$cfg = $Matches[1]
Write-Host "Service configuration: $cfg"

# 2. Enable the replica set (keeps a dated backup of the file).
$content = Get-Content $cfg -Raw
if ($content -match '(?m)^replication:') {
  if ($content -notmatch 'replSetName:\s*rs0') { throw "$cfg already has a 'replication' section with another replSetName; edit it manually." }
  Write-Host "Replica set already configured in mongod.cfg."
} else {
  Copy-Item $cfg "$cfg.$(Get-Date -Format yyyyMMdd-HHmmss).bak"
  Add-Content -Path $cfg -Value "`r`nreplication:`r`n  replSetName: rs0`r`n"
  Write-Host "Added replication.replSetName = rs0 (backup saved next to mongod.cfg)."
}

# 3. Automatic start, restart on failure, then restart the service.
Set-Service -Name $ServiceName -StartupType Automatic
sc.exe failure $ServiceName reset= 86400 actions= restart/5000/restart/10000/restart/30000 | Out-Null
Restart-Service -Name $ServiceName -Force
Start-Sleep -Seconds 3

# 4. Initiate the replica set.
Push-Location $backend
try {
  node src/interfaces/cli/init-replica-set.mjs "mongodb://127.0.0.1:$Port"
  if ($LASTEXITCODE -ne 0) { throw "Replica set initiation failed." }

  # 5. Point the API at the service.
  $uri = "mongodb://127.0.0.1:$Port/?replicaSet=rs0&directConnection=true"
  $envFile = Join-Path $backend ".env"
  if (-not (Test-Path $envFile)) { Copy-Item (Join-Path $backend ".env.example") $envFile }
  $lines = Get-Content $envFile | Where-Object { $_ -notmatch '^MONGODB_URI=' }
  Set-Content -Path $envFile -Value (@("MONGODB_URI=$uri") + $lines) -Encoding utf8
  Write-Host "backend/.env now uses $uri"

  # 6. Optional: copy the data from the Docker database.
  if ($MigrateFromDocker) {
    $env:MONGODB_URI = "mongodb://127.0.0.1:27018/?replicaSet=rs0&directConnection=true"
    $backup = (node src/interfaces/cli/backup.mjs | Select-Object -Last 1)
    $env:MONGODB_URI = $uri
    node src/interfaces/cli/restore.mjs $backup
    Remove-Item Env:MONGODB_URI
  }
} finally { Pop-Location }
Write-Host "Done. Start the app with: npm.cmd run dev"
