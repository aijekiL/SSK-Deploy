<template>
    <a-modal 
      :visible="visible"  
      @update:visible="handleVisibleChange"
      title-align="start" 
      :mask="false" 
      :width="1080" 
      :footer="false"
      title="人脸查找" 
      class="setting-project-modal face-modal" 
      :mask-closable="false" 
      unmount-on-close 
      @close="handleClose"
    >
      <div class="people-compare-wrapper">       
        <div @click="showCameraModal = true" class="operate-btn page-btn" style="text-decoration: none;">
          <div >拍摄照片</div>
        </div>  
        <span class="upload-button-text">上传图片或拍照</span> 

        <div class="face-upload-box">
          <a-upload 
            accept=".png,.jpg,.jpeg,.webp" 
            :auto-upload="false" 
            :show-file-list="false" 
            @change="onFaceChange"
            @progress="onFaceProgress"
          >
            <template #upload-button>
              <div ref="uploadTriggerRef" v-show="false"></div>
              <div :class="`arco-upload-list-item${faceFile && faceFile.status === 'error' ? ' arco-upload-list-item-error' : ''}`">
                <div class="arco-upload-list-picture face-upload" v-if="faceFile && faceFile.url">
                  <img :src="faceFile.url" />
                  <a-progress 
                    v-if="faceFile.status === 'uploading' && faceFile.percent < 100"
                    :percent="faceFile.percent" 
                    type="circle" 
                    size="mini" 
                  />
                </div>
                <div class="face-picture-card" v-else>
                  <img src="@/assets/img/setting/add-upload.png" alt="" srcset="">
                </div>
              </div>
            </template>
          </a-upload>
          <div class="similarity-slider">
            <div class="similarity-text">相似度设置</div>
            <div class="similarity-slider-wrapper">
              <a-slider v-model="minSimilarity" />
              <span>{{ minSimilarity }}%</span>
            </div>
            <div class="similarity-button">
              <a-button v-show="faceFile && faceFile.url" @click="handleReupload">重新上传</a-button>
              <a-button :loading="loading" @click="handleSearch">开始查询</a-button>
            </div>
          </div>
        </div>
      </div>
      <div class="query-result">
        <span class="query-result-text">查询结果</span>
        <a-table 
          :columns="faceResultColumns" 
          :data="faceResultTableData" 
          :pagination="false" 
          :scroll="{ y: 400 }"
          @row-click="handleRowClick"
        >
        <template #operate="{ record }">
        <div class="operate-btn" @click="handleConfirm(record)">
            确定
        </div>
        </template>
          <template #attachment="{ record }">
            <div class="operate-btn" @click="handlePreview(record.attachment)" v-if="record.attachment">
              <img src="@/assets/img/setting/preview.png" alt="">预览
            </div>
            <div v-else>无附件</div>
          </template>
        </a-table>
      </div>
    </a-modal>
    <!-- 摄像头弹窗 -->
    <a-modal
        v-model:visible="showCameraModal"
        title="拍摄人脸照片"
        :footer="false"
        :width="600"
        :mask-closable="false"
        class="setting-project-modal"
    >
        <CameraCapture 
        @photo-confirmed="handlePhotoConfirmed"
        @close-modal="showCameraModal = false"
        />
    </a-modal>
    <a-image-preview :src="previewImgUrl" v-model:visible="showPreview" />
  </template>
  
  <script setup>
  import { ref, defineProps, defineEmits } from 'vue'
  import { Message } from '@arco-design/web-vue'
  import { compressImage } from '@/utils/common.js'
  import { queryFace } from '@/api/staff'
  import { getList } from '@/api/staff'
  import { getFileUrl } from '@/api/file'
  
  import CameraCapture from './CameraCapture.vue'  // 引入摄像头组件

  // 定义组件属性
  const props = defineProps({
    visible: {
      type: Boolean,
      default: false
    },
    groupId: {
      type: String,
      default: 'zny' // 默认用户组ID
    }
  })
  
  // 定义组件事件
  const emit = defineEmits(['update:visible', 'close', 'row-clicked', 'row-confirmed'])

  // 组件内部状态
  const minSimilarity = ref(50)
  const loading = ref(false)
  const faceFile = ref(null)
  const uploadTriggerRef = ref(null)
  const faceResultTableData = ref([])
  const showPreview = ref(false)
  const previewImgUrl = ref('')
  const selectedRow = ref(null)
  const isGuid = (value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value || ''))
  const getProfileFilterBySubject = (subject) => [
    { name: isGuid(subject) ? 'objectId' : 'id', value: subject }
  ]
  // 处理表格行点击
  const handleRowClick = ( row) => { 
    selectedRow.value = row
    // 向父组件发送行数据
    emit('row-clicked', row)
  }
    // 处理确定按钮点击
    const handleConfirm = (record) => {
    // 发送选中的数据给父组件
    emit('row-confirmed', record)
    // 关闭弹窗
    handleClose()
    }
  // 表格列定义
  const faceResultColumns = [
    { title: '姓名', dataIndex: 'name', align: 'center' },
    { title: '性别', dataIndex: 'gender', align: 'center' },
    { title: '身份证号', dataIndex: 'id', align: 'center', width: 150 },
    { title: '联系电话', dataIndex: 'phone', align: 'center', width: 150 },
    { title: '照片', dataIndex: 'attachment', slotName: 'attachment' },
    { title: '相似度', dataIndex: 'score', align: 'center', width: 120 },
    { title: '操作', slotName: 'operate', align: 'center', width: 100 } // 添加操作列
  ]

  // 处理弹窗显示状态变化
    const handleVisibleChange = (value) => {
    if (!value) {  // 当弹窗关闭时
        resetState()
        emit('update:visible', value)  // 触发更新事件
    }
    }
  // 处理文件上传变化
  const onFaceChange = (_, currentFile) => {
    faceFile.value = { ...currentFile }
  }
  
  // 处理上传进度
  const onFaceProgress = (currentFile) => {
    faceFile.value = currentFile
  }
  
  // 关闭弹窗
  const handleClose = () => {
    resetState()
    emit('update:visible', false)
    emit('close')
  }
  
  // 重置组件状态
  const resetState = () => {
    faceFile.value = null
    faceResultTableData.value = []
    minSimilarity.value = 50
    loading.value = false
  }
  
  // 重新上传
  const handleReupload = () => {
    uploadTriggerRef.value?.click()
  }
  
  // 预览图片
  const handlePreview = (url) => {
    previewImgUrl.value = url
    showPreview.value = true
  }
  
  // 执行人脸查找
  const handleSearch = async () => {
    if (!faceFile.value?.file) {
      return Message.warning('请先上传图片')
    }
  
    loading.value = true
    try {
      const formData = new FormData()
      const compressedFile = await compressImage(faceFile.value.file)
      formData.append('fileInput', compressedFile)
  
      // 调用人脸查询接口
      const res = await queryFace(minSimilarity.value, props.groupId, formData)
      const result = res?.data?.data?.result || res?.data?.result || res?.data?.data?.data?.result || []
      
      if (res?.status && result.length) {
        faceResultTableData.value = await Promise.all(
          result.map(async item => {
            try {
              // 查询人员详细信息
              const detailRes = await getList({
                page: 1,
                pageSize: 10,
                filter: getProfileFilterBySubject(item.user_id)
              })

              if (detailRes.status && detailRes.data.rows.length) {
                const detail = detailRes.data.rows[0]
                return {
                  ...detail,
                  score: item.score,
                  attachment: getFileUrl('SM_EmployeeProfile', detail.objectId, 'djz')
                }
              }
            } catch (e) {
              console.error('查询人员详情失败:', e)
            }

            // 未找到详细信息时的默认数据
            return {
              id: item.user_id,
              score: item.score,
              name: '未知',
              gender: '',
              phone: '',
              attachment: ''
            }
          })
        )
      } else if (res?.status) {
        faceResultTableData.value = []
        Message.warning('未找到匹配结果')
      }
    } catch (error) {
      console.error('人脸查询失败:', error)
      Message.error('查询失败，请重试')
    } finally {
      loading.value = false
    }
  }
  // 新增摄像头弹窗控制状态
const showCameraModal = ref(false)

// 处理拍摄确认的照片
const handlePhotoConfirmed = async (photo) => {
  try {
    // 将base64格式转换为File对象
    const response = await fetch(photo.url)
    const blob = await response.blob()
    const file = new File([blob], 'captured-face.jpg', { type: 'image/jpeg' })
    
    // 压缩图片（复用原有压缩逻辑）
    const compressedFile = await compressImage(file)
    
    // 更新faceFile状态，与上传逻辑保持一致
    faceFile.value = {
      file: compressedFile,
      url: photo.url,
      status: 'done',
      percent: 100
    }
    
    // 关闭摄像头弹窗
    showCameraModal.value = false
    Message.success('照片拍摄成功')
  } catch (error) {
    console.error('处理拍摄照片失败:', error)
    Message.error('照片处理失败，请重试')
  }
}

  </script>
  
  <style lang="less" scoped>
  @import '@/assets/style/manage.less';
  </style>
