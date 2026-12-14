param(
    [string]$ConfigPath = (Join-Path $PSScriptRoot 'edge-relay.json')
)

$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $ConfigPath)) { throw ('Config file not found: {0}' -f $ConfigPath) }
$config = Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json
$localBase = ([string]$config.LocalZlmHttpBaseUrl).TrimEnd('/')
$known = @{}

function Invoke-ZlmApi {
    param([string]$ApiPath, [hashtable]$Parameters)
    $queryParts = New-Object System.Collections.ArrayList
    foreach ($key in $Parameters.Keys) {
        $encodedKey = [uri]::EscapeDataString([string]$key)
        $encodedValue = [uri]::EscapeDataString([string]$Parameters[$key])
        [void]$queryParts.Add(('{0}={1}' -f $encodedKey, $encodedValue))
    }
    $query = [string]::Join('&', [string[]]$queryParts.ToArray())
    $requestUri = $localBase + $ApiPath + '?' + $query
    return Invoke-RestMethod -Method Get -Uri $requestUri -TimeoutSec 15
}

Write-Host ('Edge relay started: {0} -> {1}' -f $localBase, $config.CloudRtmpBaseUrl)
while ($true) {
    try {
        $media = Invoke-ZlmApi -ApiPath '/index/api/getMediaList' -Parameters @{ secret = $config.LocalZlmSecret }
        if ($media.code -ne 0) { throw ('Local ZLMediaKit returned code {0}' -f $media.code) }
        $active = @{}
        foreach ($item in @($media.data)) {
            if ($item.app -ne $config.App) { continue }
            if ($item.schema -ne 'rtmp') { continue }
            if ([string]::IsNullOrWhiteSpace([string]$item.stream)) { continue }
            $key = '{0}/{1}' -f $item.app, $item.stream
            $active[$key] = $true
            if ($known.ContainsKey($key)) { continue }

            $credentials = ''
            if (-not [string]::IsNullOrWhiteSpace([string]$config.CloudRtmpPublishUser)) {
                $user = [uri]::EscapeDataString([string]$config.CloudRtmpPublishUser)
                $password = [uri]::EscapeDataString([string]$config.CloudRtmpPublishPassword)
                $credentials = '{0}:{1}@' -f $user, $password
            }
            $cloudBase = ([string]$config.CloudRtmpBaseUrl).TrimEnd('/')
            $cloudBase = $cloudBase -replace '^rtmp://', ('rtmp://{0}' -f $credentials)
            $destination = '{0}/{1}/{2}' -f $cloudBase, $item.app, $item.stream
            $displayDestination = '{0}/{1}/{2}' -f ([string]$config.CloudRtmpBaseUrl).TrimEnd('/'), $item.app, $item.stream
            $pushParameters = @{ secret = $config.LocalZlmSecret; schema = 'rtmp'; vhost = '__defaultVhost__'; app = $item.app; stream = $item.stream; dst_url = $destination; retry_count = -1; rtp_type = 0; timeout_sec = 15 }
            $result = Invoke-ZlmApi -ApiPath '/index/api/addStreamPusherProxy' -Parameters $pushParameters
            if ($result.code -eq 0) {
                $known[$key] = $true
                Write-Host ('Relay created: {0} -> {1}' -f $key, $displayDestination)
            } else {
                Write-Warning ('Relay failed: {0}' -f ($result | ConvertTo-Json -Compress))
            }
        }
        foreach ($key in @($known.Keys)) {
            if ($active.ContainsKey($key)) { continue }
            $parts = $key -split '/', 2
            $removeParameters = @{ secret = $config.LocalZlmSecret; vhost = '__defaultVhost__'; app = $parts[0]; stream = $parts[1] }
            try {
                $removed = Invoke-ZlmApi -ApiPath '/index/api/delStreamPusherProxy' -Parameters $removeParameters
                Write-Host ('Relay removed: {0}, code={1}' -f $key, $removed.code)
            } catch {
                Write-Warning ('Relay cleanup failed for {0}: {1}' -f $key, $_.Exception.Message)
            }
            [void]$known.Remove($key)
        }
    } catch {
        Write-Warning ('Relay polling failed: {0}' -f $_.Exception.Message)
    }
    $delay = [Math]::Max([int]$config.PollSeconds, 5)
    Start-Sleep -Seconds $delay
}
