# 云端汇聚监测系统（MediaMTX + HLS）

第三方接口对接：[云端 OpenAPI 规范](../OpenApi-云端接口规范.json)（可导入 Apifox / Swagger）、[本地与云端对接说明](../docs/open-api-contract.md)。云端读取使用 `X-Access-Token`，与本地 `X-Api-Key` 和数据上报 `X-Edge-Sync-Token` 不同。定位数据通过 `LocationLatest` 同步，云端页面会显示 UWB 标签、绑定设备、楼层及 X/Y/Z 坐标。

这是独立的 Windows 云服务器部署包，不使用 Docker 或 FRP，不修改 `Manage-Frontend`、指挥箱本地后端或指挥箱本地 ZLMediaKit。

```text
安全帽 / 手表 → Mesh 局域网 → 指挥箱既有系统
                                      ├─ HTTPS 主动同步监测数据 → 云端 Gateway → 云端网页
                                      └─ RTMP 主动转推视频 → 云端 MediaMTX → HLS → 云端网页
```

安全帽与手表继续填写指挥箱的 Mesh/LAN 地址，绝不填写云端公网 IP。网页视频使用 HLS，通常有约 3 至 10 秒延迟；优点是不需要 WebRTC、UDP 或 ZLMediaKit 云端实例。

## 端口

| 端口 | 协议 | 用途 | 是否公网开放 |
|---:|---|---|---|
| `8445` | TCP | 网页、指挥箱 HTTPS 数据上报、HLS 视频 | 是 |
| `19350` | TCP | 指挥箱向云端 MediaMTX 主动 RTMP 转推 | 是，仅限指挥箱出口 IP 更好 |
| `8080` | TCP | Gateway 内部服务 | 否，仅 `127.0.0.1` |
| `8888` | TCP | MediaMTX HLS 内部服务 | 否，仅 `127.0.0.1` |
| `9997` | TCP | MediaMTX API 内部服务 | 否，仅 `127.0.0.1` |

不开放 `8000`、`8080`、`8081`、`8888`、`9997`、`7000`、`19991` 或任何数据库端口。

## 1. 云服务器所需程序

推荐目录：

```text
E:\ssk-cloud\
├─ nginx\                    Windows Nginx
├─ mediamtx\                 Windows x64 MediaMTX
└─ cloud-integration-hub\    本项目
```

需要准备：

1. 安装 Node.js 20 LTS，执行 `node --version` 应有版本输出。
2. 下载当前稳定版 Windows x64 MediaMTX（不要使用旧版 rtsp-simple-server），解压到 `E:\ssk-cloud\mediamtx`，确认有 `mediamtx.exe`。本包使用当前 MediaMTX 的 `/v3/paths/list` API。
3. 下载 Windows 版 Nginx，解压到 `E:\ssk-cloud\nginx`，确认有 `nginx.exe`。
4. 将本项目完整复制到 `E:\ssk-cloud\cloud-integration-hub`。
5. 放置有效 HTTPS 证书：

   ```text
   E:\ssk-cloud\cloud-integration-hub\certs\fullchain.pem
   E:\ssk-cloud\cloud-integration-hub\certs\privkey.pem
   ```

指挥箱会以无人值守方式 HTTPS 上报，因此证书必须有效、未过期，并匹配访问域名。例如：

```text
www.znsz.site → 58.58.160.194
https://www.znsz.site:8445
```

## 2. 云端配置

```powershell
Set-Location E:\ssk-cloud\cloud-integration-hub
Copy-Item .env.example .env
notepad .env
```

填写至少以下内容：

```ini
CLOUD_PUBLIC_ORIGIN=https://www.znsz.site:8445
CLOUD_PUBLIC_HOST=58.58.160.194
CLOUD_PUBLIC_SERVER_NAME=www.znsz.site

EDGE_SYNC_TOKEN=<指挥箱上报随机密钥>

HTTPS_PORT=8445
RTMP_PORT=19350
GATEWAY_PORT=8080
MEDIA_MTX_API_PORT=9997
MEDIA_MTX_HLS_PORT=8888
```

