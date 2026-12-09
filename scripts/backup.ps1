$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
node scripts/backup.mjs
$backups = Join-Path $PSScriptRoot '..\server\data\backups'
Get-ChildItem $backups -Filter 'backup-*.sqlite' -File |
  Sort-Object LastWriteTime -Descending |
  Select-Object -Skip 30 |
  Remove-Item -Force

$oneDrive = [Environment]::GetEnvironmentVariable('OneDrive', 'User')
if ($oneDrive) {
  $external = Join-Path $oneDrive 'FiFTrainer-Backups'
  New-Item -ItemType Directory -Path $external -Force | Out-Null
  $latest = Get-ChildItem $backups -Filter 'backup-*.sqlite' -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if ($latest) { Copy-Item $latest.FullName (Join-Path $external $latest.Name) -Force }
}
