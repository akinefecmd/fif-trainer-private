$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$serverScript = Join-Path $PSScriptRoot 'start-server.ps1'
$backupScript = Join-Path $PSScriptRoot 'backup.ps1'

$serverAction = 'powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + $serverScript + '"'
$backupAction = 'powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + $backupScript + '"'

schtasks.exe /Create /TN '\FiFTrainer-Server' /TR $serverAction /SC ONLOGON /RL LIMITED /F | Out-Host
schtasks.exe /Create /TN '\FiFTrainer-Backup' /TR $backupAction /SC DAILY /ST 02:00 /RL LIMITED /F | Out-Host

Write-Host 'Windows-Aufgaben eingerichtet.'
