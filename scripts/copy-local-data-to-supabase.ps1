# Aligns live schema with the local dump, then copies data.
#
# Usage:
#   $env:DIRECT_URL = "postgresql://postgres.xxxx:PASSWORD@db.xxxx.supabase.co:5432/postgres"
#   powershell -ExecutionPolicy Bypass -File scripts\copy-local-data-to-supabase.ps1

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$dump = Join-Path $root ".local-dumps\crm-data.dump"
$sqlDir = Join-Path $PSScriptRoot "sql"
$log = Join-Path $root ".local-dumps\restore-missing.log"
$pg = "C:\Program Files\PostgreSQL\18\bin"
$tmp = Join-Path $env:TEMP "crm-restore"

if (-not (Test-Path $dump)) { throw "Dump not found: $dump" }
if (-not $env:DIRECT_URL) { throw "Set `$env:DIRECT_URL to the Supabase 5432 URL first." }

$raw = $env:DIRECT_URL.Trim().Trim('"')
if ($raw -notlike "postgres*") { throw "DIRECT_URL must be a postgres connection string." }
if ($raw -match "localhost|127\.0\.0\.1") { throw "DIRECT_URL still points at localhost. Use the Supabase 5432 URL." }
if ($raw -match ":6543") { throw "Use the 5432 URL (DIRECT_URL), not the 6543 pooler URL." }

$u = [uri]$raw
$userName = $u.UserInfo.Split(":", 2)[0]
$env:PGPASSWORD = [uri]::UnescapeDataString($u.UserInfo.Split(":", 2)[1])
$env:PGSSLMODE = "require"
$db = $u.AbsolutePath.Trim("/").Split("?")[0]
$hostName = $u.Host
$port = if ($u.Port -gt 0) { $u.Port } else { 5432 }
$psql = Join-Path $pg "psql.exe"
$restore = Join-Path $pg "pg_restore.exe"

New-Item -ItemType Directory -Force -Path $tmp | Out-Null
New-Item -ItemType Directory -Force -Path (Split-Path $log) | Out-Null

function Invoke-Pg([string]$exe, [string[]]$pgArgs, [int]$maxExit = 0) {
  $outFile = Join-Path $tmp "out.txt"
  $errFile = Join-Path $tmp "err.txt"
  Remove-Item $outFile, $errFile -ErrorAction SilentlyContinue

  $info = New-Object System.Diagnostics.ProcessStartInfo
  $info.FileName = $exe
  $info.UseShellExecute = $false
  $info.RedirectStandardOutput = $true
  $info.RedirectStandardError = $true
  $info.CreateNoWindow = $true
  if ($env:PGPASSWORD) { $info.EnvironmentVariables["PGPASSWORD"] = $env:PGPASSWORD }
  if ($env:PGSSLMODE) { $info.EnvironmentVariables["PGSSLMODE"] = $env:PGSSLMODE }
  $info.Arguments = (
    $pgArgs | ForEach-Object {
      if ($_ -match '[\s"]') { '"{0}"' -f ($_ -replace '"', '\"') } else { $_ }
    }
  ) -join " "

  $proc = New-Object System.Diagnostics.Process
  $proc.StartInfo = $info
  [void]$proc.Start()
  $stdout = $proc.StandardOutput.ReadToEnd()
  $stderr = $proc.StandardError.ReadToEnd()
  $proc.WaitForExit()

  foreach ($line in @($stdout, $stderr)) {
    if ([string]::IsNullOrWhiteSpace($line)) { continue }
    $line -split "`r?`n" | ForEach-Object {
      Add-Content -Path $log -Value $_
      Write-Host $_
    }
  }

  if ($proc.ExitCode -gt $maxExit) {
    throw "$([IO.Path]::GetFileName($exe)) failed (exit $($proc.ExitCode)). See .local-dumps\restore-missing.log"
  }
}

function Invoke-SqlFile([string]$file) {
  if (-not (Test-Path $file)) { throw "SQL file not found: $file" }
  Write-Host "  -> $(Split-Path $file -Leaf)"
  Invoke-Pg $psql @(
    "-h", $hostName,
    "-p", "$port",
    "-U", $userName,
    "-d", $db,
    "-v", "ON_ERROR_STOP=1",
    "-f", $file
  )
}

"Restore started $(Get-Date -Format o)" | Set-Content -Path $log

Write-Host "Aligning live schema..."
Invoke-SqlFile (Join-Path $sqlDir "align-columns.sql")
Invoke-SqlFile (Join-Path $sqlDir "align-work-log-types.sql")

Write-Host "Clearing CRM tables..."
Invoke-SqlFile (Join-Path $sqlDir "truncate-public.sql")
Invoke-SqlFile (Join-Path $sqlDir "drop-chat-reply-fk.sql")

Write-Host "Restoring local data..."
Invoke-Pg $restore @(
  "-h", $hostName,
  "-p", "$port",
  "-U", $userName,
  "-d", $db,
  "--data-only",
  "--no-owner",
  "--no-acl",
  "--verbose",
  $dump
) -maxExit 1

Write-Host "Restoring chat reply constraint..."
Invoke-SqlFile (Join-Path $sqlDir "add-chat-reply-fk.sql")

Write-Host "Row counts (Client should be 4, TaxTracker ~452):"
Invoke-SqlFile (Join-Path $sqlDir "count-rows.sql")

Write-Host ""
Write-Host "Done. Open https://ptp-crm-beta.vercel.app"
Write-Host "Log out, then log in with the same usernames/passwords as local CRM."
