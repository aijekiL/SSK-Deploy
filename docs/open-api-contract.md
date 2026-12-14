# OpenAPI 对接规范与环境差异

本说明按当前源码整理，更新日期：2026-12-13。云端访问地址已按现场提供的 `.env` 更新。接口名称相同不代表本地与云端具有相同的查询能力。

## 1. 选择导入文件

| 对接目标 | 可导入 Apifox / Swagger 的 OpenAPI 3.0.3 文件 | 访问地址 | 鉴权 |
|---|---|---|---|
| 指挥箱本地后端 | [OpenApi-接口规范.json](../OpenApi-接口规范.json)，版本 1.2.0 | 本机通常为 `http://127.0.0.1:9991`；远程访问需使用可达地址 | `X-Api-Key`，对应 `OpenApi:ApiKey` |
| 云端监测中心 | [OpenApi-云端接口规范.json](../OpenApi-云端接口规范.json)，版本 1.1.0 | `http://58.58.160.194:8445` | `X-Access-Token`，对应 Gateway 的 `dashboardToken` |

本地还兼容查询参数 `apiKey`，非空请求头优先。云端只接受读取请求头。云端规范已预填现场读取密钥，设备和人员为示例。

### 当前云端部署地址

| 用途 | 地址 |
|---|---|
| 系统主页 | `http://58.58.160.194:8445/` |
| 工程查询示例 | `http://58.58.160.194:8445/api/OpenApi/CurrentProject` |
| 视频列表 | `http://58.58.160.194:8445/api/OpenApi/LiveStreams` |
| 标签定位 | `http://58.58.160.194:8445/api/OpenApi/LocationLatest` |
| HLS 地址格式 | `http://58.58.160.194:8445/hls/live/{设备编号}/index.m3u8` |
| RTMP 地址格式 | `rtmp://58.58.160.194:19350/live/{设备编号}` |
| 指挥箱数据上报 | `http://58.58.160.194:8445/api/edge/ingest`，POST，使用 `X-Edge-Sync-Token` |

`CLOUD_PUBLIC_ORIGIN` 当前为 `http://`，所以此部署使用 HTTP；即使变量名仍叫 `HTTPS_PORT=8445`，也不能将调用地址改写为 HTTPS。修改该环境变量不会自动改变 Nginx 的 HTTP/TLS 监听方式，现有 HTTPS 配置模板也不能视为现场正在运行的配置。

`GATEWAY_PORT=8080`、`MEDIA_MTX_API_PORT=9997`、`MEDIA_MTX_HLS_PORT=8888` 用于云服务器内部服务，不作为第三方公开接口地址。`NATIVE_NGINX_HOME` 和 `NATIVE_MEDIA_MTX_HOME` 是服务器程序目录，不影响 API 路径。现场 `.env` 提供的 `EDGE_SYNC_TOKEN` 只用于数据上报；读取接口仍需单独使用 Gateway 的 `dashboardToken`。

所有读取接口使用 `GET /api/OpenApi/{Action}`，名称区分大小写。当前无一次获取全部内容的聚合接口，建议每 5～10 秒分别轮询。

## 2. 已有读取接口

| Action | 内容 | 本地查询参数 | 云端行为 |
|---|---|---|---|
| `CurrentProject` | 工程、单位、负责人、作业状态 | 无 | 最近工程快照 |
| `StaffList` | 人员、在场状态、入场时间、设备绑定、可选手表数据 | `projectId`、`onSiteOnly=false`、`includeWatch=true` | 最近人员快照，查询参数不生效 |
| `GasLatest` | O₂、CH₄、H₂S、CO、越限标记、定位、更新时间 | `projectId`、`recentMinutes=10` | 最近气体快照，查询参数不生效 |
| `Alarms` | 告警设备、人员、类型、描述、时间 | `projectId`、`minutes=1440` | 最近告警快照，查询参数不生效 |
| `LiveStreams` | 在线流标识、关联姓名、播放地址 | 无 | 实时查询云端 MediaMTX |
| `LocationLatest` | UWB/GNSS/BLE 标签坐标、绑定设备、有效期 | 本地可传 `tagId` | 最近定位快照，云端增加 `isStale`、`isExpired` |
| `WatchLatest` | 单个手表最新健康数据，兼容保留 | `staffId`、`watchImei` | 最近快照；默认同步未传标识，通常返回“未绑定手表” |

未指定 `projectId` 的本地查询优先取未删除且标记为当前的工程，再按创建时间倒序选择；无当前标记时可能取最近创建的工程。`LiveStreams` 本地列表不按工程过滤。

云端不执行查询参数筛选。例如 `StaffList?includeWatch=false` 不会剔除已缓存的手表字段，`Alarms?minutes=60` 也不会重新查询最近一小时。调用方可以在收到快照后筛选，但无法取得快照以外的记录。

## 3. 数据字段及范围

