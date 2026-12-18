param(
    [string]$Root = $PSScriptRoot,
    [switch]$CheckOnly,
    [ValidateRange(5, 120)][int]$TimeoutSeconds = 30
)
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path -LiteralPath $Root).Path
$envFile = Join-Path $Root '.env'
$logDir = Join-Path $Root 'logs'
$settings = @{}
if (-not (Test-Path -LiteralPath $envFile -PathType Leaf)) { throw "Missing config: $envFile" }
foreach ($raw in Get-Content -LiteralPath $envFile -Encoding UTF8) {
    $line = $raw.Trim()
    if ($line -and -not $line.StartsWith('#') -and $line.Contains('=')) {
        $key, $value = $line -split '=', 2
        $settings[$key.Trim()] = $value.Trim()
    }
}
foreach ($key in 'NATIVE_NGINX_HOME','NATIVE_MEDIA_MTX_HOME','CLOUD_PUBLIC_ORIGIN','CLOUD_PUBLIC_HOST','EDGE_SYNC_TOKEN','GATEWAY_PORT','MEDIA_MTX_API_PORT','MEDIA_MTX_HLS_PORT','HTTPS_PORT','RTMP_PORT') {
    if ([string]::IsNullOrWhiteSpace($settings[$key]) -or $settings[$key] -like 'replace-with-*') { throw "Missing setting: $key" }
}
$ports = @{}
foreach ($key in 'GATEWAY_PORT','MEDIA_MTX_API_PORT','MEDIA_MTX_HLS_PORT','HTTPS_PORT','RTMP_PORT') {
    $number = 0
    if (-not [int]::TryParse($settings[$key], [ref]$number) -or $number -lt 1 -or $number -gt 65535) { throw "Invalid port: $key" }
    $ports[$key] = $number
}
if (@($ports.Values | Select-Object -Unique).Count -ne 5) { throw 'Service ports must be distinct.' }
$origin = [uri]$settings.CLOUD_PUBLIC_ORIGIN
if (-not $origin.IsAbsoluteUri -or $origin.Scheme -notin @('http','https')) { throw 'CLOUD_PUBLIC_ORIGIN must be an HTTP or HTTPS origin.' }
$nginxHome = (Resolve-Path -LiteralPath $settings.NATIVE_NGINX_HOME).Path
$mediaHome = (Resolve-Path -LiteralPath $settings.NATIVE_MEDIA_MTX_HOME).Path
$node = (Get-Command node.exe -CommandType Application -ErrorAction Stop).Source
$gatewayFile = Join-Path $Root 'gateway\server.js'
$mediaConfig = Join-Path $mediaHome 'mediamtx.yml'
$nginxConfig = Join-Path $nginxHome 'conf\nginx.conf'
function Quote-CloudArgument([string]$value) {
    if ($value.Contains('"')) { throw 'Double quotes are not supported in paths.' }
    return '"' + [regex]::Replace($value, '(\\+)$', '$1$1') + '"'
}
$services = @(
    @{ Name='mediamtx'; Exe=(Join-Path $mediaHome 'mediamtx.exe'); Dir=$mediaHome; Args=(Quote-CloudArgument $mediaConfig); Ports=@($ports.RTMP_PORT,$ports.MEDIA_MTX_API_PORT,$ports.MEDIA_MTX_HLS_PORT) },
    @{ Name='gateway'; Exe=$node; Dir=$Root; Args=(Quote-CloudArgument $gatewayFile); Ports=@($ports.GATEWAY_PORT); Marker=$gatewayFile },
    @{ Name='nginx'; Exe=(Join-Path $nginxHome 'nginx.exe'); Dir=$nginxHome; Args=('-p '+(Quote-CloudArgument ($nginxHome + '\'))+' -c '+(Quote-CloudArgument $nginxConfig)); Ports=@($ports.HTTPS_PORT) }
)
foreach ($file in @($gatewayFile,$mediaConfig,$nginxConfig) + @($services | ForEach-Object { $_.Exe })) {
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { throw "Missing file: $file. Keep the existing site configuration." }
}
function Get-CloudOwners($service) {
    $exeName = [IO.Path]::GetFileName($service.Exe)
    @(Get-CimInstance Win32_Process -Filter "Name = '$exeName'" | Where-Object {
        $_.ExecutablePath -and $_.ExecutablePath -ieq $service.Exe -and
        (-not $service.Marker -or ($_.CommandLine -and $_.CommandLine.Replace('/','\').IndexOf($service.Marker.Replace('/','\'), [StringComparison]::OrdinalIgnoreCase) -ge 0))
    })
}
function Test-CloudListeners($service, $owners) {
    $ready = $true
    $ids = @($owners | ForEach-Object { $_.ProcessId })
    foreach ($port in $service.Ports) {
        $listeners = @(Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue)
        if (-not $listeners.Count) { $ready = $false; continue }
        foreach ($listener in $listeners) {
            if ($listener.OwningProcess -notin $ids) {
                throw "Port $port is owned by another process (PID $($listener.OwningProcess)). Check the path or run as administrator."
            }
        }
    }
    return $ready
}
function Wait-CloudService($service) {
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    do {
        if (Test-CloudListeners $service @(Get-CloudOwners $service)) { return }
        if ((Get-Date) -ge $deadline) { break }
        Start-Sleep -Milliseconds 500
    } while ($true)
    throw "$($service.Name) did not open all configured ports. Check $logDir and its installed config."
}
$hash = [Security.Cryptography.SHA256]::Create()
try { $lockId = ([BitConverter]::ToString($hash.ComputeHash([Text.Encoding]::UTF8.GetBytes($Root.ToLowerInvariant())))).Replace('-','') } finally { $hash.Dispose() }
$mutex = [Threading.Mutex]::new($false, "Global\SSK-Cloud-$lockId")
$locked = $false
try {
    try { $locked = $mutex.WaitOne(0) } catch [Threading.AbandonedMutexException] { $locked = $true }
    if (-not $locked) { throw 'Another cloud startup is running. Retry after it finishes.' }
    New-Item -ItemType Directory -Path $logDir -Force | Out-Null
    foreach ($service in $services) { $null = Test-CloudListeners $service @(Get-CloudOwners $service) }
    if (-not $CheckOnly) {
        $env:ENV_FILE = $envFile
        $env:EDGE_SYNC_TOKEN = $settings.EDGE_SYNC_TOKEN
        $env:CLOUD_PUBLIC_ORIGIN = $settings.CLOUD_PUBLIC_ORIGIN
        $env:CLOUD_PUBLIC_HOST = $settings.CLOUD_PUBLIC_HOST
        $env:RTMP_PUBLIC_PORT = $settings.RTMP_PORT
        $env:MEDIA_MTX_API_BASE_URL = "http://127.0.0.1:$($ports.MEDIA_MTX_API_PORT)"
        $env:MEDIA_MTX_HLS_BASE_URL = "http://127.0.0.1:$($ports.MEDIA_MTX_HLS_PORT)"
        $env:PORT = $settings.GATEWAY_PORT
        $env:DATA_DIR = Join-Path $Root 'data'
        $stamp = Get-Date -Format 'yyyyMMdd-HHmmss-fff'
        $nginx = $services[2]
        $checkLog = Join-Path $logDir "$stamp-nginx-check.log"
        $previousPreference = $ErrorActionPreference
        try {
            # Nginx writes both success and error diagnostics to stderr.
            # Invoke it directly so LASTEXITCODE is the native exit status.
            $ErrorActionPreference = 'Continue'
            & $nginx.Exe -p "$nginxHome\" -c 'conf/nginx.conf' -t 2>&1 |
                Tee-Object -FilePath $checkLog
            $nginxTestExitCode = $LASTEXITCODE
        } finally {
            $ErrorActionPreference = $previousPreference
        }
        if ($nginxTestExitCode -ne 0) {
            throw "Nginx configuration check failed with exit code $nginxTestExitCode. See $checkLog"
        }
        foreach ($service in $services) {
            $owners = @(Get-CloudOwners $service)
            if (-not $owners.Count) {
                $proc = Start-Process -FilePath $service.Exe -ArgumentList $service.Args -WorkingDirectory $service.Dir -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $logDir "$stamp-$($service.Name).out.log") -RedirectStandardError (Join-Path $logDir "$stamp-$($service.Name).err.log")
                Write-Host "Started $($service.Name), PID $($proc.Id)"
            } else {
                Write-Host "Already running: $($service.Name)"
            }
            Wait-CloudService $service
        }
    } else {
        foreach ($service in $services) {
            if (-not (Test-CloudListeners $service @(Get-CloudOwners $service))) { throw "$($service.Name) is not ready." }
        }
    }
    $health = Invoke-RestMethod -Uri "http://127.0.0.1:$($ports.GATEWAY_PORT)/healthz" -TimeoutSec 5
    if ($health.status -ne $true) { throw 'Gateway health check failed.' }
    $media = Invoke-RestMethod -Uri "http://127.0.0.1:$($ports.MEDIA_MTX_API_PORT)/v3/paths/list" -TimeoutSec 5
    if ($null -eq $media.items) { throw 'MediaMTX API returned an invalid response.' }
    Write-Host 'READY: MediaMTX, Gateway and Nginx ports and internal health checks passed.'
    Write-Host ("Last edge upload: " + $health.data.edgeReceivedAt)
    Write-Host ("Ready streams on first API page: " + @($media.items | Where-Object { $_.ready }).Count)
    Write-Host ("Browser: " + $settings.CLOUD_PUBLIC_ORIGIN)
    Write-Host ("Logs: " + $logDir)
    Write-Host 'Verify the public page separately. No upload or stream is normal before the command box starts.'
} finally {
    if ($locked) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
}