看板使用固定内置访问值，不需要网页输入。`EDGE_SYNC_TOKEN` 可用下列命令生成：

```powershell
([guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N'))
```

生成本项目所需的 Nginx 和 MediaMTX 配置：

```powershell
.\native\prepare-native.ps1
```

生成后的文件为：

```text
native\generated\mediamtx.yml
native\generated\nginx.conf
```

确认 `E:\ssk-cloud\nginx` 与 `E:\ssk-cloud\mediamtx` 是本项目专用目录后，复制配置：

```powershell
Copy-Item .\native\generated\mediamtx.yml E:\ssk-cloud\mediamtx\mediamtx.yml
Copy-Item .\native\generated\nginx.conf E:\ssk-cloud\nginx\conf\nginx.conf
```

## 3. 云端防火墙与安全组

在阿里云安全组放行：

```text
8445/TCP
19350/TCP
```

在 Windows 管理员 PowerShell 执行：

```powershell
Set-Location E:\ssk-cloud\cloud-integration-hub
.\scripts\add-cloud-firewall-rules.ps1 -HttpsPort 8445 -RtmpPort 19350
```

RTMP 发布不使用账号密码，因此安全组和 Windows 防火墙中的 `19350/TCP` 必须限制为指挥箱 WiFi 的公网出口 IP；测试阶段无法确定出口 IP 时才临时放宽，并在联调结束后立即收紧。

## 4. 启动云端服务

首次联调开三个 PowerShell 窗口。

启动 MediaMTX：

```powershell
Set-Location E:\ssk-cloud\cloud-integration-hub
.\native\start-mediamtx.ps1 -MediaMtxHome E:\ssk-cloud\mediamtx
```

启动 Gateway：

```powershell
Set-Location E:\ssk-cloud\cloud-integration-hub
node .\gateway\server.js
```

Gateway 会自动读取项目根目录的 `.env`，不需要在 PowerShell 中逐项设置环境变量。

启动 Nginx：

```powershell
Set-Location E:\ssk-cloud\cloud-integration-hub
.\native\start-nginx.ps1 -NginxHome E:\ssk-cloud\nginx
```

检查监听端口：

```powershell
Get-NetTCPConnection -State Listen -LocalPort 8445,19350,8080,8888,9997
```

预期 `8080`、`8888`、`9997` 均只监听 `127.0.0.1`；`19350` 和 `8445` 对外监听。

## 5. 指挥箱监测数据主动上报

将 `edge-sync` 目录复制到指挥箱，例如 `E:\ssk-edge-sync`：

```powershell
Set-Location E:\ssk-edge-sync
Copy-Item .\edge-sync.json.example .\edge-sync.json
notepad .\edge-sync.json
```

填写：

```json
{
  "LocalOpenApiBaseUrl": "http://127.0.0.1:9991",
  "LocalOpenApiKey": "<指挥箱本地 OpenAPI ApiKey>",
  "CloudIngestUrl": "https://www.znsz.site:8445/api/edge/ingest",
  "CloudSyncToken": "<与云端 EDGE_SYNC_TOKEN 完全相同>",
  "PollSeconds": 10
}
```

启动：

```powershell
powershell.exe -ExecutionPolicy Bypass -File .\sync-openapi.ps1
```

成功时会显示“已上报”。Gateway 将最新状态保存于云端 `data\edge-snapshots.json`。

## 6. 指挥箱视频主动转推

将 `edge-relay` 目录复制到指挥箱，例如 `E:\ssk-edge-relay`：

```powershell
Set-Location E:\ssk-edge-relay
Copy-Item .\edge-relay.json.example .\edge-relay.json
notepad .\edge-relay.json
```

配置示例：

