param(
    [string]$ConfigPath = (Join-Path $PSScriptRoot 'relay-ffmpeg.json')
)

$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $ConfigPath)) { throw ('Config file not found: {0}' -f $ConfigPath) }
$config = Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json
$localBase = ([string]$config.LocalZlmHttpBaseUrl).TrimEnd('/')
$localRtmp = ([string]$config.LocalRtmpBaseUrl).TrimEnd('/')
$cloudBase = ([string]$config.CloudRtmpBaseUrl).TrimEnd('/')
$processes = @{}
$videoOnly = $true
if ($config.PSObject.Properties.Name -contains 'VideoOnly') {
    if ($config.VideoOnly -isnot [bool]) { throw 'VideoOnly must be a JSON boolean: true or false.' }
    $videoOnly = $config.VideoOnly
}

if (-not (Test-Path -LiteralPath $config.FfmpegPath)) { throw ('FFmpeg not found: {0}' -f $config.FfmpegPath) }

function Get-Media {
    $secret = [uri]::EscapeDataString([string]$config.LocalZlmSecret)
    $uri = $localBase + '/index/api/getMediaList?secret=' + $secret
    return Invoke-RestMethod -Method Get -Uri $uri -TimeoutSec 15
}

function Stop-Relay([string]$Key) {
    if (-not $processes.ContainsKey($Key)) { return }
    $process = $processes[$Key]
    if ($process -and -not $process.HasExited) { $process.Kill() }
    $processes.Remove($Key)
}

Write-Host ('FFmpeg relay started: {0} -> {1}' -f $localRtmp, $cloudBase)
try {
while ($true) {
    try {
        $media = Get-Media
        if ($media.code -ne 0) { throw ('Local ZLMediaKit returned code {0}' -f $media.code) }
        $active = @{}
        foreach ($item in @($media.data)) {
            if ($item.app -ne $config.App) { continue }
            if ($item.schema -ne 'rtmp') { continue }
            if ([string]::IsNullOrWhiteSpace([string]$item.stream)) { continue }
            $key = '{0}/{1}' -f $item.app, $item.stream
            $active[$key] = $true
            if ($processes.ContainsKey($key) -and -not $processes[$key].HasExited) { continue }
            Stop-Relay $key

            $source = '{0}/{1}/{2}' -f $localRtmp, $item.app, $item.stream
            $destination = '{0}/{1}/{2}' -f $cloudBase, $item.app, $item.stream
            if (-not [string]::IsNullOrWhiteSpace([string]$config.CloudRtmpPublishUser)) {
                $user = [uri]::EscapeDataString([string]$config.CloudRtmpPublishUser)
                $password = [uri]::EscapeDataString([string]$config.CloudRtmpPublishPassword)
                $destination = $destination -replace '^rtmp://', ('rtmp://{0}:{1}@' -f $user, $password)
            }

            if ($videoOnly) {
                # Some helmet cameras send audio packets without a valid RTMP
                # audio track. MediaMTX closes such a publisher. The dashboard
                # only needs the video, so explicitly omit audio at the edge.
                $arguments = '-hide_banner -loglevel warning -re -i "{0}" -map 0:v:0 -c:v copy -an -f flv "{1}"' -f $source, $destination
            } else {
                $arguments = '-hide_banner -loglevel warning -re -i "{0}" -c copy -f flv "{1}"' -f $source, $destination
            }
            $process = Start-Process -FilePath $config.FfmpegPath -ArgumentList $arguments -PassThru -WindowStyle Hidden
            $processes[$key] = $process
            Write-Host ('FFmpeg relay created: {0} (videoOnly={1})' -f $key, $videoOnly)
        }

        foreach ($key in @($processes.Keys)) {
            if (-not $active.ContainsKey($key)) { Stop-Relay $key; Write-Host ('FFmpeg relay removed: {0}' -f $key) }
        }
    } catch {
        Write-Warning ('FFmpeg relay polling failed: {0}' -f $_.Exception.Message)
    }
    Start-Sleep -Seconds ([Math]::Max([int]$config.PollSeconds, 5))
}
} finally {
    foreach ($key in @($processes.Keys)) { Stop-Relay $key }
}
