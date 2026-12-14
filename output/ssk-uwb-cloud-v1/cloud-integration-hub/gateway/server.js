const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const { validateLocationSnapshot, cloudLocationSnapshot } = require('./location-snapshot')

loadEnvFile(process.env.ENV_FILE || path.join(__dirname, '..', '.env'))

const port = Number(process.env.PORT || 8080)
const edgeSyncToken = required('EDGE_SYNC_TOKEN')
const dashboardToken = '1A2B3C4D5E6F'
const publicOrigin = required('CLOUD_PUBLIC_ORIGIN').replace(/\/$/, '')
const publicHost = required('CLOUD_PUBLIC_HOST')
const rtmpPublicPort = process.env.RTMP_PUBLIC_PORT || required('RTMP_PORT')
const mediaMtxApiBase = (process.env.MEDIA_MTX_API_BASE_URL || `http://127.0.0.1:${required('MEDIA_MTX_API_PORT')}`).replace(/\/$/, '')
const mediaMtxHlsBase = new URL(process.env.MEDIA_MTX_HLS_BASE_URL || `http://127.0.0.1:${required('MEDIA_MTX_HLS_PORT')}`)
const actions = new Set(['CurrentProject', 'StaffList', 'GasLatest', 'Alarms', 'WatchLatest', 'LocationLatest'])
const dataDir = process.env.DATA_DIR || path.join(__dirname, 'data')
const dataFile = path.join(dataDir, 'edge-snapshots.json')
let state = loadState()

function required (name) {
  const value = process.env[name]
  if (!value || value.startsWith('replace-with-')) throw new Error(`${name} must be configured`)
  return value
}

function loadEnvFile (file) {
  let contents
  try {
    contents = fs.readFileSync(file, 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(`未找到环境文件：${file}`)
    throw error
  }
  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const separator = line.indexOf('=')
    if (separator < 1) continue
    const key = line.slice(0, separator).trim()
    const value = line.slice(separator + 1).trim()
    if (process.env[key] === undefined) process.env[key] = value
  }
}

function loadState () {
  try {
    const saved = JSON.parse(fs.readFileSync(dataFile, 'utf8'))
    return { receivedAt: saved.receivedAt || null, snapshots: saved.snapshots || {} }
  } catch (error) {
    if (error.code !== 'ENOENT') console.warn(`Cannot load stored edge data: ${error.message}`)
    return { receivedAt: null, snapshots: {} }
  }
}

function saveState () {
  fs.mkdirSync(dataDir, { recursive: true })
  const temporary = `${dataFile}.tmp`
  fs.writeFileSync(temporary, JSON.stringify(state))
  fs.renameSync(temporary, dataFile)
}

function json (response, statusCode, body) {
  response.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  response.end(JSON.stringify(body))
}

function readJson (request) {
  return new Promise((resolve, reject) => {
    let body = ''
    request.on('data', chunk => {
      body += chunk
      if (body.length > 2 * 1024 * 1024) reject(new Error('上报内容超过 2 MB 限制'))
    })
    request.on('end', () => {
      try { resolve(JSON.parse(body || '{}')) } catch { reject(new Error('上报内容不是有效 JSON')) }
    })
    request.on('error', reject)
  })
}

function hlsCookieForHttp (cookie) {
  // MediaMTX marks HLS session cookies as Secure and Partitioned. The browser
  // rejects those attributes over HTTP, but the session value must be kept.
  return cookie
    .replace(/;\s*secure\b/ig, '')
    .replace(/;\s*samesite=none\b/ig, '')
    .replace(/;\s*partitioned\b/ig, '')
}

function proxyHls (request, response, url) {
  const upstreamPath = `${url.pathname.slice('/hls'.length)}${url.search}`
  const upstreamRequest = http.request({
    hostname: mediaMtxHlsBase.hostname,
    port: mediaMtxHlsBase.port || 80,
    method: request.method,
    path: upstreamPath,
    headers: { ...request.headers, host: mediaMtxHlsBase.host }
  }, upstreamResponse => {
    const headers = { ...upstreamResponse.headers }
    if (typeof headers.location === 'string' && headers.location.startsWith('/live/')) {
      headers.location = `/hls${headers.location}`
    }
    if (Array.isArray(headers['set-cookie'])) {
      headers['set-cookie'] = headers['set-cookie'].map(hlsCookieForHttp)
    }
    response.writeHead(upstreamResponse.statusCode || 502, headers)
    upstreamResponse.pipe(response)
  })
  upstreamRequest.on('error', error => {
    if (!response.headersSent) json(response, 502, { status: false, message: `HLS 服务不可用：${error.message}` })
    else response.destroy(error)
  })
  request.pipe(upstreamRequest)
}

