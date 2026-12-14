import http from '@/utils/request.js'
export function save (data) {
  return http.post('/api/device/Save', data)
}
export function getList (data) {
  return http.post('/api/device/GetPageDataList', data)
}
export function getLocationTags () {
  return http.get('/api/Location/GetTags')
}
export function bindLocationTag (data) {
  return http.post('/api/Location/Bind', data)
}
export function unbindLocationTag (data) {
  return http.post('/api/Location/Unbind', data)
}