```json
{
  "LocalZlmHttpBaseUrl": "http://127.0.0.1:8081",
  "LocalZlmSecret": "<指挥箱本地 ZLMediaKit api.secret>",
  "CloudRtmpBaseUrl": "rtmp://58.58.160.194:19350",
  "CloudRtmpPublishUser": "",
  "CloudRtmpPublishPassword": "",
  "App": "live",
  "PollSeconds": 10
}
```

启动：

```powershell
powershell.exe -ExecutionPolicy Bypass -File .\relay-streams.ps1
```

如果指挥箱本地 ZLMediaKit 的 `addStreamPusherProxy` 返回 `resource temporarily unavailable`，且云端 MediaMTX 没有任何连接日志，改用 FFmpeg 兜底转推。复制 `relay-ffmpeg.json.example` 为 `relay-ffmpeg.json`，确认 `LocalRtmpBaseUrl` 是指挥箱配置中的 RTMP 端口（本例为 `19351`），然后运行：

```powershell
Copy-Item .\relay-ffmpeg.json.example .\relay-ffmpeg.json
notepad .\relay-ffmpeg.json
powershell.exe -ExecutionPolicy Bypass -File .\relay-ffmpeg.ps1
```

FFmpeg 直接拉取 `rtmp://127.0.0.1:19351/live/<设备编号>`，再推送到云端 `19350`；它不会改动指挥箱原始视频流。默认 `VideoOnly=true`，使用 `-map 0:v:0 -c:v copy -an` 仅转发视频，用于规避 MediaMTX 的 `received a packet for audio track ..., but track is not set up` 断流。旧配置未填写 `VideoOnly` 时也默认启用。

从标准转推切换前，停止旧脚本并清除 ZLMediaKit 内的旧转推任务。单独按 Ctrl+C 停止旧脚本可能留下持续重试的任务；必要时在允许本地视频短暂中断时重启指挥箱 ZLMediaKit，待本地画面恢复后再启动 FFmpeg。详细步骤见 `../docs/云端监测中心现场操作手册.md` 的 5.2 节。

成功时会显示“已建立转推”。它不会停止安全帽到指挥箱的原始流，也不会修改指挥箱本地 ZLMediaKit 的 `externIP`。

## 7. 验证

1. 指挥箱本地页面仍可查看数据和视频。
2. 指挥箱同步脚本显示“已上报”。
3. 云端检查数据接收：

   ```powershell
   curl.exe http://127.0.0.1:8080/healthz
   ```

4. 指挥箱转推脚本显示“已建立转推”。云端检查流列表：

   ```powershell
   curl.exe http://127.0.0.1:9997/v3/paths/list
   ```

   输出中应存在名称类似 `live/设备编号`、且 `ready` 为 `true` 的条目。
5. 任意外网电脑打开：

   ```text
   https://www.znsz.site:8445
   ```

   网页会自动使用固定访问值，不再显示或要求输入访问密钥。视频正常启动后有数秒 HLS 缓冲延迟。

## 常见问题

- 指挥箱数据上报失败：检查有效证书、DNS、8445 安全组及 `EDGE_SYNC_TOKEN`。
- 发现未知视频流：立即收紧 `19350/TCP` 的安全组和 Windows 防火墙来源，仅保留指挥箱公网出口 IP。
- 云端流列表没有 `live/设备编号`：检查 `19350/TCP`、边缘转推脚本、本地 ZLMediaKit API。
- 云端有流、网页无法播放：浏览器直接访问 `https://www.znsz.site:8445/hls/live/设备编号/index.m3u8`，检查 Nginx 配置和 HLS 缓冲。该 URL 下载文本播放列表是正常的；网页由 hls.js 播放。
- 视频延迟过大：先确认网络和稳定性，再按 MediaMTX 官方文档缩短 `hlsSegmentCount` 或升级为 WebRTC 方案。

联调成功后，再通过 Windows 任务计划程序设置 `mediamtx.exe`、Gateway、Nginx、指挥箱同步脚本和指挥箱转推脚本开机启动。
