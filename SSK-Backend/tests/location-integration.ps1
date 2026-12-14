# PowerShell 7, local MySQL 8 and Redis executables. Run after a Release build.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot/../..").Path
$bin = "$root/SSK-Backend/Venus.WebApi/bin/Release/net8.0"
$work = New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ("ssk-loc-" + [guid]::NewGuid()))
$processes = [Collections.Generic.List[Diagnostics.Process]]::new()
function Start-TestProcess($exe, $arguments, $cwd, $environment = @{}) {
    $info = [Diagnostics.ProcessStartInfo]::new($exe)
    $info.WorkingDirectory = $cwd
    $info.UseShellExecute = $false
    $info.CreateNoWindow = $true
    foreach ($argValue in $arguments) { $info.ArgumentList.Add($argValue) }
    foreach ($item in $environment.GetEnumerator()) { $info.Environment[$item.Key] = $item.Value }
    $p = [Diagnostics.Process]::Start($info)
    $processes.Add($p)
    return $p
}
function New-TestPort {
    $listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,0)
    $listener.Start()
    try { return $listener.LocalEndpoint.Port } finally { $listener.Stop() }
}
function New-TestUdpPort {
    $socket = [Net.Sockets.UdpClient]::new(0)
    try { return $socket.Client.LocalEndpoint.Port } finally { $socket.Dispose() }
}
function Wait-TestPort($port,$process) {
    for ($i=0; $i -lt 100; $i++) {
        if ($process.HasExited) { throw "Exited before listening on $port" }
        $socket = [Net.Sockets.TcpClient]::new()
        try { $socket.Connect('127.0.0.1',$port); return }
        catch { Start-Sleep -Milliseconds 100 }
        finally { $socket.Dispose() }
    }
    throw "Timeout on $port"
}
function ConvertTo-Base64Url([byte[]]$bytes) {
    [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+','-').Replace('/','_')
}
function Invoke-LocationApi($path, $body=$null, $ok=$true) {
    $params = @{ Uri="$base/$path"; Headers=$headers; TimeoutSec=10 }
    if ($body) {
        $params.Method='Post'
        $params.ContentType='application/json'
        $params.Body=ConvertTo-Json $body
    }
    $response=Invoke-RestMethod @params
    if ($response.status -ne $ok) { throw "$path unexpected $(ConvertTo-Json $response -Depth 5)" }
    return $response.data
}
function Assert-Test($condition,$msg) {
    if (!$condition) { throw $msg }
    Write-Host "PASS $msg"
}
try {
    $sqlPort=New-TestPort
    $redisPort=New-TestPort
    $webPort=New-TestPort
    $udpPort=New-TestUdpPort
    $datadir = Join-Path $work 'data'
    $init=Start-TestProcess mysqld @('--no-defaults','--initialize-insecure',"--datadir=$datadir") $work.FullName
    $init.WaitForExit()
    if ($init.ExitCode) { throw 'MySQL init failed' }
    $sql=Start-TestProcess mysqld @('--no-defaults',"--datadir=$datadir",'--bind-address=127.0.0.1',"--port=$sqlPort",'--mysqlx=OFF') $work.FullName
    $redis=Start-TestProcess redis-server @('--bind','127.0.0.1','--port',"$redisPort") $work.FullName
    Wait-TestPort $sqlPort $sql
    Wait-TestPort $redisPort $redis
    $schemaFile = Get-Item "$root/mysql-initdb-v2/ssk-full-20261213.sql"
    $deviceSchema = foreach ($line in [IO.File]::ReadLines($schemaFile.FullName)) {
        if ($line -match '^CREATE TABLE .sm_deviceinfo. \(') { $inTable=$true }
        if ($inTable) {
            $line
            if ($line -match ';\s*$') { break }
        }
    }
    if (!$deviceSchema) { throw 'sm_deviceinfo schema missing' }
    $bindingSchema = Get-Content "$root/mysql-initdb-v2-archive/zz_20261213000100_location_binding.sql" -Raw
    $upgrade = Get-Content "$root/mysql-initdb-v2-archive/zz_20261213000200_location_discovery.sql" -Raw
    $guid=[guid]::NewGuid().ToString()
    $guid2=[guid]::NewGuid().ToString()
    $setup=@("CREATE DATABASE loc_test; USE loc_test;", $deviceSchema, $bindingSchema, $bindingSchema,
        "INSERT INTO sm_deviceinfo (DeviceId,DeviceName,DeviceNumber,DeviceType,CreateID,CreateDate,Deleted) VALUES ('$guid','demo','D001','test','$guid',now(),0),('$guid2','demo2','D002','test','$guid2',now(),0);")
    $setup += @("INSERT INTO sm_locationbinding (TagId,DeviceId,CreateID,CreateDate) VALUES ('12345678','$guid2','$guid',now());", $upgrade, $upgrade)
    $setup | mysql --no-defaults '--host=127.0.0.1' "-P$sqlPort" -uroot
    if ($LASTEXITCODE) { throw 'schema init failed' }
    # These credentials are generated solely for the isolated test process.
    $secret=[guid]::NewGuid().ToString('N')
    $envTest=@{
        ASPNETCORE_URLS="http://127.0.0.1:$webPort"
        Connection__DBType='MySql'
        Connection__DbConnectionString="Server=127.0.0.1;Port=$sqlPort;Database=loc_test;Uid=root;SslMode=None;"
        Connection__RedisConnectionString="127.0.0.1:$redisPort"
        LocationUdp__Enabled='true'; LocationUdp__Port="$udpPort"; LocationUdp__TtlSeconds='4'
        OpenApi__ApiKey=$secret
        WatchTcp__Port="$(New-TestPort)"; Secret__JWT=$secret; Secret__Audience='local'; Secret__Issuer='local'
    }
    $app=Start-TestProcess dotnet @('Venus.WebApi.dll') $bin $envTest
    Wait-TestPort $webPort $app
    $base="http://127.0.0.1:$webPort/api/Location"
    $openLocation="http://127.0.0.1:$webPort/api/OpenApi/LocationLatest"
    $openHeaders=@{'X-Api-Key'=$secret}
    Assert-Test ((Invoke-WebRequest $openLocation -SkipHttpErrorCheck).StatusCode -eq 401) 'Location OpenAPI requires API key'
    Assert-Test ((Invoke-WebRequest $openLocation -Headers @{'X-Api-Key'='wrong'} -SkipHttpErrorCheck).StatusCode -eq 401) 'Location OpenAPI rejects invalid key'
    Assert-Test (!(Invoke-RestMethod "$openLocation`?tagId=123" -Headers $openHeaders).status) 'Location OpenAPI validates tag'
    $claims=@{iss='local';aud='local';exp=[DateTimeOffset]::UtcNow.ToUnixTimeSeconds()+600;jti=$guid;UserName='test';LoginName='test'}
    $utf8=[Text.Encoding]::UTF8
    $payload=(ConvertTo-Base64Url $utf8.GetBytes('{"alg":"HS256","typ":"JWT"}'))+'.'+(ConvertTo-Base64Url $utf8.GetBytes((ConvertTo-Json $claims)))
    $mac=[Security.Cryptography.HMACSHA256]::new($utf8.GetBytes($secret))
    $headers=@{Authorization="Bearer $payload.$(ConvertTo-Base64Url $mac.ComputeHash($utf8.GetBytes($payload)))"}
    $anon=Invoke-WebRequest "$base/GetRealtime" -SkipHttpErrorCheck
    Assert-Test ($anon.StatusCode -eq 401) 'Requires authentication'
    Assert-Test ((Invoke-LocationApi GetBindings).deviceGuid -eq $guid2) 'Upgrade preserves previous binding'
    $null=Invoke-LocationApi Unbind @{tagId='12345678';deviceGuid=$guid2}
    $binding=@{tagId='60826021';deviceId='D001'}
    $bound=Invoke-LocationApi Bind $binding
    Assert-Test ($bound.deviceGuid -eq $guid) 'Bind by device number'
    $null=Invoke-LocationApi Bind @{tagId='60826021';deviceGuid=$guid}
    $null=Invoke-LocationApi Bind @{tagId='60826021';deviceGuid=$guid2} $false
    $null=Invoke-LocationApi Bind @{tagId='00000123';deviceId='D001'} $false
    $null=Invoke-LocationApi Bind @{tagId='00000123';deviceId='D001';deviceGuid=$guid2} $false
    $null=Invoke-LocationApi Bind @{tagId='0000012X';deviceId='D002'} $false
    Assert-Test (@(Invoke-LocationApi GetBindings).Count -eq 1) 'Unique mapping, conflicting identifiers and invalid tag'
    $sender=[Net.Sockets.UdpClient]::new()
    $sender.Connect('127.0.0.1',$udpPort)
    $packet=[Convert]::FromHexString('4C4F434C2A00010001002160826068006176D5AF8440AAFDFF0FC46E6E400000000000C062400300000000000000')
    $null=$sender.Send($packet,$packet.Length)
    Start-Sleep -Milliseconds 500
    $row=Invoke-LocationApi 'GetRealtime?deviceId=D001'
    Assert-Test ($row.tagId -eq '60826021' -and $row.deviceGuid -eq $guid -and [math]::Round($row.x,2) -eq 661.98 -and [math]::Round($row.y,2) -eq 243.46 -and $row.z -eq 150) 'UDP to Redis to API'
    Assert-Test ((Invoke-LocationApi "GetRealtime?deviceGuid=$guid").deviceId -eq 'D001') 'Query by GUID'
    Assert-Test (!(Invoke-LocationApi 'GetRealtime?deviceId=D002')) 'Unbound device'
    [BitConverter]::GetBytes([double]-15.25).CopyTo($packet,14)
    $null=$sender.Send($packet,45)
    foreach ($index in 0,4,6,10,41) {
        $invalid=$packet.Clone()
        $invalid[$index]=255
        $null=$sender.Send($invalid,46)
    }
    [Convert]::FromHexString('23010000').CopyTo($packet,10)
    $null=$sender.Send($packet,46)
    Start-Sleep -Milliseconds 100
    $all=Invoke-LocationApi GetRealtime
    Assert-Test ($all.Count -eq 2 -and ($all | Where-Object tagId -eq '00000123').x -eq -15.25) 'Unbound tag and leading zeros'
    $snapshot=(Invoke-RestMethod $openLocation -Headers $openHeaders).data
    $unbound=$snapshot.list | Where-Object tagId -eq '00000123'
    $linked=$snapshot.list | Where-Object tagId -eq '60826021'
    Assert-Test ($snapshot.list.Count -eq 2 -and $unbound.tagId -ceq '00000123' -and !$unbound.deviceId -and $unbound.x -eq -15.25 -and $linked.deviceId -eq 'D001') 'Location OpenAPI preserves unbound tags and device mapping'
    Assert-Test ($snapshot.enabled -and $snapshot.ttlSeconds -eq 4 -and $unbound.unit -eq 'cm' -and ([DateTimeOffset]::Parse($unbound.expiresAt)-[DateTimeOffset]::Parse($unbound.receivedAt)).TotalSeconds -eq 4) 'Location OpenAPI exports UTC expiry and cm units'
    Assert-Test (@((Invoke-RestMethod "$openLocation`?tagId=00000123" -Headers $openHeaders).data.list).Count -eq 1) 'Location OpenAPI tag filter'
    for ($i=0; $i -lt 20; $i++) {
        $tags = Invoke-LocationApi GetTags
        if ($tags.Count -eq 3) { break }
        Start-Sleep -Milliseconds 100
    }
    $newTag=$tags | Where-Object tagId -eq '00000123'
    Assert-Test ($tags.Count -eq 3 -and $newTag -and !$newTag.deviceGuid) 'First valid UDP frame registers an unbound tag'
    Assert-Test ((Invoke-LocationApi 'GetRealtime?tagId=60826021').x -gt 660) 'Invalid packets ignored'
    [Convert]::FromHexString('21608260').CopyTo($packet,10)
    $null=$sender.Send($packet,46)
    Start-Sleep -Milliseconds 100
    Assert-Test ((Invoke-LocationApi "GetRealtime?deviceId=$guid").x -eq -15.25) 'Latest update replaces previous'
    Start-Sleep -Seconds 5
    Assert-Test (!(Invoke-LocationApi GetRealtime) -and @(Invoke-LocationApi GetBindings).Count -eq 1) 'TTL expires, binding persists'
    Assert-Test (@((Invoke-RestMethod $openLocation -Headers $openHeaders).data.list).Count -eq 0) 'Location OpenAPI emits empty snapshot after TTL'
    $null=Invoke-LocationApi Unbind @{tagId='60826021';deviceGuid=$guid2} $false
    $null=Invoke-LocationApi Unbind $binding
    Assert-Test (!(Invoke-LocationApi GetBindings)) 'Unbind'
    Assert-Test (@(Invoke-LocationApi GetTags).Count -eq 3) 'Unbind retains tags'
    $null=Invoke-LocationApi Bind @{tagId='00000123';deviceGuid=$guid2}
    $app.Kill($true)
    $app.WaitForExit()
    $app=Start-TestProcess dotnet @('Venus.WebApi.dll') $bin $envTest
    Wait-TestPort $webPort $app
    Assert-Test ((Invoke-LocationApi GetBindings).deviceGuid -eq $guid2) 'Binding persists across backend restart'
    [Convert]::FromHexString('23010000').CopyTo($packet,10)
    1..5 | ForEach-Object { $null=$sender.Send($packet,46) }
    Start-Sleep -Milliseconds 1300
    $after=Invoke-LocationApi GetTags
    $saved=$after | Where-Object tagId -eq '00000123'
    Assert-Test ($after.Count -eq 3 -and $saved.createDate -eq $newTag.createDate -and $saved.deviceGuid -eq $guid2) 'Repeated frames do not reset tag'
    Assert-Test ((Invoke-LocationApi 'GetRealtime?deviceId=D002').tagId -eq '00000123') 'Rebound device receives position'
    $redis.Kill($true)
    $redis.WaitForExit()
    Assert-Test (!(Invoke-RestMethod $openLocation -Headers $openHeaders -TimeoutSec 15).status) 'Location OpenAPI surfaces Redis failure'
    $app.Kill($true)
    $app.WaitForExit()
    $envTest.LocationUdp__Enabled='false'
    $app=Start-TestProcess dotnet @('Venus.WebApi.dll') $bin $envTest
    Wait-TestPort $webPort $app
    $disabled=(Invoke-RestMethod $openLocation -Headers $openHeaders).data
    Assert-Test (!$disabled.enabled -and @($disabled.list).Count -eq 0) 'Disabled location returns empty snapshot without Redis'
}
finally {
    if ($sender) { $sender.Dispose() }
    $processes.Reverse()
    foreach ($proc in $processes) {
        if (!$proc.HasExited) { $proc.Kill($true); $proc.WaitForExit() }
        $proc.Dispose()
    }
    if ($work.Parent.FullName -eq [IO.Path]::GetTempPath().TrimEnd('\','/') -and $work.Name -match '^ssk-loc-[0-9a-f-]{36}$') {
        Remove-Item -LiteralPath $work.FullName -Recurse -Force
    }
}
