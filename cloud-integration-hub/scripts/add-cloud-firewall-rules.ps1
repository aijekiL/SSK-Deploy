param(
    [int]$HttpsPort = 8445,
    [int]$RtmpPort = 19350
)

$ErrorActionPreference = 'Stop'
$rules = @(
    @{ Name = 'SSK Cloud Dashboard HTTPS'; Port = $HttpsPort; Protocol = 'TCP' },
    @{ Name = 'SSK Cloud RTMP Ingest'; Port = $RtmpPort; Protocol = 'TCP' }
)

Get-NetFirewallRule -DisplayName 'SSK Cloud WebRTC TCP' -ErrorAction SilentlyContinue | Remove-NetFirewallRule
Get-NetFirewallRule -DisplayName 'SSK Cloud WebRTC UDP' -ErrorAction SilentlyContinue | Remove-NetFirewallRule

foreach ($rule in $rules) {
    Get-NetFirewallRule -DisplayName $rule.Name -ErrorAction SilentlyContinue | Remove-NetFirewallRule
    New-NetFirewallRule -DisplayName $rule.Name -Direction Inbound -Action Allow -Protocol $rule.Protocol -LocalPort $rule.Port | Out-Null
}

Write-Host '云端防火墙规则已创建。仍需在阿里云安全组放行对应端口，并将 1935 限制为指挥箱 WiFi 出口 IP。'
