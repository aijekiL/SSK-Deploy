param(
    [string]$ConfigPath = (Join-Path $PSScriptRoot 'edge-sync.json')
)

$ErrorActionPreference = 'Stop'
# Windows PowerShell uses .NET Framework, whose defaults may still select TLS 1.0.
# Keep certificate validation enabled; the cloud endpoint requires TLS 1.2+.
if ($PSVersionTable.PSEdition -ne 'Core') {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
}
if (-not (Test-Path -LiteralPath $ConfigPath)) { throw ('Config file not found: {0}' -f $ConfigPath) }
$config = Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json
$requiredProperties = @('LocalOpenApiBaseUrl', 'LocalOpenApiKey', 'CloudIngestUrl', 'CloudSyncToken')
foreach ($property in $requiredProperties) {
    $propertyValue = [string]$config.$property
    if ([string]::IsNullOrWhiteSpace($propertyValue) -or $propertyValue -like 'replace-with-*') { throw ('Missing configuration: {0}' -f $property) }
}
$localBase = ([string]$config.LocalOpenApiBaseUrl).TrimEnd('/')
$headers = @{ 'X-Api-Key' = [string]$config.LocalOpenApiKey }
$cloudHeaders = @{ 'X-Edge-Sync-Token' = [string]$config.CloudSyncToken }
$targets = @(
    @{ Action = 'CurrentProject'; Query = '' }
    @{ Action = 'StaffList'; Query = '?onSiteOnly=false&includeWatch=true' }
    @{ Action = 'GasLatest'; Query = '?recentMinutes=10' }
    @{ Action = 'LocationLatest'; Query = '' }
    @{ Action = 'Alarms'; Query = '?minutes=1440' }
    @{ Action = 'WatchLatest'; Query = '' }
)

function Format-SyncValue($value) {
    if ($null -eq $value -or [string]::IsNullOrWhiteSpace([string]$value)) { return '-' }
    return [string]$value
}

function Format-SyncError($exception) {
    $messages = @()
    while ($null -ne $exception) {
        $messages += ('{0}: {1}' -f $exception.GetType().Name, $exception.Message)
        $exception = $exception.InnerException
    }
    return ($messages -join ' -> ')
}