async function cloudLiveStreams () {
  const mediaResponse = await fetch(`${mediaMtxApiBase}/v3/paths/list`, { signal: AbortSignal.timeout(10000) }).then(response => response.json())
  if (!Array.isArray(mediaResponse?.items)) throw new Error('云端 MediaMTX 服务返回异常')
  const staff = state.snapshots.StaffList?.data?.list || []
  const holders = new Map(staff.filter(item => item.device1).map(item => [String(item.device1).trim(), item.name || '']))
  const seen = new Set()
  const list = mediaResponse.items.reduce((result, item) => {
    const name = String(item.name || '').replace(/^\/+|\/+$/g, '')
    const [app, ...rest] = name.split('/')
    const streamId = rest.join('/')
    const key = `${app}/${streamId}`
    if (!item.ready || app !== 'live' || !streamId || seen.has(key)) return result
    seen.add(key)
    result.push({ streamId, app, holder: holders.get(String(streamId).trim()) || '', playUrls: {
      rtmp: `rtmp://${publicHost}:${rtmpPublicPort}/${app}/${streamId}`,
      hls: `${publicOrigin}/hls/${app}/${streamId}/index.m3u8`
    } })
    return result
  }, [])
  return { status: true, message: '获取成功', data: { list, edgeReceivedAt: state.receivedAt } }
}

async function ingest (request, response) {
  if (request.headers['x-edge-sync-token'] !== edgeSyncToken) return json(response, 401, { status: false, message: '边缘同步密钥无效' })
  try {
    const payload = await readJson(request)
    if (!payload.snapshots || typeof payload.snapshots !== 'object') throw new Error('缺少 snapshots')
    let accepted = 0
    const updates = {}
    for (const [action, result] of Object.entries(payload.snapshots)) {
      if (!actions.has(action) || !result || typeof result !== 'object') continue
      if (action === 'LocationLatest') validateLocationSnapshot(result)
      updates[action] = result
      accepted++
    }
    if (!accepted) throw new Error('未收到受支持的 OpenAPI 数据')
    Object.assign(state.snapshots, updates)
    state.receivedAt = payload.observedAt || new Date().toISOString()
    saveState()
    json(response, 200, { status: true, message: '上报成功', data: { accepted, receivedAt: state.receivedAt } })
  } catch (error) {
    json(response, 400, { status: false, message: error.message })
  }
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`)
  if (url.pathname === '/healthz') return json(response, 200, { status: true, data: { edgeReceivedAt: state.receivedAt } })
  if (url.pathname.startsWith('/hls/')) return proxyHls(request, response, url)
  if (request.method === 'POST' && url.pathname === '/api/edge/ingest') return ingest(request, response)
  if (request.method !== 'GET' || !url.pathname.startsWith('/api/OpenApi/')) return json(response, 404, { status: false, message: '接口不存在' })
  if (request.headers['x-access-token'] !== dashboardToken) return json(response, 401, { status: false, message: '访问密钥无效' })
  const action = url.pathname.slice('/api/OpenApi/'.length)
  try {
    if (action === 'LiveStreams') return json(response, 200, await cloudLiveStreams())
    if (!actions.has(action)) return json(response, 404, { status: false, message: '不支持的开放接口' })
    const result = state.snapshots[action]
    if (!result) return json(response, 503, { status: false, message: '尚未收到指挥箱数据上报' })
    json(response, 200, action === 'LocationLatest' ? cloudLocationSnapshot(result) : result)
  } catch (error) {
    console.error(`[${new Date().toISOString()}] ${action}:`, error.message)
    json(response, 502, { status: false, message: error.message })
  }
})

server.listen(port, '127.0.0.1', () => console.log(`cloud gateway listening on 127.0.0.1:${port}`))
