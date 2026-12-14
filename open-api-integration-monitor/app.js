(() => {
  'use strict'

  const SESSION_KEY = 'open-api-integration-monitor-settings'
  const requestTimeout = 15000
  const state = { project: null, staff: null, gas: [], alarms: [], streams: [], refreshing: false, connected: false, videoSignature: '' }
  const videoPlayers = new Map()
  let pollTimer = null

  const $ = (selector) => document.querySelector(selector)
  const elements = {
    baseUrl: $('#base-url'), apiKey: $('#api-key'), interval: $('#interval-seconds'), refresh: $('#refresh-button'), clear: $('#clear-settings'),
    connection: $('#connection-state'), updated: $('#last-updated'), errors: $('#error-banner'),
    projectName: $('#project-name'), projectUnit: $('#project-unit'), staffSummary: $('#staff-summary'), gasSummary: $('#gas-summary'),
    gasSummaryNote: $('#gas-summary-note'), streamSummary: $('#stream-summary'), alarmSummaryNote: $('#alarm-summary-note'), staffProject: $('#staff-project'),
    staffTable: $('#staff-table'), gasList: $('#gas-list'), videoGrid: $('#video-grid'), alarmList: $('#alarm-list')
  }

  function escapeHtml (value) {
    return String(value ?? '—').replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character]))
  }

  function numberOrDash (value, suffix = '') {
    return value === undefined || value === null || value === '' ? '—' : `${value}${suffix}`
  }

  function formatTime (value) {
    if (!value) return '—'
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)) return value.slice(5)
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('zh-CN', { hour12: false, month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
  }

  function healthAlert (value, min, max) {
    return value !== undefined && value !== null && (value < min || value > max)
  }

  function settings () {
    return { baseUrl: elements.baseUrl.value.trim().replace(/\/$/, ''), apiKey: elements.apiKey.value, intervalSeconds: Number(elements.interval.value) || 10 }
  }

  function saveSettings () {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(settings()))
  }

  function loadSettings () {
    try {
      const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) || '{}')
      elements.baseUrl.value = saved.baseUrl || ''
      elements.apiKey.value = saved.apiKey || ''
      elements.interval.value = String(saved.intervalSeconds || 10)
    } catch (_) {
      sessionStorage.removeItem(SESSION_KEY)
    }
  }

  function setErrors (messages) {
    elements.errors.hidden = messages.length === 0
    elements.errors.innerHTML = messages.length ? `<strong>接口异常：</strong>${escapeHtml(messages.join('；'))}` : ''
  }

  function endpoint (baseUrl, action, params = {}) {
    const url = new URL(`${baseUrl}/api/OpenApi/${action}`)
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, value)
    })
    return url.toString()
  }

  async function openApiRequest (baseUrl, apiKey, action, params) {
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), requestTimeout)
    try {
      const response = await fetch(endpoint(baseUrl, action, params), { headers: { 'X-Api-Key': apiKey }, signal: controller.signal })
      const payload = await response.json().catch(() => null)
      if (!response.ok || !payload?.status) throw new Error(payload?.message || `请求失败（HTTP ${response.status}）`)
      return payload.data
    } catch (error) {
      if (error.name === 'AbortError') throw new Error('请求超时，请检查公网地址及网络连通性')
      throw error
    } finally {
      window.clearTimeout(timer)
    }
  }

  async function refreshAll () {
    if (state.refreshing) return
    const config = settings()
    if (!config.baseUrl || !config.apiKey) {
      setErrors(['请输入公网服务地址和 ApiKey 后再连接'])
      return
    }

    saveSettings()
    state.refreshing = true
    elements.refresh.disabled = true
    elements.refresh.textContent = '刷新中…'
    const calls = [
      ['工程信息', 'CurrentProject'], ['人员监测', 'StaffList', { onSiteOnly: false, includeWatch: true }],
      ['气体监测', 'GasLatest', { recentMinutes: 10 }], ['安全帽告警', 'Alarms', { minutes: 1440 }], ['在线视频', 'LiveStreams']
    ]
    const results = await Promise.allSettled(calls.map(([, action, params]) => openApiRequest(config.baseUrl, config.apiKey, action, params)))
    const errors = []
    state.connected = results.some(result => result.status === 'fulfilled')
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        errors.push(`${calls[index][0]}：${result.reason.message}`)
        return
      }
      if (index === 0) state.project = result.value
      if (index === 1) state.staff = result.value
      if (index === 2) state.gas = result.value?.list || []
      if (index === 3) state.alarms = result.value?.list || []
      if (index === 4) state.streams = result.value?.list || []
    })
    setErrors(errors)
    render()
    elements.updated.textContent = `更新于 ${new Date().toLocaleTimeString('zh-CN', { hour12: false })}`
    state.refreshing = false
    elements.refresh.disabled = false
    elements.refresh.textContent = '立即刷新'
  }

  function render () {
    const staff = state.staff?.list || []
    const abnormal = state.gas.filter(item => item.abnormal).length
    elements.connection.textContent = state.connected ? '接口已连通' : '等待连接'
    elements.connection.className = `connection ${state.connected ? 'online' : 'offline'}`
    elements.projectName.textContent = state.project?.projectName || '暂无工程信息'
    elements.projectUnit.textContent = state.project?.unitName || '—'
    elements.staffSummary.innerHTML = `${state.staff?.onSite ?? 0}<em>/ ${state.staff?.total ?? 0}</em>`
    elements.gasSummary.textContent = state.gas.length
    elements.gasSummaryNote.textContent = abnormal ? `${abnormal} 个气体异常` : (state.gas.length ? '气体数据正常' : '等待数据')
    elements.streamSummary.textContent = state.streams.length
    elements.alarmSummaryNote.textContent = state.alarms.length ? `${state.alarms.length} 条近期告警` : '无近期告警'
    elements.staffProject.textContent = state.staff?.projectName || state.project?.projectName || '—'
    renderStaff(staff)
    renderGas()
    renderAlarms()
    renderVideos()
  }

  function renderStaff (staff) {
    if (!staff.length) {
      elements.staffTable.innerHTML = '<tr><td class="empty-cell" colspan="7">暂无人员监测数据</td></tr>'
      return
    }
    elements.staffTable.innerHTML = staff.map(person => {
      const watch = person.watch || {}
      return `<tr><td><b>${escapeHtml(person.name || '未命名')}</b><small>${escapeHtml(person.company || person.department || '—')}</small></td><td><span class="status ${person.status === 2 ? 'onsite' : 'offline'}">${escapeHtml(person.statusText || '未知')}</span></td><td>${escapeHtml(person.device1 || '未绑定')}</td><td class="${healthAlert(watch.heartRate, 50, 120) ? 'warning' : ''}">${escapeHtml(numberOrDash(watch.heartRate, ' bpm'))}</td><td class="${healthAlert(watch.spo2, 95, 100) ? 'warning' : ''}">${escapeHtml(numberOrDash(watch.spo2, '%'))}</td><td>${escapeHtml(watch.bloodPressure || '—')}</td><td>${escapeHtml(formatTime(watch.updateTime))}</td></tr>`
    }).join('')
  }

  function renderGas () {
    if (!state.gas.length) {
      elements.gasList.innerHTML = '<p class="panel-empty">暂无近 10 分钟的气体上报</p>'
      return
    }
    elements.gasList.innerHTML = state.gas.map(item => `<div class="gas-card ${item.abnormal ? 'abnormal' : ''}"><div class="gas-head"><b>${escapeHtml(item.name || '未关联人员')}</b><span>${escapeHtml(item.deviceId)}</span></div><div class="gas-values"><span>O₂ <b>${escapeHtml(numberOrDash(item.o2, '%'))}</b></span><span>CH₄ <b>${escapeHtml(numberOrDash(item.ch4, '%LEL'))}</b></span><span>H₂S <b>${escapeHtml(numberOrDash(item.h2s, ' ppm'))}</b></span><span>CO <b>${escapeHtml(numberOrDash(item.co, ' ppm'))}</b></span></div><small>${item.abnormal ? '检测值越限' : '检测正常'} · ${escapeHtml(formatTime(item.updateTime))}</small></div>`).join('')
  }

  function renderAlarms () {
    if (!state.alarms.length) {
      elements.alarmList.innerHTML = '<p class="panel-empty">暂无安全帽告警</p>'
      return
    }
    elements.alarmList.innerHTML = state.alarms.slice(0, 8).map(alarm => `<div class="alarm-row"><span class="alarm-mark">!</span><div><b>${escapeHtml(alarm.typeInfo || '设备告警')}</b><small>${escapeHtml(alarm.name || '未关联人员')} · ${escapeHtml(alarm.deviceId)}</small></div><time>${escapeHtml(formatTime(alarm.time))}</time></div>`).join('')
  }

  function renderVideos () {
    const nextSignature = state.streams.map(stream => `${stream.app}/${stream.streamId}/${stream.playUrls?.webrtc || ''}`).join('|')
    if (nextSignature === state.videoSignature) return
    videoPlayers.forEach(player => player.close())
    videoPlayers.clear()
    state.videoSignature = nextSignature
    if (!state.streams.length) {
      elements.videoGrid.innerHTML = '<p class="panel-empty">当前没有安全帽推流</p>'
      return
    }
    elements.videoGrid.innerHTML = state.streams.map((stream, index) => `<div class="video-card"><div id="video-${index}" class="video-player"><video autoplay muted playsinline controls></video><div class="video-state">正在连接视频…</div></div><div class="video-caption"><b>${escapeHtml(stream.holder || '未关联人员')}</b><span>${escapeHtml(stream.streamId)}</span></div></div>`).join('')
    state.streams.forEach((stream, index) => {
      if (stream.playUrls?.webrtc) videoPlayers.set(index, createWebRtcPlayer($(`#video-${index}`), stream.playUrls.webrtc))
    })
  }

  function createWebRtcPlayer (container, url) {
    const video = container.querySelector('video')
    const status = container.querySelector('.video-state')
    let connection = null
    let retryTimer = null
    let attempts = 0
    let generation = 0
    let closed = false

    const setStatus = (text, failed = false) => { status.textContent = text; status.classList.toggle('failed', failed); status.hidden = false }
    const scheduleRetry = () => {
      if (closed || retryTimer) return
      if (attempts >= 3) return setStatus('视频连接失败', true)
      attempts += 1
      setStatus('视频连接中断，正在重试…')
      retryTimer = window.setTimeout(() => { retryTimer = null; start() }, 3000)
    }
    const start = async () => {
      if (closed) return
      const currentGeneration = ++generation
      if (connection) {
        connection.onconnectionstatechange = null
        connection.close()
      }
      setStatus(attempts ? '视频连接中断，正在重试…' : '正在连接视频…')
      try {
        connection = new RTCPeerConnection()
        connection.addTransceiver('video', { direction: 'recvonly' })
        connection.addTransceiver('audio', { direction: 'recvonly' })
        connection.ontrack = event => {
          if (closed || currentGeneration !== generation) return
          video.srcObject = event.streams[0]
          video.play().catch(() => {})
          attempts = 0
          status.hidden = true
        }
        connection.onconnectionstatechange = () => {
          if (currentGeneration === generation && ['failed', 'disconnected'].includes(connection.connectionState)) scheduleRetry()
        }
        const offer = await connection.createOffer()
        await connection.setLocalDescription(offer)
        const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: offer.sdp })
        const answer = await response.json()
        if (!response.ok || answer.code !== 0 || !answer.sdp) throw new Error('WebRTC 信令响应异常')
        await connection.setRemoteDescription({ type: 'answer', sdp: answer.sdp })
      } catch (_) {
        if (currentGeneration === generation) scheduleRetry()
      }
    }
    start()
    return { close: () => { closed = true; generation += 1; window.clearTimeout(retryTimer); connection?.close(); video.srcObject = null } }
  }

  function restartPolling () {
    saveSettings()
    window.clearInterval(pollTimer)
    pollTimer = window.setInterval(refreshAll, Math.max(settings().intervalSeconds, 5) * 1000)
  }

  elements.refresh.addEventListener('click', refreshAll)
  elements.clear.addEventListener('click', () => { sessionStorage.removeItem(SESSION_KEY); elements.baseUrl.value = ''; elements.apiKey.value = ''; elements.interval.value = '10'; restartPolling(); setErrors([]) })
  elements.interval.addEventListener('change', restartPolling)
  elements.baseUrl.addEventListener('change', saveSettings)
  elements.apiKey.addEventListener('change', saveSettings)
  elements.apiKey.addEventListener('keydown', event => { if (event.key === 'Enter') refreshAll() })
  window.addEventListener('beforeunload', () => videoPlayers.forEach(player => player.close()))

  loadSettings()
  restartPolling()
})()
