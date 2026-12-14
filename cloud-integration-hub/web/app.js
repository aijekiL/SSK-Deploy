(() => {
  const dashboardToken = '1A2B3C4D5E6F'
  const state = { project: null, staff: null, gas: [], alarms: [], streams: [], location: null, locationError: '', videoSignature: '', refreshing: false }
  const players = new Map()
  let timer = null
  let nextLocationExpiry = Infinity
  const $ = selector => document.querySelector(selector)
  const ui = { interval: $('#interval'), refresh: $('#refresh'), state: $('#state'), updated: $('#updated'), clock: $('#clock'), error: $('#error'), project: $('#project'), unit: $('#unit'), people: $('#people'), gasCount: $('#gas-count'), gasNote: $('#gas-note'), streamCount: $('#stream-count'), alarmNote: $('#alarm-note'), staffProject: $('#staff-project'), staff: $('#staff-list'), gas: $('#gas-list'), videos: $('#videos'), alarms: $('#alarms') }
  Object.assign(ui, { locationCount: $('#location-count'), locationNote: $('#location-note'), locationStatus: $('#location-status') })

  const escape = value => String(value ?? '—').replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]))
  const value = (item, suffix = '') => item === null || item === undefined || item === '' ? '—' : `${item}${suffix}`
  const time = item => !item ? '—' : (typeof item === 'string' && /^\d{4}-\d{2}-\d{2} /.test(item) ? item.slice(5) : new Date(item).toLocaleString('zh-CN', { hour12: false }))

  async function request (action, query = '') {
    const response = await fetch(`/api/OpenApi/${action}${query}`, { headers: { 'X-Access-Token': dashboardToken }, signal: AbortSignal.timeout(15000) })
    const data = await response.json().catch(() => null)
    if (!response.ok || !data?.status) throw new Error(data?.message || `请求失败（HTTP ${response.status}）`)
    return data.data
  }

  function showError (messages) { ui.error.hidden = messages.length === 0; ui.error.textContent = messages.length ? `接口异常：${messages.join('；')}` : '' }
  function restartPolling () { clearInterval(timer); timer = setInterval(refresh, Math.max(Number(ui.interval.value), 5) * 1000) }

  function updateClock () {
    if (ui.clock) ui.clock.textContent = new Date().toLocaleString('zh-CN', { hour12: false })
    if (Date.now() >= nextLocationExpiry) renderHelmets()
  }

  async function refresh () {
    if (state.refreshing) return
    state.refreshing = true; ui.refresh.disabled = true; ui.refresh.textContent = '刷新中…'
    const calls = [['CurrentProject', ''], ['StaffList', '?onSiteOnly=false&includeWatch=false'], ['GasLatest', '?recentMinutes=10'], ['Alarms', '?minutes=1440'], ['LiveStreams', ''], ['LocationLatest', '']]
    const results = await Promise.allSettled(calls.map(([action, query]) => request(action, query)))
    const errors = []
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        if (index === 5) state.locationError = result.reason.message
        return errors.push(`${calls[index][0]}：${result.reason.message}`)
      }
      if (index === 0) state.project = result.value
      if (index === 1) state.staff = result.value
      if (index === 2) state.gas = result.value?.list || []
      if (index === 3) state.alarms = result.value?.list || []
      if (index === 4) state.streams = result.value?.list || []
      if (index === 5) { state.location = result.value; state.locationError = '' }
    })
    showError(errors)
    ui.state.textContent = errors.length ? (results.some(result => result.status === 'fulfilled') ? '部分异常' : '连接失败') : '云端已同步'
    ui.state.className = `state ${errors.length ? 'pending' : 'online'}`
    render(); ui.updated.textContent = `更新于 ${new Date().toLocaleTimeString('zh-CN', { hour12: false })}`
    state.refreshing = false; ui.refresh.disabled = false; ui.refresh.textContent = '刷新数据'
  }

  function render () {
    const list = state.staff?.list || []; const abnormal = state.gas.filter(item => item.abnormal).length
    ui.project.textContent = state.project?.projectName || '暂无工程信息'; ui.unit.textContent = state.project?.unitName || '—'; ui.people.innerHTML = `${state.staff?.onSite ?? 0}<em>/ ${state.staff?.total ?? 0}</em>`
    ui.gasCount.textContent = state.gas.length; ui.gasNote.textContent = abnormal ? `${abnormal} 个气体异常` : (state.gas.length ? '气体数据正常' : '等待数据'); ui.streamCount.textContent = state.streams.length; ui.alarmNote.textContent = state.alarms.length ? `${state.alarms.length} 条近期告警` : '无近期告警'; ui.staffProject.textContent = state.staff?.projectName || state.project?.projectName || '—'
    ui.staff.innerHTML = list.length ? list.map(person => `<tr><td><b>${escape(person.name)}</b></td><td><i class="${person.status === 2 ? 'onsite' : 'offline'}">${escape(person.statusText)}</i></td><td>${escape(person.device1 || '未绑定')}</td><td>${escape(person.company || person.department)}</td></tr>`).join('') : '<tr><td colspan="4" class="empty">暂无人员监测数据</td></tr>'
    renderHelmets()
    ui.alarms.innerHTML = state.alarms.length ? state.alarms.slice(0, 8).map(item => `<div class="alarm"><b>!</b><span><strong>${escape(item.typeInfo || '设备告警')}</strong><small>${escape(item.name || '未关联人员')} · ${escape(item.deviceId)}</small></span><time>${escape(time(item.time))}</time></div>`).join('') : '<p class="empty">暂无安全帽告警</p>'
    renderVideos()
  }

  const deviceKey = id => String(id ?? '').trim()
  const coordinate = n => Number.isFinite(n) ? n.toLocaleString('zh-CN', { maximumFractionDigits: 2, useGrouping: false }) : '—'

  function renderHelmets () {
    const data = state.location
    const now = Date.now()
    const snapshotExpiry = Date.parse(data?.snapshotAt) + data?.ttlSeconds * 1000
    const stale = data?.isStale || !Number.isFinite(snapshotExpiry) || now >= snapshotExpiry
    nextLocationExpiry = stale ? Infinity : snapshotExpiry
    const tags = data?.list || []
    const holders = new Map((state.staff?.list || []).filter(p => p.status === 2 && deviceKey(p.device1)).map(p => [deviceKey(p.device1), p.name]))
    const helmets = state.gas.map(gas => ({ id: deviceKey(gas.deviceId), gas, locations: [] }))
    const byDevice = new Map(helmets.filter(h => h.id).map(h => [h.id, h]))
    let active = 0
    for (const tag of tags) {
      const id = deviceKey(tag.deviceId)
      let helmet = byDevice.get(id)
      if (!helmet) {
        helmet = { id, locations: [] }
        helmets.push(helmet)
        if (id) byDevice.set(id, helmet)
      }
      const expiry = Date.parse(tag.expiresAt)
      const expired = !data.enabled || stale || tag.isExpired || !Number.isFinite(expiry) || now >= expiry
      if (!expired) {
        active++
        nextLocationExpiry = Math.min(nextLocationExpiry, expiry)
      }
      helmet.locations.push({ tag, expired })
    }

    const issue = state.locationError ? '定位读取失败' : !data ? '等待定位数据同步' : !data.enabled ? '定位服务未启用' : stale ? '定位同步已过期' : ''
    ui.locationCount.textContent = !data || state.locationError ? '—' : active
    ui.locationNote.textContent = issue || `共 ${tags.length} 个标签 · ${tags.length - active} 个过期`
    ui.locationStatus.textContent = issue || `UWB 同步于 ${time(data.snapshotAt)}`
    ui.gas.innerHTML = helmets.length
      ? helmets.map(helmet => helmetCard(helmet, holders.get(helmet.id), issue)).join('')
      : `<p class="empty">暂无近 10 分钟的气体上报 · ${issue || '暂无有效定位'}</p>`
  }

  function helmetCard ({ id, gas, locations }, holder, issue) {
    const name = !id && !gas ? '未绑定设备' : holder || gas?.name || locations[0]?.tag.deviceName || '未关联人员'
    const status = gas ? `<span class="gas-status">${gas.abnormal ? '气体越限' : '气体正常'}</span>` : ''
    return `<article class="gas-card${gas?.abnormal ? ' abnormal' : ''}">
      <header><b>${escape(name)}</b>${status}</header>
      ${id ? `<small class="gas-device">设备 ${escape(id)}</small>` : ''}
      ${gas ? `<div class="gas-values">
        <span>氧气<strong>${escape(value(gas.o2, '%'))}</strong></span>
        <span>可燃气体<strong>${escape(value(gas.ch4, '%LEL'))}</strong></span>
        <span>硫化氢<strong>${escape(value(gas.h2s, ' ppm'))}</strong></span>
        <span>一氧化碳<strong>${escape(value(gas.co, ' ppm'))}</strong></span>
      </div>
      <div class="reading-time"><span>气体上报</span><time>${escape(time(gas.updateTime))}</time></div>`
      : id ? '<p class="missing-reading">暂无气体数据</p>' : ''}
      ${locations.length ? locations.map(locationRow).join('') : `<div class="helmet-location missing-reading">UWB · ${issue || '暂无有效定位'}</div>`}
    </article>`
  }

  function locationRow ({ tag, expired }) {
    const status = expired ? '已过期' : state.locationError ? '待确认' : '定位有效'
    const uncertain = expired || state.locationError
    return `<section class="helmet-location${uncertain ? ' expired' : ''}">
      <header><b>${escape(tag.type)} · ${escape(tag.tagId)}</b><i class="${uncertain ? 'offline' : 'onsite'}">${status}</i></header>
      <div class="location-coordinates">
        <span>楼层<strong>${escape(tag.floor)}</strong></span>
        <span>X (cm)<strong>${escape(coordinate(tag.x))}</strong></span>
        <span>Y (cm)<strong>${escape(coordinate(tag.y))}</strong></span>
        <span>Z (cm)<strong>${escape(coordinate(tag.z))}</strong></span>
      </div>
      <div class="reading-time"><span>${uncertain ? '上次定位' : '定位接收'}</span><time>${escape(time(tag.receivedAt))}</time></div>
    </section>`
  }

  function renderVideos () {
    const signature = state.streams.map(item => `${item.app}/${item.streamId}/${item.playUrls?.hls}`).join('|')
    if (signature === state.videoSignature) return
    players.forEach(player => player.close()); players.clear(); state.videoSignature = signature
    if (!state.streams.length) { ui.videos.innerHTML = '<p class="empty">当前没有云端推流</p>'; return }
    ui.videos.innerHTML = state.streams.map((item, index) => `<div class="card"><div id="player-${index}" class="player"><video autoplay muted playsinline controls></video><span hidden></span></div><footer><b>${escape(item.holder || '未关联人员')}</b><small>${escape(item.streamId)}</small></footer></div>`).join('')
    state.streams.forEach((item, index) => players.set(index, createPlayer($(`#player-${index}`), item.playUrls.hls)))
  }

  function createPlayer (container, url) {
    const video = container.querySelector('video'); const notice = container.querySelector('span'); let player; let retries = 0; let retryTimer; let stopped = false
    const retry = () => { if (stopped || retryTimer) return; if (retries >= 3) { notice.textContent = '视频连接失败'; notice.hidden = false; notice.classList.add('failed'); return }; retries++; retryTimer = setTimeout(() => { retryTimer = null; connect() }, 3000) }
    const connect = async () => {
      if (stopped) return
      player?.destroy(); player = null
      try {
        if (window.Hls?.isSupported()) {
          player = new window.Hls({ enableWorker: true, lowLatencyMode: true })
          player.loadSource(url); player.attachMedia(video)
          player.on(window.Hls.Events.MANIFEST_PARSED, () => { video.play().catch(() => {}); retries = 0 })
          player.on(window.Hls.Events.ERROR, (_, data) => { if (data.fatal) retry() })
        } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
          video.src = url; video.addEventListener('loadedmetadata', () => { video.play().catch(() => {}); retries = 0; notice.hidden = true }, { once: true })
        } else throw new Error('浏览器不支持 HLS')
      } catch (_) { retry() }
    }
    connect(); return { close: () => { stopped = true; clearTimeout(retryTimer); player?.destroy(); video.removeAttribute('src'); video.load() } }
  }

  ui.refresh.addEventListener('click', refresh); ui.interval.addEventListener('change', restartPolling); window.addEventListener('beforeunload', () => players.forEach(player => player.close()))
  updateClock(); setInterval(updateClock, 1000); restartPolling(); refresh()
})()
