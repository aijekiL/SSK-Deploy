param(
    [string]$NginxHome
)

$ErrorActionPreference = 'Stop'
if ([string]::IsNullOrWhiteSpace($NginxHome)) { throw '请提供 Nginx 独立目录，例如 -NginxHome E:\ssk-cloud\nginx。' }
$exe = Join-Path $NginxHome 'nginx.exe'
$config = Join-Path $NginxHome 'conf\nginx.conf'
if (-not (Test-Path -LiteralPath $exe)) { throw "未找到 $exe。请将 Windows 版 Nginx 解压到该目录。" }
if (-not (Test-Path -LiteralPath $config)) { throw "未找到 $config。请先复制 native\generated\nginx.conf 到此位置。" }
& $exe -p "$NginxHome\" -c 'conf/nginx.conf' -t
if ($LASTEXITCODE -ne 0) { throw 'Nginx 配置校验失败，未启动。' }
& $exe -p "$NginxHome\" -c 'conf/nginx.conf'
