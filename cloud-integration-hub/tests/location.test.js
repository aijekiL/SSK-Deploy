const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const net = require('node:net')
const http = require('node:http')
const { spawn } = require('node:child_process')
const { once } = require('node:events')
const vm = require('node:vm')
const { cloudLocationSnapshot } = require('../gateway/location-snapshot')

function snapshot (now = Date.now()) {
  return { status: true, message: '获取成功', data: {
    enabled: true, ttlSeconds: 60, snapshotAt: new Date(now).toISOString(),
    list: [{ tagId: '00000123', deviceId: null, deviceGuid: null, deviceName: null,
      type: 'UWB', floor: 1, x: -15.25, y: 243.46, z: 150, unit: 'cm',
      receivedAt: new Date(now - 1000).toISOString(), expiresAt: new Date(now + 59000).toISOString() }]
  } }
}

test('expiry is per tag and does not mutate the persisted snapshot', () => {
  const now = Date.now(); const result = snapshot(now)
  assert.equal(cloudLocationSnapshot(result, now).data.list[0].isExpired, false)
  assert.equal(cloudLocationSnapshot(result, now + 59000).data.list[0].isExpired, true)
  assert.equal(cloudLocationSnapshot(result, now + 60000).data.isStale, true)
  assert.equal(result.data.list[0].isExpired, undefined)
  assert.equal(result.data.list[0].tagId, '00000123')
  const invalid = snapshot(); invalid.data.list[0].expiresAt = 'invalid'
  assert.throws(() => cloudLocationSnapshot(invalid))
})

test('gateway ingestion, auth, expiry, clearing and persistence', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ssk-cloud-location-'))
  const envFile = path.join(root, '.env'); fs.writeFileSync(envFile, '# isolated test\n')
  const reservation = net.createServer()
  reservation.listen(0, '127.0.0.1'); await once(reservation, 'listening')
  const port = reservation.address().port
  await new Promise(resolve => reservation.close(resolve))
  const base = `http://127.0.0.1:${port}`
  let child
  async function stop () {
    if (child && child.exitCode === null && child.signalCode === null) { const done = once(child, 'exit'); child.kill(); await done }
  }
  t.after(async () => { await stop(); fs.rmSync(root, { recursive: true, force: true }) })
  async function start () {
    child = spawn(process.execPath, [path.resolve(__dirname, '../gateway/server.js')], {
      windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, ENV_FILE: envFile, DATA_DIR: root, PORT: String(port),
        EDGE_SYNC_TOKEN: 'test-sync-only', CLOUD_PUBLIC_ORIGIN: base, CLOUD_PUBLIC_HOST: '127.0.0.1',
        RTMP_PORT: '19350', MEDIA_MTX_API_PORT: '9997', MEDIA_MTX_HLS_PORT: '8888' }
    })
    let ready = false
    for (let i = 0; i < 100; i++) {
      try { if ((await fetch(`${base}/healthz`)).ok) { ready = true; break } } catch {}
      if (child.exitCode !== null) throw new Error('Test gateway exited')
      await new Promise(resolve => setTimeout(resolve, 50))
    }
    assert.equal(ready, true)
  }
  const headers = { 'X-Access-Token': '1A2B3C4D5E6F' }
  const read = () => fetch(`${base}/api/OpenApi/LocationLatest`, { headers })
  const push = (snapshots, token = 'test-sync-only') => fetch(`${base}/api/edge/ingest`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Edge-Sync-Token': token },
    body: JSON.stringify({ snapshots })
  })
  await start()
  assert.equal((await fetch(`${base}/api/OpenApi/LocationLatest`)).status, 401)
  assert.equal((await read()).status, 503)
  assert.equal((await push({ LocationLatest: snapshot() }, 'wrong')).status, 401)
  if (process.platform === 'win32') {
    const sample = snapshot()
    sample.data.list[0].deviceName = '安全帽一号'
    const local = http.createServer((req, res) => {
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      if (req.headers['x-api-key'] !== 'test-local') return res.writeHead(401).end()
      res.end(JSON.stringify(req.url === '/api/OpenApi/LocationLatest' ? sample : { status: true, data: { list: [] } }))
    })
    local.listen(0, '127.0.0.1'); await once(local, 'listening')
    t.after(() => local.close())
    const config = path.join(root, 'edge.json')
    fs.writeFileSync(config, JSON.stringify({
      LocalOpenApiBaseUrl: `http://127.0.0.1:${local.address().port}`, LocalOpenApiKey: 'test-local',
      CloudIngestUrl: `${base}/api/edge/ingest`, CloudSyncToken: 'test-sync-only', PollSeconds: 10
    }))
    async function syncOnce () {
      const script = path.resolve(__dirname, '../edge-sync/sync-openapi.ps1')
      const proc = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command',
        'function Start-Sleep { exit 0 }; & $env:TEST_SYNC_SCRIPT -ConfigPath $env:TEST_SYNC_CONFIG'], {
        windowsHide: true, timeout: 20000, env: { ...process.env, TEST_SYNC_SCRIPT: script, TEST_SYNC_CONFIG: config }
      })
      let output = ''
      proc.stdout.on('data', chunk => { output += chunk })
      proc.stderr.on('data', chunk => { output += chunk })
      const [code] = await once(proc, 'close')
      assert.equal(code, 0, output)
      assert.match(output, /Uploaded 6 data groups/, output)
      return (await (await read()).json()).data
    }
    const synced = await syncOnce()
    assert.equal(synced.list[0].deviceName, '安全帽一号')
    assert.equal(synced.list[0].tagId, '00000123')
    assert.equal(synced.list[0].isExpired, false)
    sample.data.list = []
    assert.deepEqual((await syncOnce()).list, [])
  }
  assert.equal((await push({ LocationLatest: snapshot() })).status, 200)
  let data = (await (await read()).json()).data
  assert.equal(data.list[0].tagId, '00000123'); assert.equal(data.list[0].isExpired, false)
  const old = snapshot(Date.now() - 120000)
  await push({ LocationLatest: old })
  await push({ CurrentProject: { status: true, data: { projectName: 'Other group updated' } } })
  data = (await (await read()).json()).data
  assert.equal(data.isStale, true); assert.equal(data.list[0].isExpired, true)
  await stop(); await start()
  assert.equal((await (await read()).json()).data.list[0].isExpired, true)
  const bad = snapshot(); bad.data.list[0].tagId = 123
  assert.equal((await push({ LocationLatest: bad })).status, 400)
  assert.equal((await (await read()).json()).data.list[0].tagId, '00000123')
  const empty = snapshot(); empty.data.list = []
  await push({ LocationLatest: empty })
  assert.deepEqual((await (await read()).json()).data.list, [])
  empty.data.enabled = false
  await push({ LocationLatest: empty })
  assert.equal((await (await read()).json()).data.enabled, false)
})