function Write-SyncDetails($snapshots) {
    $project = $null
    if ($snapshots.ContainsKey('CurrentProject')) { $project = $snapshots['CurrentProject'].data }
    if ($null -ne $project) {
        Write-Host ('  CurrentProject: {0} | unit={1} | status={2}' -f (Format-SyncValue $project.projectName), (Format-SyncValue $project.unitName), (Format-SyncValue $project.status))
    }

    $staffData = $null
    if ($snapshots.ContainsKey('StaffList')) { $staffData = $snapshots['StaffList'].data }
    if ($null -ne $staffData) {
        $staffs = @($staffData.list)
        Write-Host ('  StaffList: total={0}, onSite={1}' -f (Format-SyncValue $staffData.total), (Format-SyncValue $staffData.onSite))
        foreach ($staff in $staffs) {
            Write-Host ('    staff: {0} | status={1} | helmet={2} | watch={3}' -f (Format-SyncValue $staff.name), (Format-SyncValue $staff.statusText), (Format-SyncValue $staff.device1), (Format-SyncValue $staff.watchImei))
        }
    }

    $gasData = $null
    if ($snapshots.ContainsKey('GasLatest')) { $gasData = $snapshots['GasLatest'].data }
    if ($null -ne $gasData) {
        $gases = @($gasData.list)
        Write-Host ('  GasLatest: {0} record(s)' -f $gases.Count)
        foreach ($gas in $gases) {
            Write-Host ('    gas: device={0} | name={1} | O2={2}% | CH4={3}%LEL | H2S={4}ppm | CO={5}ppm | lat={6} | lng={7} | type={8} | abnormal={9} | at={10}' -f (Format-SyncValue $gas.deviceId), (Format-SyncValue $gas.name), (Format-SyncValue $gas.o2), (Format-SyncValue $gas.ch4), (Format-SyncValue $gas.h2s), (Format-SyncValue $gas.co), (Format-SyncValue $gas.latitude), (Format-SyncValue $gas.longitude), (Format-SyncValue $gas.locationType), (Format-SyncValue $gas.abnormal), (Format-SyncValue $gas.updateTime))
        }
    }

    $locationData = $null
    if ($snapshots.ContainsKey('LocationLatest')) { $locationData = $snapshots['LocationLatest'].data }
    if ($null -ne $locationData) {
        $locations = @($locationData.list)
        Write-Host ('  LocationLatest: {0} tag(s) | enabled={1} | ttl={2}s' -f $locations.Count, $locationData.enabled, $locationData.ttlSeconds)
        foreach ($location in $locations) {
            Write-Host ('    location: tag={0} | device={1} | type={2} | floor={3} | X={4} Y={5} Z={6} {7} | at={8}' -f (Format-SyncValue $location.tagId), (Format-SyncValue $location.deviceId), $location.type, $location.floor, $location.x, $location.y, $location.z, $location.unit, $location.receivedAt)
        }
    }

    $alarmData = $null
    if ($snapshots.ContainsKey('Alarms')) { $alarmData = $snapshots['Alarms'].data }
    if ($null -ne $alarmData) {
        $alarms = @($alarmData.list)
        Write-Host ('  Alarms: {0} record(s)' -f $alarms.Count)
        foreach ($alarm in $alarms) {
            Write-Host ('    alarm: {0} | name={1} | device={2} | at={3}' -f (Format-SyncValue $alarm.typeInfo), (Format-SyncValue $alarm.name), (Format-SyncValue $alarm.deviceId), (Format-SyncValue $alarm.time))
        }
    }

    $watch = $null
    if ($snapshots.ContainsKey('WatchLatest')) { $watch = $snapshots['WatchLatest'] }
    if ($null -ne $watch) {
        Write-Host ('  WatchLatest: {0}' -f (Format-SyncValue $watch.message))
    }
}

Write-Host ('Edge sync started: {0} -> {1}' -f $localBase, $config.CloudIngestUrl)
while ($true) {
    try {
        $snapshots = @{}
        foreach ($target in $targets) {
            try {
                $requestUri = '{0}/api/OpenApi/{1}{2}' -f $localBase, $target.Action, $target.Query
                $result = Invoke-RestMethod -Method Get -Uri $requestUri -Headers $headers -TimeoutSec 15
                if ($result.status -eq $true) { $snapshots[$target.Action] = $result }
                else { Write-Warning ('Local API rejected {0}: {1}' -f $target.Action, $result.message) }
            } catch { Write-Warning ('Local API failed for {0}: {1}' -f $target.Action, $_.Exception.Message) }
        }
        if ($snapshots.Count -gt 0) {
            $payloadObject = @{ observedAt = [DateTime]::UtcNow.ToString('o'); snapshots = $snapshots }
            $payload = $payloadObject | ConvertTo-Json -Depth 32 -Compress
            # Windows PowerShell can encode a string request body using the
            # system code page. Send explicit UTF-8 bytes so Chinese fields
            # arrive at the cloud gateway without being replaced by question marks.
            $payloadBytes = [System.Text.Encoding]::UTF8.GetBytes($payload)
            $response = Invoke-RestMethod -Method Post -Uri $config.CloudIngestUrl -Headers $cloudHeaders -ContentType 'application/json; charset=utf-8' -Body $payloadBytes -TimeoutSec 20
            if ($response.status -eq $true) {
                Write-Host ('Uploaded {0} data groups at {1}' -f $response.data.accepted, (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'))
                Write-SyncDetails $snapshots
            }
            else { Write-Warning ('Cloud rejected upload: {0}' -f $response.message) }
        } else { Write-Warning 'No valid local data was read in this cycle.' }
    } catch { Write-Warning ('Cloud upload failed: {0}' -f (Format-SyncError $_.Exception)) }
    $delay = [Math]::Max([int]$config.PollSeconds, 5)
    Start-Sleep -Seconds $delay
}
