# B 系统免登录跳转部署说明

本方案用于 B 系统是普通业务系统、没有统一身份平台的场景。B 后端通过长期 `ClientKey` 调用指挥箱的 `CreateLink` 接口，指挥箱返回一分钟有效且仅可使用一次的跳转地址。浏览器只会接触短期 code；业务接口仍使用指挥箱自身签发的 JWT。

## 1. 指挥箱配置

在 `.env.main` 中设置：

```dotenv
SSO_ENABLED=true
SSO_ISSUER=B-system
SSO_CLIENT_KEY=replace-with-a-random-long-secret
SSO_PUBLIC_ORIGIN=https://command.example.com:3000
SSO_ALLOW_AUTO_PROVISIONING=false
```

- `SSO_CLIENT_KEY` 是 B 后端与指挥箱之间的长期凭据，建议至少 32 个随机字节，不能提交到 Git、浏览器代码或 URL。
- `SSO_PUBLIC_ORIGIN` 是用户实际访问指挥箱的根地址，必须包含协议和非默认端口。
- `SSO_ISSUER` 用于标识 B 系统；通常保持 `B-system` 即可。
- `SSO_ALLOW_AUTO_PROVISIONING` 默认 `false`，只允许管理员事先绑定的用户进入。

重启 `netcore` 容器后生效。

## 2. 数据库升级和用户授权

对已部署数据库执行一次脚本：[zz_20261112000100_add_oidc_sso_user_mapping.sql](../mysql-initdb/zz_20261112000100_add_oidc_sso_user_mapping.sql)。脚本名称保留自首次迁移，实际字段适用于本方案。

将 B 系统用户 ID 绑定到本地账号：

```sql
UPDATE sys_user
SET SsoIssuer = 'B-system',
    SsoSubject = 'B系统用户唯一ID'
WHERE loginName = 'local-user-login-name';
```

`SsoIssuer + SsoSubject` 是用户唯一映射，不能用姓名代替。若开启 `SSO_ALLOW_AUTO_PROVISIONING=true`，首个成功调用会自动创建本地基础账户；生产环境建议保持关闭。

## 3. B 系统调用

用户点击 B 系统的“进入有限空间系统”按钮时，B 前端请求自己的后端；B 后端调用指挥箱：

```http
POST https://command.example.com:3000/api/Sso/CreateLink
X-Client-Key: {SSO_CLIENT_KEY}
Content-Type: application/json
```

```json
{
  "externalUserId": "b-user-10086",
  "userName": "张三",
  "target": "board"
}
```

可用页面：`board`、`ipadBoard`、`ledger`。服务端返回：

```json
{
  "status": true,
  "data": {
    "redirectUrl": "https://command.example.com:3000/#/sso/callback?code=...",
    "expiresIn": 60
  }
}
```

B 前端只需打开返回的地址：

```javascript
window.location.assign(result.data.redirectUrl)
```

## 4. 链路和安全要求

```text
用户点击 B 系统按钮
  -> B 后端用 X-Client-Key 调用 CreateLink
  -> 指挥箱验证 ClientKey 和本地用户授权
  -> 指挥箱返回 60 秒一次性 redirectUrl
  -> 浏览器打开 redirectUrl
  -> 指挥箱前端兑换 code，取得本系统 JWT 并进入目标页面
```

- `X-Client-Key` 只能由 B 后端保存和发送，不能放在 JavaScript、URL、移动端安装包或浏览器本地存储中。
- `redirectUrl` 只能给当前用户立即打开，过期或使用后会失效。
- 本系统 JWT 不会出现在 URL 中。
- B 系统传入用户信息不等于自动获得权限；指挥箱继续按本地 `sys_user` 映射和现有权限控制接口访问。
- 当前一次性 code 使用内存缓存，适用于单个 `netcore` 实例；未来横向扩容时应改为 Redis 分布式缓存。