test('dashboard distinguishes current, expired, empty, disabled and failed location data', async () => {
  let now = Date.now(); let result = snapshot(now); let fail = false
  const gas = []
  const staff = []
  const html = fs.readFileSync(path.join(__dirname, '../web/index.html'), 'utf8')
  assert.match(html, /<h2>智能安全帽<\/h2>/)
  assert.doesNotMatch(html, /location-panel|location-list/)
  const elements = new Map()
  function element (id) {
    assert.ok(html.includes('id="' + id.slice(1) + '"'), 'Missing dashboard element ' + id)
    if (!elements.has(id)) elements.set(id, { textContent: '', innerHTML: '', value: '10',
      classList: { toggle () {} }, addEventListener (type, callback) { this[type] = callback } })
    return elements.get(id)
  }
  const timers = []
  class Clock extends Date { constructor (...args) { super(...(args.length ? args : [now])) } static now () { return now } }
  const context = { Date: Clock, Map, AbortSignal, setTimeout, clearTimeout,
    setInterval: (fn, ms) => { timers.push({ fn, ms }); return timers.length }, clearInterval () {},
    document: { querySelector: element }, window: { addEventListener () {} },
    fetch: async url => {
      if (url.includes('LocationLatest')) return { ok: !fail, json: async () => fail ? { status: false, message: '定位读取失败' } : result }
      const list = url.includes('GasLatest') ? gas : url.includes('StaffList') ? staff : []
      return { ok: true, json: async () => ({ status: true, data: { list } }) }
    }
  }
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../web/app.js'), 'utf8'), context)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(element('#location-count').textContent, 1)
  assert.match(element('#gas-list').innerHTML, /00000123/)
  assert.match(element('#gas-list').innerHTML, /未绑定设备/)
  now += 60000; timers.find(t => t.ms === 1000).fn()
  assert.equal(element('#location-count').textContent, 0)
  assert.match(element('#gas-list').innerHTML, /已过期/)
  fail = true; await element('#refresh').click()
  assert.equal(element('#location-count').textContent, '—')
  assert.match(element('#location-status').textContent, /读取失败/)
  fail = false; result = snapshot(now); result.data.list = []
  await element('#refresh').click()
  assert.match(element('#gas-list').innerHTML, /暂无有效定位/)
  result.data.enabled = false; await element('#refresh').click()
  assert.match(element('#gas-list').innerHTML, /定位服务未启用/)

  result = snapshot(now)
  const tag = result.data.list[0]
  result.data.list = [
    { ...tag, deviceId: 'B', tagId: '00000002', floor: 0, y: 0 },
    { ...tag, deviceId: ' A ', tagId: '00000001' },
    { ...tag, deviceId: 'C', tagId: '00000003' },
    tag, { ...tag, tagId: '00000456' }
  ]
  gas.push({ deviceId: 'A', name: '甲', o2: 20.9 }, { deviceId: 'B', name: '乙', ch4: 0, abnormal: true }, { deviceId: 'D', co: 0 })
  staff.push({ device1: 'C', name: '丙', status: 2 })
  await element('#refresh').click()
  const cards = element('#gas-list').innerHTML.match(/<article[\s\S]*?<\/article>/g)
  assert.equal(cards.length, 6)
  assert.match(cards[0], /甲[\s\S]*20.9%[\s\S]*00000001/)
  assert.doesNotMatch(cards[0], /00000002/)
  assert.match(cards[1], /乙[\s\S]*气体越限[\s\S]*0%LEL[\s\S]*00000002/)
  assert.match(cards[1], /楼层<strong>0<\/strong>[\s\S]*-15.25[\s\S]*Y \(cm\)<strong>0<\/strong>/)
  assert.match(cards[2], /0 ppm[\s\S]*暂无有效定位/)
  assert.match(cards[3], /丙[\s\S]*暂无气体数据[\s\S]*00000003/)
  assert.match(cards[4], /未绑定设备[\s\S]*00000123/)
  assert.match(cards[5], /未绑定设备[\s\S]*00000456/)
  fail = true
  await element('#refresh').click()
  assert.match(element('#gas-list').innerHTML, /20.9%[\s\S]*待确认/)
  assert.doesNotMatch(element('#gas-list').innerHTML, /定位有效/)
})
