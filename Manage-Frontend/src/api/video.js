import http from '@/utils/request.js'
import { useUserStore } from '@/store/user'

// 分页查询视频回放片段
// filter 可选：Name姓名 / No工号(证件号) / Department部门 / Company单位 / DeviceId设备ID
export function getVideoClipPage (data) {
  return http.post('/api/VideoPlayback/GetPageList', data)
}

// 下载视频片段到本地
export function downloadVideoClip (clipId) {
  const userStore = useUserStore()
  const userInfo = userStore.getUserInfo
  const token = userInfo ? 'Bearer ' + userInfo.token : ''
  const url = `${window.config.projectUrl}/api/VideoPlayback/Download?ClipId=${clipId}`
  return fetch(url, {
    headers: { 'Authorization': token }
  }).then(async response => {
    if (!response.ok) {
      throw new Error(`下载失败（${response.status}），录像可能已被清理`)
    }
    const disposition = response.headers.get('Content-Disposition') || ''
    const star = disposition.match(/filename\*=UTF-8''([^;]+)/i)
    const plain = disposition.match(/filename="?([^";]+)"?/i)
    let fileName = '视频回放.mp4'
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
