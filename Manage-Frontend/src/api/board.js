import http from '@/utils/request.js'
const base = window.config.baseUrl

export function getDeviceInfo (deviceId, personId) {
  return http.deviceGet(base + '/system/device/list?deviceId=' + deviceId + '&personId=' + personId)
}

export function getWatchInfo (staffId, watchImei) {
  const params = new URLSearchParams()
  if (staffId) {
    params.append('staffId', staffId)
  }
  if (watchImei) {
    params.append('watchImei', watchImei)
  }
  return http.get('/api/Device/WatchLatest?' + params.toString())
}

export function closeHuaheDevice (personId) {
  return http.deviceGet(base + '/caps/api/closeHuaheDevice/' + personId)
}

export function checkDeviceStream (userId) {
  const params = new URLSearchParams({
    user_id: userId,
    ctl: 'device',
    act: 'check_stream'
  })
  return fetch(`${base}/caps/api/index.php?${params.toString()}`, {
    method: 'POST'
  }).then(response => response.json())
}
