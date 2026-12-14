# 开放接口实时监测联调台

这是独立于既有业务前端的纯静态联调系统；不依赖 `Manage-Frontend`、不需要 Node.js 构建，也不包含任何 ApiKey。

## 使用

将本目录部署到任意 HTTPS 静态 Web 服务器后，打开 `index.html`。在页面中输入：

1. 公网服务地址，例如 `https://example.com:3000`；
2. 平台分配的 OpenApi ApiKey；
3. 轮询间隔（建议 5～10 秒）。

配置只写入浏览器 `sessionStorage`，不会写入源码或浏览器持久化存储。

页面使用以下只读接口：`CurrentProject`、`StaffList`、`GasLatest`、`Alarms`、`LiveStreams`。视频使用 `LiveStreams` 返回的 `playUrls.webrtc` 进行 WebRTC 拉流播放。

## 本地预览

可用任意静态文件服务启动本目录；例如已安装 Python 时：

```powershell
Set-Location E:\Iot\SSK-Deploy20260304\open-api-integration-monitor
python -m http.server 8088
```

访问 `http://127.0.0.1:8088`。生产环境必须使用 HTTPS，且浏览器须可访问服务端返回的 WebRTC 信令和媒体端口。
