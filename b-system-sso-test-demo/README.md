# B 系统 SSO 本机联调 Demo

这是一个模拟 B 系统的最小可运行 Demo。它不依赖 npm 包：浏览器访问 Demo 页面，Demo 的 Node.js 服务端携带长期 `ClientKey` 请求指挥箱 `CreateLink` 接口，随后浏览器跳转到指挥箱返回的一次性 URL。

## 联调前准备

1. 指挥箱完成本次 SSO 部署，并在运行环境配置：

   ```dotenv
   SSO_ENABLED=true
   SSO_CLIENT_KEY=双方约定的随机长字符串
   SSO_PUBLIC_ORIGIN=https://指挥箱实际对外地址:3000
   SSO_ALLOW_AUTO_PROVISIONING=false
   ```

2. 执行指挥箱数据库升级脚本 `mysql-initdb/zz_20261112000100_add_oidc_sso_user_mapping.sql`。
3. 将本 Demo 中测试用户的 `externalUserId` 绑定到指挥箱本地用户。例如测试张三（`10086`）：

   ```sql
   UPDATE sys_user
   SET SsoIssuer = 'B-system', SsoSubject = '10086'
   WHERE loginName = 'zhangsan';
   ```

4. 编辑本目录 `config.local.js`：
   - `commandBaseUrl` 填指挥箱实际对外地址，例如 `https://192.168.1.50:3000`。
   - `clientKey` 填与指挥箱 `SSO_CLIENT_KEY` 完全相同的值。
   - `users` 中的 `externalUserId` 与第 3 步绑定值保持一致。

`config.local.js` 已在本目录 `.gitignore` 中忽略，不能提交到仓库。

若指挥箱使用自签名、过期或与 IP 不匹配的 HTTPS 证书，本机联调可设置 `allowInsecureTls: true`。它只会让此 Demo 服务端忽略调用指挥箱时的证书错误；正式 B 系统必须保持 `false` 并使用有效证书。

## 启动

在本目录执行：

```powershell
node .\server.js
```

然后在本机浏览器打开 `http://127.0.0.1:5174`，选择测试用户和目标页面，点击“进入指挥箱系统”。

## 预期过程

```text
浏览器 -> Demo 服务端 -> 指挥箱 CreateLink
浏览器 <- 一次性 redirectUrl <- Demo 服务端
浏览器 -> 指挥箱 sso/callback -> 自动登录并进入目标页面
```

浏览器不会收到 `ClientKey`。若页面提示 `ClientKey 无效`，检查两端值是否完全一致；若提示禁止访问，检查 `SsoIssuer` 与 `SsoSubject` 的用户绑定。
