param(
    [string]$EnvFile = (Join-Path $PSScriptRoot '..\.env')
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path -LiteralPath $EnvFile)) { throw "未找到 $EnvFile，请先创建并填写 .env。" }

$settings = @{}
Get-Content -LiteralPath $EnvFile | ForEach-Object {
    $line = $_.Trim()
    if ($line -and -not $line.StartsWith('#') -and $line.Contains('=')) {
        $key, $value = $line -split '=', 2
        $settings[$key.Trim()] = $value.Trim()
    }
}

$required = 'CLOUD_PUBLIC_HOST', 'CLOUD_PUBLIC_SERVER_NAME', 'HTTPS_PORT', 'RTMP_PORT', 'GATEWAY_PORT', 'MEDIA_MTX_API_PORT', 'MEDIA_MTX_HLS_PORT'
foreach ($key in $required) {
    if ([string]::IsNullOrWhiteSpace($settings[$key]) -or $settings[$key] -like 'replace-with-*') { throw "请在 .env 填写 $key。" }
}

$replacements = @{
    '__CLOUD_PUBLIC_HOST__' = $settings.CLOUD_PUBLIC_HOST
    '__CLOUD_PUBLIC_SERVER_NAME__' = $settings.CLOUD_PUBLIC_SERVER_NAME
    '__HTTPS_PORT__' = $settings.HTTPS_PORT
    '__RTMP_PORT__' = $settings.RTMP_PORT
    '__GATEWAY_PORT__' = $settings.GATEWAY_PORT
    '__MEDIA_MTX_API_PORT__' = $settings.MEDIA_MTX_API_PORT
    '__MEDIA_MTX_HLS_PORT__' = $settings.MEDIA_MTX_HLS_PORT
    '__CERT_DIR__' = ((Join-Path $root 'certs') -replace '\\', '/')
    '__WEB_ROOT__' = ((Join-Path $root 'web') -replace '\\', '/')
}

$output = Join-Path $PSScriptRoot 'generated'
New-Item -ItemType Directory -Path $output -Force | Out-Null
foreach ($item in @(
    @{ Template = 'mediamtx.yml.template'; Output = 'mediamtx.yml' },
    @{ Template = 'nginx.conf.template'; Output = 'nginx.conf' }
)) {
    $content = Get-Content -LiteralPath (Join-Path $PSScriptRoot $item.Template) -Raw
    foreach ($replacement in $replacements.GetEnumerator()) { $content = $content.Replace($replacement.Key, $replacement.Value) }
    [System.IO.File]::WriteAllText((Join-Path $output $item.Output), $content, [System.Text.UTF8Encoding]::new($false))
}

Write-Host "已生成 $output\mediamtx.yml 和 nginx.conf。"
