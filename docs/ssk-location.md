# SSK 实时定位部署与验收

适用于 Windows 服务器 192.168.144.52，定位引擎与 Docker Desktop 同机，SSK 后端为 .NET 8 的 netcore 容器。引擎继续向 127.0.0.1:40001 发送 UDP 二进制定位坐标 0.1。服务器不需要安装 Python。

## 更新已有系统

当前增量包按本工作区的 SSK 版本编译，包含工作区已有前后端改动。先确认现场基线一致，备份数据库、原 publish 和 Compose 配置。保留服务器原有的 wwwroot/config.js、appsettings.json、.env.main。将 ssk-location-v2.zip 解压到 D:\ssk，使目录为 D:\ssk\ssk-location-v2。以下 PowerShell 命令在 D:\ssk 执行。使用现场原有的 Compose 项目名称。

1. 如 loc_v01.exe 仍运行，按 Ctrl+C 释放端口。确认 MySQL 和 Redis 容器正常。旧表已有数据时也可以按顺序执行以下两条 SQL。第一条只在缺表时创建，第二条将旧版 DeviceId 设为可空并更新外键删除规则，保留原有绑定。末尾检查应显示 DeviceId 允许 NULL，外键为 ON DELETE SET NULL。若不符合，停止升级并核查现场表结构。

~~~powershell
Set-Location D:\ssk
foreach ($file in @('zz_20261213000100_location_binding.sql','zz_20261213000200_location_discovery.sql')) {
    Get-Content -Raw -Encoding UTF8 ".\ssk-location-v2\$file" | docker exec -i mysql sh -c 'MYSQL_PWD=$MYSQL_ROOT_PASSWORD mysql -uroot $MYSQL_DATABASE'
    if ($LASTEXITCODE -ne 0) { throw "SQL failed $file" }
}
'SHOW CREATE TABLE sm_locationbinding;' | docker exec -i mysql sh -c 'MYSQL_PWD=$MYSQL_ROOT_PASSWORD mysql -uroot $MYSQL_DATABASE'
~~~

2. 仓库最新版 docker-compose.main.yml 已含定位设置。使用旧现场配置时，在 netcore 的 environment 下合入补充文件中的 LocationUdp 三项，并在 ports 下合入 UDP 映射；也可以按下面命令长期叠加补充文件。已合入主文件时移除命令中第二组 -f 参数。确认现场 Connection__RedisConnectionString 指向 Redis 容器。定位模块独立使用该连接，不要求修改 SSK_USE_REDIS。

~~~powershell
$compose = @('compose', '--env-file', '.env.main', '-f', 'docker-compose.main.yml', '-f', '.\ssk-location-v2\docker-compose.location.yml')
docker @compose config --quiet
if ($LASTEXITCODE -ne 0) { throw 'Compose config failed' }
docker @compose stop netcore
if ($LASTEXITCODE -ne 0) { throw 'Stop failed' }
Copy-Item .\ssk-location-v2\publish\* .\publish\ -Recurse -Force -ErrorAction Stop
docker @compose up -d --no-deps --force-recreate netcore
docker port netcore 40001/udp
docker logs --tail 80 netcore
~~~

预期宿主机映射为 127.0.0.1:40001，容器日志出现定位 UDP 监听 0.0.0.0:40001。以后重建容器须沿用相同配置。回滚时停 netcore，恢复备份的 publish 和原 Compose 配置，再用原配置重建 netcore。可保留新增表。

## 页面验收

启动后等待定位引擎下一次有效上报，后台每秒处理新标签。用 Ctrl+F5 刷新页面，打开设备信息台账，选择设备行的“绑定标签”，搜索未绑定的八位标签并确认。刷新按钮可重新加载登记列表。已绑定设备可点击“解绑标签”确认解除，原标签会重新进入候选列表。更换设备前请先解绑。

~~~sql
SELECT TagId, DeviceId, CreateDate, ModifyDate FROM sm_locationbinding ORDER BY TagId;
~~~

首次有效上报新增一行，DeviceId 为空。绑定后存储设备 GUID，重复上报不改变记录。解绑后保留原行。即使坐标过期或重启 netcore，已登记标签和已有绑定仍可查询。旧版仅在 Redis 出现过的标签会在升级后第一次有效上报时登记。

## 登录与绑定

全部接口沿用 SSK 登录鉴权，使用 Authorization 请求头，格式为 Bearer 加空格和登录令牌。按现场 .env.main 的 SSK_PORT 调整端口。先查实时列表，确认能看到现场标签，再核实设备管理中的 DeviceNumber 和人员档案 Device1 一致。服务不会自动修改人员档案。

~~~powershell
$api = 'http://127.0.0.1:9991/api/Location'
$headers = @{ Authorization = 'Bearer ' + (Read-Host 'SSK token') }
Invoke-RestMethod "$api/GetRealtime" -Headers $headers | ConvertTo-Json -Depth 5
$number = Read-Host 'DeviceNumber'
$body = @{tagId='25120404'; deviceId=$number} | ConvertTo-Json
Invoke-RestMethod "$api/Bind" -Method Post -Headers $headers -ContentType 'application/json' -Body ([Text.Encoding]::UTF8.GetBytes($body))
Invoke-RestMethod "$api/GetRealtime?deviceId=$([uri]::EscapeDataString($number))" -Headers $headers | ConvertTo-Json -Depth 5
~~~

| 方法 | 路径 | 参数 |
| --- | --- | --- |
| POST | /api/Location/Bind | JSON 中传 tagId 和 deviceId 或 deviceGuid |
| POST | /api/Location/Unbind | 同上，标签与设备必须匹配 |
| GET | /api/Location/GetBindings | 全部绑定，含暂无坐标的设备 |
| GET | /api/Location/GetTags | 全部登记标签，含未绑定项，返回 tagId、deviceGuid、createDate |
| GET | /api/Location/GetRealtime | 可选 tagId、deviceId、deviceGuid，同时传入按交集过滤 |

tagId 必须是 8 位数字字符串，保留前导零。deviceId 为现场编号，也接受 GUID。deviceGuid 明确表示设备表主键。两者同时传入须对应同一设备。现场编号须非空且唯一。绑定一对一，重复提交相同关系成功，换绑前须解绑。人员 Device1 和设备编号之间按业务约定对应，不校验人员在场状态。修改设备编号后绑定仍跟随 GUID。

实时查询返回 SSK 标准响应，检查 status 和 message。data 为数组，每项含 tagId、deviceId、deviceGuid、deviceName、type、floor、x、y、z、unit、receivedAt。坐标单位 cm，时间为后端接收时间（UTC，ISO 8601）。未绑定标签也可按 tagId 查询，设备字段为空。定位失败帧不会覆盖最后一次成功定位。0.1 没有设备时间戳，以接收顺序为准。

Redis 键前缀为 ssk:location:v1:。默认 60 秒无有效数据即从实时结果消失，返回空数组。可在 .env.main 中配置 LOCATION_TTL_SECONDS（1 到 86400）并重建 netcore。Redis 故障期间不补历史数据，恢复后按新报文刷新。绑定保存在 MySQL，不随坐标过期。
