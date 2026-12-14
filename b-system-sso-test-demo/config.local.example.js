/**
 * 将此内容填写到 config.local.js。真实 ClientKey 仅保留在该本地文件中。
 */
module.exports = {
  port: 5174,
  commandBaseUrl: 'https://指挥箱域名或IP:3000',
  clientKey: '双方约定的随机长字符串',
  // 仅本机联调时可设为 true；正式 B 系统必须为 false。
  allowInsecureTls: false,
  users: [
    {
      externalUserId: '10086',
      userName: '张三'
    }
  ]
}

