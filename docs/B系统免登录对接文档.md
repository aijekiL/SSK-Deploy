# B 系统免登录接口

## 创建跳转地址

```http
POST https://192.168.144.200:3000/api/Sso/CreateLink                                     //注：根据指挥箱实际的ip地址修改
Content-Type: application/json
X-Client-Key: B24D4014363B8B468F5CBF2AC6020CC59E6FF037497A5DC0F0BFE69C4A305BB4
```

请求体：

```json
{
  "externalUserId": "10086",
  "userName": "admin",
  "target": "board"
}
```

字段说明：

| 字段 | 说明 |
| --- | --- |
| `externalUserId` | B 系统用户唯一 ID。当前测试值：`10086`。 |
| `userName` | 当前测试值：`admin`。 |
| `target` | `board`：主指挥大屏；`ipadBoard`：移动端大屏；`ledger`：作业台账。 |

成功响应：

```json
{
  "status": true,
  "data": {
    "redirectUrl": "https://192.168.144.200:3000/#/sso/callback?code=...",
    "expiresIn": 60
  }
}
```

浏览器打开 `data.redirectUrl` 即可。链接 60 秒有效且只能使用一次。
