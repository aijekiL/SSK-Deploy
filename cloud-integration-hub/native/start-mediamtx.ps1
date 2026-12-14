param(
    [string]$MediaMtxHome
)

$ErrorActionPreference = 'Stop'
if ([string]::IsNullOrWhiteSpace($MediaMtxHome)) { throw '请提供 MediaMTX 独立目录，例如 -MediaMtxHome E:\ssk-cloud\mediamtx。' }
$exe = Join-Path $MediaMtxHome 'mediamtx.exe'
$config = Join-Path $MediaMtxHome 'mediamtx.yml'
if (-not (Test-Path -LiteralPath $exe)) { throw "未找到 $exe。请将 Windows 版 MediaMTX 解压到该目录。" }
if (-not (Test-Path -LiteralPath $config)) { throw "未找到 $config。请先复制 native\generated\mediamtx.yml 到此位置。" }
Push-Location $MediaMtxHome
try { & $exe $config } finally { Pop-Location }
