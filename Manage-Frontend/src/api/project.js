import http from '@/utils/request.js'
// 获取工程列表
export function getProjectList () {
  return http.get('/api/ProjectInfo/GetList')
}

// 获取工程基础信息
export function getProjectInfo (id) {
  return http.get('/api/ProjectInfo/GetData?ObjectId=' + id)
}

//结束工程
export function endProject (id) {
  return http.get('/api/ProjectInfo/Completed?ObjectId=' + id)
}

// 新建工程
export function saveProject (data) {
  return http.post('/api/ProjectInfo/Save', data)
}

// 删除工程
export function deleteProject (objectIds) {
  return http.post('/api/ProjectInfo/Delete', { objectIds })
}

//获取当前工程id
export function getCurrentProjectId () {
  return http.get('/api/ProjectInfo/GetCurPrjInfo')
}

export function setCurrentProjectId (id) {
  return http.get('/api/ProjectInfo/SetCurPrjId?ObjectId=' + id)
}