- 人员：`device1` 是绑定安全帽设备编号，可与气体 `deviceId`、视频 `streamId` 关联。编号必须按字符串处理。`status=2` 为在场，`1` 为登记中，当前接口将其他值显示为离场。`total` 是本次返回列表的人数。
- 气体：O₂ 单位 `%VOL`，CH₄ 为 `%LEL`，H₂S、CO 为 `ppm`。本地仅查询当前工程在场人员绑定的安全帽，取时间窗口内各设备最新记录，窗口内无记录的设备不返回。
- 定位：`latitude`、`longitude` 是字符串，缺失时为空字符串；`coordinateSystem` 固定为 `GCJ-02`。`locationType`、`gpsLevel` 是上游原始字符串，当前未定义稳定枚举。
- 缺测：气体数值可为 `null`。`abnormal=false` 仅表示已有数值未越限，不能据此判断数据完整、设备在线或当前安全。
- 告警：本地回看窗口默认 1440 分钟，限制为 1～43200 分钟；倒序最多 500 条，无分页。设备范围取相关进出记录。没有稳定告警 ID，不应仅按时间去重；`deviceId + type + time + typeInfo` 只能作为尽力去重组合。
- 时间：本地业务时间输出为 `yyyy-MM-dd HH:mm:ss`，不携带时区，接入双方应约定部署时区。云端业务数据保持原格式。
- 定位：`LocationLatest` 返回 8 位数字 `tagId`，保留前导零。`type` 为 `UWB`、`GNSS` 或 `BLE`，`floor` 为楼层，`x/y/z` 的单位为 `cm`。本地时间使用 UTC ISO 8601，默认 `ttlSeconds` 为 60 秒。`enabled=false` 表示定位服务未启用。云端每项增加 `isExpired`，整体增加 `isStale`。

## 4. 视频列表与播放

| 环境 | `playUrls` 字段 | 来源与限制 |
|---|---|---|
| 本地 | `rtsp`、`rtmp`、`httpFlv`、`webrtc` | ZLMediaKit 列表按 app/stream 去重；地址由后端公开地址配置构造，需确认网络可达及协议启用 |
| 云端 | `rtmp`、`hls` | MediaMTX 中 `ready=true` 且 `app=live` 的流；地址由云端公开地址配置构造 |

网页播放云端视频使用 `playUrls.hls`，例如通过 hls.js；HLS URL 是播放列表而非 MP4 文件。WebRTC URL 是信令入口，需完成 SDP 交换，不能直接赋给 `video.src`。多路视频返回多个 `data.list` 元素，没有固定两路的接口限制。当前 Gateway 未遍历 MediaMTX 列表的后续分页，大规模接入时需扩展。

云端 `holder` 从最近人员快照按设备编号匹配，当前未按在场状态筛选，可能过期或为空。当前 FFmpeg 转推默认去掉音频，不能承诺视频带声音。列表中存在一条流不代表浏览器一定能成功播放；仍取决于播放地址、编码及持续推流状态。

查询视频列表需要云端访问密钥；当前 Gateway 的 `/hls/` 代理本身不校验 `X-Access-Token`。RTMP 发布已配置为匿名，与数据读取/同步鉴权相互独立。第三方网页跨域调用还需部署端配置 CORS，当前 Gateway 未实现 CORS 响应或 OPTIONS 预检支持。

## 5. 快照、时效和错误处理

云端同步当前工程、全部人员（`includeWatch=true`）、近 10 分钟气体最新值、近 24 小时告警和最新标签定位等快照。

云端按分组覆盖快照，本轮未上传的分组保留旧值。多个指挥箱会覆盖同名分组，接口不提供完整历史。

`LocationLatest` 不按工程或人员状态过滤。未绑定标签也会返回，可用 `deviceId` 关联人员的 `device1`。坐标为定位引擎的厘米值，与气体接口的 GCJ-02 经纬度分开使用。标签超时后，本地列表不再返回该项，下一次成功同步的空列表会清除旧坐标。同步中断时，云端仍返回最后一次快照。仅当 `enabled=true`、`isStale=false`、`isExpired=false` 时使用该坐标。快照按 `snapshotAt + ttlSeconds` 判定，单个标签按 `expiresAt` 判定。

`LiveStreams.data.edgeReceivedAt` 名称虽包含 received，当前实现优先取上传的 `observedAt`，缺省才取云端接收时间。默认脚本上传 UTC ISO 8601 时间。它表示最近一批上传的整体时间，不能证明每个分组都已更新；气体还需检查各条 `updateTime`。人员和工程当前缺少独立的新鲜度字段。

| 情况 | 本地 | 云端 |
|---|---|---|
| 正常读取 | HTTP 200，检查 `status` | HTTP 200，检查 `status` |
| 业务失败 | 可能 HTTP 200、`status=false` | 原样快照也可能包含业务失败 |
| 密钥缺失或错误 | HTTP 401 | HTTP 401 |
| 本地服务端未配置密钥 | HTTP 500 | 不适用；Gateway 必要配置缺失可能直接启动失败 |
| 查询参数类型错误 | 可能 HTTP 400 / ProblemDetails | 查询参数不参与业务处理 |
| 尚未收到该组数据 | 不适用 | HTTP 503 |
| 查询 MediaMTX 失败 | 不适用 | HTTP 502 |
| 未知接口路径 | 框架路由错误 | HTTP 404 |

调用方需同时检查 HTTP 状态和响应中的 `status`，不要假设所有错误都有相同的 `code` 字段。

## 6. 与读取接口分开的运维接口

- `POST /api/edge/ingest` 是指挥箱上传快照的入口，需要 `X-Edge-Sync-Token`，不是第三方数据查询接口。`CloudSyncToken` 对应云端 `EDGE_SYNC_TOKEN`，不等于云端读取密钥。
- Gateway 内部 `GET /healthz` 可返回整体同步时间；模板 Nginx 没有为它配置专门的代理路由，不能假定公网同路径返回健康 JSON。

以上规范描述已有实现，不表示已新增筛选、历史查询、全量聚合、多指挥箱隔离或数据失效告警功能。
