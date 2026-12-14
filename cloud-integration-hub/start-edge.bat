@echo off
setlocal DisableDelayedExpansion
set "SSK_SYNC_DIR=%~dp0edge-sync"
set "SSK_RELAY_DIR=%~dp0edge-relay"
if not exist "%SSK_SYNC_DIR%\" if exist "%~dp0ssk-edge-sync\" set "SSK_SYNC_DIR=%~dp0ssk-edge-sync"
if not exist "%SSK_RELAY_DIR%\" if exist "%~dp0ssk-edge-relay\" set "SSK_RELAY_DIR=%~dp0ssk-edge-relay"

for %%F in ("%SSK_SYNC_DIR%\sync-openapi.ps1" "%SSK_SYNC_DIR%\edge-sync.json" "%SSK_RELAY_DIR%\relay-ffmpeg.ps1" "%SSK_RELAY_DIR%\relay-ffmpeg.json") do (
    if not exist "%%~fF" (
        echo Missing file: "%%~fF"
        pause
        exit /b 1
    )
)

rem Serialize double-clicks, and recognize the existing manual -File commands.
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ErrorActionPreference = 'Stop';" ^
  "$lock = [Threading.Mutex]::new($false, 'Local\SSK-Edge-Start');" ^
  "if (!$lock.WaitOne(0)) { Write-Host 'SSK startup already in progress.'; exit 0 };" ^
  "try {" ^
  "  $names = Get-CimInstance Win32_Process -Filter 'Name = ''powershell.exe'' OR Name = ''pwsh.exe''' | ForEach-Object {" ^
  "    if ($_.ProcessId -ne $PID -and $_.CommandLine -match '\s-File\s+(?:\x22([^\x22]+)\x22|(\S+))') {" ^
  "      $path = $Matches[1] + $Matches[2]; ($path -split '[\\/]')[-1]" ^
  "    }" ^
  "  };" ^
  "  if ($names -contains 'relay-streams.ps1') { throw 'Stop relay-streams.ps1 and clear its ZLM push tasks before starting FFmpeg.' };" ^
  "  function Start-EdgeWorker($dir, $script, $config) {" ^
  "    $file = Join-Path $dir $script;" ^
  "    if ($names -contains $script) { Write-Host ('Already running: ' + $script); return };" ^
  "    $arguments = '-NoLogo -NoProfile -ExecutionPolicy Bypass -File ' + [char]34 + $file + [char]34;" ^
  "    $proc = Start-Process -FilePath (Join-Path $PSHOME 'powershell.exe') -WorkingDirectory $dir -ArgumentList $arguments -PassThru;" ^
  "    if ($proc.WaitForExit(1200)) { throw ($script + ' exited. Check ' + (Join-Path $dir $config)) };" ^
  "    Write-Host ('Started: ' + $script + ' (PID ' + $proc.Id + ')')" ^
  "  };" ^
  "  $failed = $false;" ^
  "  try { Start-EdgeWorker $env:SSK_SYNC_DIR 'sync-openapi.ps1' 'edge-sync.json' } catch { Write-Warning $_.Exception.Message; $failed = $true };" ^
  "  try { Start-EdgeWorker $env:SSK_RELAY_DIR 'relay-ffmpeg.ps1' 'relay-ffmpeg.json' } catch { Write-Warning $_.Exception.Message; $failed = $true };" ^
  "  if ($failed) { exit 1 }" ^
  "} finally { $lock.ReleaseMutex(); $lock.Dispose() }"
if errorlevel 1 (
    pause
    exit /b 1
)
exit /b 0
