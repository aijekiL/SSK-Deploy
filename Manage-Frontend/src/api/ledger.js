import http from '@/utils/request.js'
import { useUserStore } from '@/store/user'

// 获取进出登记表数据（预览）
export function getEntryExitLedger (projectId, date) {
  let url = '/api/WorkLedger/GetEntryExitLedger?ProjectId=' + projectId
  if (date) url += '&Date=' + encodeURIComponent(date)
  return http.get(url)
}

// 获取气体监测记录表数据（预览）
export function getGasLedger (projectId, date) {
  let url = '/api/WorkLedger/GetGasLedger?ProjectId=' + projectId
  if (date) url += '&Date=' + encodeURIComponent(date)
  return http.get(url)
}

// 获取告警记录表数据（预览）
export function getAlarmLedger (projectId, date) {
  let url = '/api/WorkLedger/GetAlarmLedger?ProjectId=' + projectId
  if (date) url += '&Date=' + encodeURIComponent(date)
  return http.get(url)
}

// 保存台账表头（作业单位/工作负责人/作业地点/专职监护人/项目管理员）
export function saveLedgerHeader (projectId, unit, manager, location, guardian, administrator) {
  return http.post('/api/WorkLedger/SaveLedgerHeader', { projectId, unit, manager, location, guardian, administrator })
}

// 导出 Word 并另存到本地
export function exportLedgerWord (action, projectId, date, defaultFileName) {
  const userStore = useUserStore()
  // 先读用户信息（getter 内部会从 localStorage 恢复），再取 token
  const userInfo = userStore.getUserInfo
  const token = userInfo ? 'Bearer ' + userInfo.token : ''
  let url = `${window.config.projectUrl}/api/WorkLedger/${action}?ProjectId=${projectId}`
  if (date) url += '&Date=' + encodeURIComponent(date)
  return fetch(url, {
    headers: { 'Authorization': token }
  }).then(async response => {
    if (!response.ok) {
      throw new Error(`导出失败（${response.status}）`)
    }
    // 从响应头解析文件名：优先 RFC5987 的 filename*（中文正确），回退到 filename（ASCII）
    const disposition = response.headers.get('Content-Disposition') || ''
    const star = disposition.match(/filename\*=UTF-8''([^;]+)/i)
    const plain = disposition.match(/filename="?([^";]+)"?/i)
    let fileName = defaultFileName
    if (star && star[1]) {
      try { fileName = decodeURIComponent(star[1]) } catch { fileName = star[1] }
    } else if (plain && plain[1]) {
      fileName = plain[1]
    }
    const blob = await response.blob()
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(link.href)
  })
}
