# 开放接口实时监测联调台

本页适用于指挥箱本地 OpenAPI。可导入的规范见 [本地接口规范](../OpenApi-接口规范.json)。云端对接请使用 [云端接口规范](../OpenApi-云端接口规范.json)。标签定位可通过 Apifox 调用 `LocationLatest`，详见 [接口对接说明](open-api-contract.md)。

部署独立目录 `open-api-integration-monitor` 后，访问其 `index.html`：

```text
https://<静态站点地址>/index.html
```

页面不依赖平台登录。输入公网服务地址、`OpenApi:ApiKey` 和轮询间隔后即可开始联调；这些配置仅保存在当前浏览器会话中，关闭浏览器会话后自动失效。

页面通过 `X-Api-Key` 请求以下只读接口：

- `CurrentProject`：当前作业工程
- `StaffList`：人员在场状态、绑定安全帽与手表健康数据
- `GasLatest`：安全帽四合一气体检测数据及最新定位；`latitude` / `longitude` 为高德 GCJ-02 坐标。
- `Alarms`：近期安全帽告警
- `LiveStreams`：在线视频流

视频卡片使用接口返回的 `playUrls.webrtc` 进行只读 WebRTC 播放。要在电厂侧正常观看视频，浏览器必须可访问公网服务返回的 WebRTC 地址及其 UDP/TCP 媒体端口，并且应通过 HTTPS 访问页面。

本地预览：

```powershell
Set-Location open-api-integration-monitor
python -m http.server 8088
```

随后访问 `http://127.0.0.1:8088`，并在页面中填写要联调的完整 HTTPS 公网地址。
