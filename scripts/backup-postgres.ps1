# Backup Diário PostgreSQL (Windows PowerShell) — Doctor Água 360
param(
  [string]$BackupDir = $(if ($env:BACKUP_TARGET_DIR) { $env:BACKUP_TARGET_DIR } else { ".\backups\postgres" }),
  [string]$DestinationType = $(if ($env:BACKUP_DESTINATION_TYPE) { $env:BACKUP_DESTINATION_TYPE } else { "LOCAL" }),
  [string]$S3Bucket = $env:BACKUP_S3_BUCKET,
  [int]$DailyRetention = $(if ($env:BACKUP_DAILY_RETENTION) { [int]$env:BACKUP_DAILY_RETENTION } else { 7 }),
  [int]$WeeklyRetention = $(if ($env:BACKUP_WEEKLY_RETENTION) { [int]$env:BACKUP_WEEKLY_RETENTION } else { 4 }),
  [string]$ApiCallbackUrl = $(if ($env:API_CALLBACK_URL) { $env:API_CALLBACK_URL } else { "http://localhost:3333/api/admin/backups/registrar" })
)

$ErrorActionPreference = "Stop"
$dailyDir = Join-Path $BackupDir "daily"
$weeklyDir = Join-Path $BackupDir "weekly"
New-Item -ItemType Directory -Path $dailyDir -Force | Out-Null
New-Item -ItemType Directory -Path $weeklyDir -Force | Out-Null

$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$sqlFile = Join-Path $dailyDir "doctor_agua_360_$stamp.sql"
$zipFile = Join-Path $dailyDir "doctor_agua_360_$stamp.sql.zip"
$logFile = Join-Path $BackupDir "backup-history.log"

if (-not $env:DATABASE_URL) {
  Add-Content -Path $logFile -Value "[$(Get-Date -Format o)] FALHA: DATABASE_URL nao configurada."
  throw "DATABASE_URL nao configurada."
}

try {
  pg_dump $env:DATABASE_URL --no-owner --no-privileges -f $sqlFile
  Compress-Archive -Path $sqlFile -DestinationPath $zipFile -CompressionLevel Optimal
  Remove-Item $sqlFile -Force
  $size = (Get-Item $zipFile).Length

  if ((Get-Date).DayOfWeek -eq [System.DayOfWeek]::Sunday) {
    Copy-Item $zipFile -Destination (Join-Path $weeklyDir (Split-Path $zipFile -Leaf)) -Force
  }

  $destPath = $zipFile
  if ($DestinationType -eq "S3" -and $S3Bucket) {
    aws s3 cp $zipFile "s3://$S3Bucket/doctor-agua/daily/$(Split-Path $zipFile -Leaf)"
    $destPath = "s3://$S3Bucket/doctor-agua/daily/$(Split-Path $zipFile -Leaf)"
  }

  Get-ChildItem $dailyDir -Filter "*.zip" | Sort-Object LastWriteTime -Descending | Select-Object -Skip $DailyRetention | Remove-Item -Force
  Get-ChildItem $weeklyDir -Filter "*.zip" | Sort-Object LastWriteTime -Descending | Select-Object -Skip $WeeklyRetention | Remove-Item -Force

  Add-Content -Path $logFile -Value "[$(Get-Date -Format o)] SUCESSO: $zipFile ($size bytes)"
  $body = @{
    status = "SUCESSO"
    destinationType = $DestinationType
    destinationPath = $destPath
    fileName = (Split-Path $zipFile -Leaf)
    fileSizeBytes = $size
    retentionRule = "$DailyRetention diários + $WeeklyRetention semanais"
    triggeredBy = "CRON_DIARIO"
  } | ConvertTo-Json
  Invoke-RestMethod -Uri $ApiCallbackUrl -Method Post -ContentType "application/json" -Body $body -ErrorAction SilentlyContinue | Out-Null
} catch {
  Add-Content -Path $logFile -Value "[$(Get-Date -Format o)] FALHA: $($_.Exception.Message)"
  throw
}
