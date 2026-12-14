import http from '@/utils/request.js'
//更新人员信息
export function save (data) {
  return http.post('/api/StaffInfo/SaveEmployeeProfile', data)
}
// 获取人员信息台账
export function getList (data) {
  return http.post('/api/StaffInfo/GetEmployeeProfileList', data)
}
//添加人脸到用户组
export function addFace (userId, userInfo , groupId , data ) {
  // return http.post(`/api/FaceManage/AddFaceToUserGroup?userId=${userId}&userInfo=${userInfo}&groupId=${groupId}`, data)
  return http.post(`/api/FaceManage/AddFaceToUserGroup?userId=${userId}&userInfo=${userInfo}&groupId=${groupId}`, data)
}
// 人脸查找
export function queryFace (id, groupId,data) {
  return http.post(`/api/FaceManage/SearchFacesInGroup?minSimilarity=${id}&groupId=${groupId}` , data)
}

// 获取该工程所有人员
export function getProjectPeopleList (id) {
  return http.get('/api/StaffInfo/GetStaffList?ProjectId=' + id)
}

// 获取工器具
export function getToolData (id) {
  return http.get('/api/StaffInfo/GetStaffData?StaffId=' + id)
}
//删除工器具
export function delStaff (id) {
  return http.get('/api/StaffInfo/DelStaffToolInfo/' + id)
}
// 人员退场
export function staffExit (id) {
  return http.get('/api/StaffInfo/StaffExit?StaffId=' + id)
}
// 确认入场
export function staffEnter (data) {
  return http.post('/api/StaffInfo/ConfirmStaffInfo', data)
}
//绑定设备
export function bindDevice (staffId, deviceId = '') {
  return http.get(`/api/StaffInfo/BindDevice?StaffId=${staffId}&Device=${deviceId}`)
}

// 工器具保存
export function saveTool (data) {
  return http.post('/api/StaffInfo/AddStaffToolInfo', data)
}

//更新当前步骤
export function updateCurStep (staffId, step) {
  return http.get(`/api/StaffInfo/UpdateCurStep?StaffId=${staffId}&curStep=${step}`)
}
// 完成登记并正式入场
export function completeRegistration (staffId) {
  return http.get(`/api/StaffInfo/CompleteRegistration?StaffId=${staffId}`)
}
// 删除人员档案
export function deleteEmployeeProfile (id) {
  return http.get(`/api/StaffInfo/DeleteEmployeeProfile?EmployeeProfileId=${id}`)
}
