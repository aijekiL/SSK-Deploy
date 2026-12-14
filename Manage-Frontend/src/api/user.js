import http from '@/utils/request.js'
export function login (data) {
  return http.post('/api/Auth/Login', data)
}

export function getUserInfo () {
  return http.get('/api/User/info')
}

export function exchangeSsoCode (code) {
  return http.post('/api/Sso/Exchange', { code })
}
