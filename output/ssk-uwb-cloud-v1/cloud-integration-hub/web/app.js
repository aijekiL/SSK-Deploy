(() => {
  const dashboardToken = '1A2B3C4D5E6F'
  const state = { project: null, staff: null, gas: [], alarms: [], streams: [], location: null, locationError: '', videoSignature: '', refreshing: false }
  const players = new Map()
  let timer = null
  let nextLocationExpiry = Infinity
  const $ = selector => document.querySelector(selector)
  const ui = { interval: $('#interval'), refresh: $('#refresh'), state: $('#state'), updated: $('#updated'), clock: $('#clock'), error: $('#error'), project: $('#project'), unit: $('#unit'), people: $('#people'), gasCount: $('#gas-count'), gasNote: $('#gas-note'), streamCount: $('#stream-count'), alarmNote: $('#alarm-note'), staffProject: $('#staff-project'), staff: $('#staff-list'), gas: $('#gas-list'), videos: $('#videos'), alarms: $('#alarms') }
  Object.assign(ui, { locations: $('#location-list'), locationCount: $('#location-count'), locationNote: $('#location-note'), locationStatus: $('#location-status') })

  const escape = value => String(value ?? '—').replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]))
  const value = (item, suffix = '') => item === null || item === undefined || item === '' ? '—' : `${item}${suffix}`
  const time = item => !item ? '—' : (typeof item === 'string' && /^\d{4}-\d{2}-\d{2} /.test(item) ? item.slice(5) : new Date(item).toLocaleString('zh-CN', { hour12: false }))
  const locationType = value => ({ 0: '基站定位', 1: 'GPS', 2: 'Wi-Fi' }[String(value)] || (value ? String(value) : '—'))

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
    if (Date.now() >= nextLocationExpiry) renderLocations()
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
    ui.gas.innerHTML = state.gas.length ? state.gas.map(item => `<article class="gas-card ${item.abnormal ? 'abnormal' : ''}"><header><b>${escape(item.name || '未关联人员')}</b><span class="gas-status">${item.abnormal ? '气体越限' : '监测正常'}</span></header><small class="gas-device">设备 ${escape(item.deviceId)}</small><div class="gas-values"><span>氧气 <strong>${escape(value(item.o2, '%'))}</strong></span><span>可燃气体 <strong>${escape(value(item.ch4, '%LEL'))}</strong></span><span>硫化氢 <strong>${escape(value(item.h2s, ' ppm'))}</strong></span><span>一氧化碳 <strong>${escape(value(item.co, ' ppm'))}</strong></span></div><footer><span>${escape(locationType(item.locationType))}</span><time>${escape(time(item.updateTime))}</time></footer></article>`).join('') : '<p class="empty">暂无近 10 分钟的气体上报</p>'
    ui.alarms.innerHTML = state.alarms.length ? state.alarms.slice(0, 8).map(item => `<div class="alarm"><b>!</b><span><strong>${escape(item.typeInfo || '设备告警')}</strong><small>${escape(item.name || '未关联人员')} · ${escape(item.deviceId)}</small></span><time>${escape(time(item.time))}</time></div>`).join('') : '<p class="empty">暂无安全帽告警</p>'
    renderVideos()
    renderLocations()
  }

  function renderLocations () {
    const data = state.location
    nextLocationExpiry = Infinity
    if (!data) {
      ui.locationCount.textContent = '—'; ui.locationNote.textContent = state.locationError ? '定位读取失败' : '等待定位数据'
      ui.locationStatus.textContent = state.locationError ? '暂不可用' : '等待同步'
      ui.locations.innerHTML = `<p class="empty">${escape(state.locationError || '等待定位数据同步')}</p>`
      return
    }
    const now = Date.now()
    const snapshotExpiry = Date.parse(data.snapshotAt) + data.ttlSeconds * 1000
    const stale = data.isStale || !Number.isFinite(snapshotExpiry) || now >= snapshotExpiry
    if (!stale) nextLocationExpiry = snapshotExpiry
    const expired = item => !data.enabled || stale || item.isExpired || !Number.isFinite(Date.parse(item.expiresAt)) || now >= Date.parse(item.expiresAt)
    const list = data.list || []
    const active = list.filter(item => !expired(item)).length
    ui.locationCount.textContent = state.locationError ? '—' : active
    ui.locationNote.textContent = state.locationError ? '定位读取失败' : !data.enabled ? '定位服务未启用' : stale ? '同步已过期' : `共 ${list.length} 个标签 · ${list.length - active} 个过期`
    ui.locationStatus.textContent = state.locationError ? '读取失败 · 保留上次数据' : stale ? '等待重新同步' : `同步于 ${time(data.snapshotAt)}`
    const holders = new Map((state.staff?.list || []).filter(p => p.status === 2 && p.device1).map(p => [String(p.device1).trim(), p.name]))
    const coordinate = n => Number.isFinite(n) ? n.toLocaleString('zh-CN', { maximumFractionDigits: 2, useGrouping: false }) : '—'
    ui.locations.innerHTML = list.length ? list.map(item => {
      const old = expired(item)
      if (!old) nextLocationExpiry = Math.min(nextLocationExpiry, Date.parse(item.expiresAt))
      const status = old ? '已过期' : state.locationError ? '待确认' : '有效'
      return `<article class="location-card ${old ? 'expired' : ''}"><header><b>${escape(item.tagId)}</b><i class="location-badge ${old || state.locationError ? 'offline' : 'onsite'}">${status}</i></header><p>${escape(item.deviceId ? `${holders.get(item.deviceId) || item.deviceName || '已绑定设备'} · ${item.deviceId}` : '未绑定设备')}</p><p>${escape(item.type)} · 楼层 ${escape(item.floor)}</p><div class="location-coordinates"><span>X<strong>${escape(coordinate(item.x))}</strong></span><span>Y<strong>${escape(coordinate(item.y))}</strong></span><span>Z<strong>${escape(coordinate(item.z))}</strong></span></div><footer>${old ? '最后坐标' : '接收时间'} · ${escape(time(item.receivedAt))}</footer></article>`
    }).join('') : `<p class="empty">${escape(state.locationError || (!data.enabled ? '定位服务未启用' : stale ? '定位同步已过期，等待新数据' : '暂无有效定位；标签尚未上报或坐标已过期'))}</p>`
  }

  function renderVideos () {
    const signature = state.streams.map(item => `${item.app}/${item.streamId}/${item.playUrls?.hls}`).join('|')
    if (signature === state.videoSignature) return
    players.forEach(player => player.close()); players.clear(); state.videoSignature = signature
    ui.videos.classList.toggle('single-video', state.streams.length === 1)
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
