# Wrapper für die Windows-Aufgabenplanung (install-windows-tasks.ps1).
# Die eigentliche Logik steckt plattformunabhängig in backup.mjs.
$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
node scripts/backup.mjs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
