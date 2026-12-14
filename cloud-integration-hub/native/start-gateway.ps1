param(
    [string]$EnvFile = (Join-Path $PSScriptRoot '..\.env')
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js not found. Install Node.js 20 or later and reopen PowerShell.' }
if (-not (Test-Path -LiteralPath $EnvFile -PathType Leaf)) { throw "Config file not found: $EnvFile" }

$settings = @{}
Get-Content -LiteralPath $EnvFile -Encoding UTF8 | ForEach-Object {
    $line = $_.Trim()
    if ($line -and -not $line.StartsWith('#') -and $line.Contains('=')) { $key, $value = $line -split '=', 2; $settings[$key.Trim()] = $value.Trim() }
}
foreach ($key in 'EDGE_SYNC_TOKEN', 'CLOUD_PUBLIC_ORIGIN', 'CLOUD_PUBLIC_HOST', 'RTMP_PORT', 'GATEWAY_PORT', 'MEDIA_MTX_API_PORT') {
    if ([string]::IsNullOrWhiteSpace($settings[$key]) -or $settings[$key] -like 'replace-with-*') { throw "Missing setting in ${EnvFile}: $key" }
}

$env:ENV_FILE = (Resolve-Path -LiteralPath $EnvFile).Path
$env:EDGE_SYNC_TOKEN = $settings.EDGE_SYNC_TOKEN
$env:CLOUD_PUBLIC_ORIGIN = $settings.CLOUD_PUBLIC_ORIGIN
$env:CLOUD_PUBLIC_HOST = $settings.CLOUD_PUBLIC_HOST
$env:RTMP_PUBLIC_PORT = $settings.RTMP_PORT
$env:MEDIA_MTX_API_BASE_URL = "http://127.0.0.1:$($settings.MEDIA_MTX_API_PORT)"
$env:PORT = $settings.GATEWAY_PORT
$env:DATA_DIR = Join-Path $root 'data'

& node (Join-Path $root 'gateway\server.js')
