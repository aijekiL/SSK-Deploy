import http from '@/utils/request.js'
import { useUserStore } from '@/store/user'

export function uploadRequest (table, field, data) {
  return http.post(`/api/Attachment/Upload/${table}/${field}`, data)
}
//编辑查看时回显图片
export const getFileUrl = (table, id, field) => {
  const userStore = useUserStore()
  const authtoken = userStore.userInfo?.token
  return `${window.config.projectUrl}/api/Attachment/GetFileToBusinessId/GetFileToBusinessId/Preview?BizObjectTable=${table}&BizObjectId=${id}&DataField=${field}&authtoken=${authtoken}`
}
//上传后回显
export const getFileUrlAfterUpload = (id) => {
  const userStore = useUserStore()
  const authtoken = userStore.userInfo?.token
  return `${window.config.projectUrl}/api/Attachment/Preview/Preview/${id}?authtoken=${authtoken}`
}
