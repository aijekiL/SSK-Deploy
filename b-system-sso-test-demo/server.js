const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')

const configPath = path.join(__dirname, 'config.local.js')
const config = fs.existsSync(configPath) ? require(configPath) : null
const indexHtml = fs.readFileSync(path.join(__dirname, 'index.html'))

// 本机联调可忽略指挥箱的过期/不匹配证书；该开关不得用于正式 B 系统。
if (config?.allowInsecureTls) {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'
  console.warn('警告：当前 Demo 已忽略指挥箱 HTTPS 证书校验，仅限本机联调。')
}

function isConfigured() {
  return Boolean(
    config &&
      /^https?:\/\//.test(config.commandBaseUrl || '') &&
      config.clientKey &&
      !config.clientKey.includes('replace-with') &&
      Array.isArray(config.users) &&
      config.users.length > 0
  )
}

function sendJson(response, statusCode, body) {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  })
  response.end(JSON.stringify(body))
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = ''
    request.on('data', chunk => {
      body += chunk
      if (body.length > 16 * 1024) {
        reject(new Error('请求体过大'))
        request.destroy()
      }
    })
    request.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'))
      } catch {
        reject(new Error('请求体不是有效 JSON'))
      }
    })
    request.on('error', reject)
  })
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`)

  if (request.method === 'GET' && url.pathname === '/') {
    response.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store'
    })
    response.end(indexHtml)
    return
  }

  if (request.method === 'GET' && url.pathname === '/api/demo/config') {
    sendJson(response, 200, {
      configured: isConfigured(),
      commandBaseUrl: config?.commandBaseUrl || '',
      users: (config?.users || []).map(({ externalUserId, userName }) => ({
        externalUserId,
        userName
      }))
    })
    return
  }

  if (request.method === 'POST' && url.pathname === '/api/demo/open-command') {
    if (!isConfigured()) {
      sendJson(response, 503, {
        message: '请先在 config.local.js 填写 commandBaseUrl、clientKey 和测试用户。'
      })
      return
    }

    try {
      const body = await readJson(request)
      const user = config.users.find(item => item.externalUserId === body.externalUserId)
      const allowedTargets = new Set(['board', 'ipadBoard', 'ledger'])
      if (!user || !allowedTargets.has(body.target)) {
        sendJson(response, 400, { message: '测试用户或目标页面无效。' })
        return
      }

      const commandUrl = new URL('/api/Sso/CreateLink', config.commandBaseUrl).toString()
      const commandResponse = await fetch(commandUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Client-Key': config.clientKey
        },
        body: JSON.stringify({ ...user, target: body.target })
      })
      const result = await commandResponse.json().catch(() => null)

      if (!commandResponse.ok || !result?.status || !result?.data?.redirectUrl) {
        sendJson(response, commandResponse.status || 502, {
          message: result?.message || '指挥箱未返回有效跳转地址。'
        })
        return
      }

      sendJson(response, 200, {
        redirectUrl: result.data.redirectUrl,
        expiresIn: result.data.expiresIn
      })
    } catch (error) {
      console.error('CreateLink failed:', error.message)
      sendJson(response, 502, { message: `调用指挥箱失败：${error.message}` })
    }
    return
  }

  sendJson(response, 404, { message: 'Not found' })
})

const port = config?.port || 5174
server.listen(port, '127.0.0.1', () => {
  console.log(`B 系统 SSO 测试 Demo 已启动：http://127.0.0.1:${port}`)
  if (!isConfigured()) {
    console.log('请先编辑 config.local.js 后重启服务。')
  }
})

