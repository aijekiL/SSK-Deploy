<template>
  <div class="people-step-wrapper">
    <div class='step-box'>
      <div class="step-item" v-for="(item, index) in stepList" :key="item" @click="handleChangeStep(index)">
        <div :class="current == index ? 'active' : ''" class="step-index">{{ index + 1 }}</div>
        <div class="step-text">{{ item }}</div>
        <div class="step-line" v-show="index < 2"></div>
      </div>
    </div>
    <main>
      <div class="title">
        <span>{{ stepList[current] }}</span>
        <div v-show="current == 0" @click="handleOption('人脸查找')">人脸查找</div>
        <div v-show="current == 0" @click="handleCamera()">人脸识别</div>
        <div v-show="current == 0" @click="handleBindSafetyHelmet(bindIconText.text)">
          <img :src="bindIconText.icon" alt="">
          {{ bindIconText.text }}
        </div>
        
        <div v-show="current == 1" style="margin-left: auto;" @click="handleOption('新增工器具')">
          <img src="@/assets/img/setting/add.png" alt="">
          新增工器具
        </div>
      </div>
      <div class="main-body">
        <a-form label-align="left" size="large" layout="vertical" v-show="current == 0">
          <a-row :gutter="50">
            <a-col :span="8" v-for="item in detailFormList">
              <a-form-item :key="item.label" :label="item.optional ? `${item.label}（选填）` : item.label" :field="item.prop">
                <div v-if="item.prop == 'attachmentId'">
                  <div class="attachment-actions" v-if="!item.value">
                    <a-upload accept=".png,.jpg,.jpeg,.webp" name="fileInput" :fileList="[]" :show-file-list="false"
                      @change="onPeopleChange" @progress="onPeopleProgress" :custom-request="customPeopleRequest">
                      <template #upload-button>
                        <div :class="`arco-upload-list-item${peopleFile && peopleFile.status === 'error' ? ' arco-upload-list-item-error' : ''
                          }`">
                          <div class="picture-card camera-card">
                            <img src="@/assets/img/setting/upload.png" alt="" srcset="">
                            <span>上传登记照</span>
                          </div>
                        </div>
                      </template>
                    </a-upload>
                    <div class="picture-card camera-card" @click="handleTakePhoto()">
                      <icon-camera />
                      <span>拍照登记</span>
                    </div>
                  </div>
                  <img v-else :src="isUrl(item.value) ? item.value : getFileUrlAfterUpload(item.value)" width="150" height="150" />
                  <img v-if="!item.value && autoFillAttachmentUrl" :src="autoFillAttachmentUrl" width="150" height="150" />
                </div>
                <!-- <div v-if="item.prop == 'attachmentId'">
                  <a-upload v-if="!item.value" accept=".png,.jpg,.jpeg,.webp" name="fileInput"
                    :fileList="item.value ? [getFileUrlAfterUpload(item.value)] : []" :show-file-list="false"
                    @change="onPeopleChange" @progress="onPeopleProgress" :custom-request="customPeopleRequest">
                    <template #upload-button>
                      <div :class="`arco-upload-list-item${peopleFile && peopleFile.status === 'error' ? ' arco-upload-list-item-error' : ''
                        }`">
                        <div class="picture-card">
                          <img src="@/assets/img/setting/upload.png" alt="" srcset="">
                        </div>
                      </div>
                    </template>
                  </a-upload>
                  <img v-else :src="getFileUrlAfterUpload(item.value)" width="150" height="150" />
                </div> -->
                <a-select v-model="item.value" placeholder="请选择性别" v-else-if="item.prop === 'gender'">
                  <a-option v-for="item in ['男', '女']" :key="item">{{ item }}</a-option>
                </a-select>
                <a-input v-else-if="item.prop === 'device1'" v-model="item.value" placeholder="可手动输入设备ID"
                  allow-clear></a-input>
                <a-input v-else v-model="item.value" :placeholder="'请输入' + item.label" :readonly="item.readonly"
                  allow-clear></a-input>
              </a-form-item>
            </a-col>
          </a-row>
          <div class="form-footer">
            <a-button type="primary" @click="handleOption('确认人员信息')" :disabled="buttonDisabled">确认人员信息</a-button>
          </div>
        </a-form>
        <div v-show="current == 1">
          <a-table :columns="columns" :data="tableData" :pagination="false" :scroll="{ y: 400 }">
            <template #index="{ rowIndex }">
              {{ rowIndex + 1 }}
            </template>
            <template #attachment="{ record }">
              <div class="operate-btn" @click="previewImg(record.attachment)" v-if="record.attachment">
                <img src="@/assets/img/setting/preview.png" alt="">预览
              </div>
              <div v-else>无附件</div>
            </template>
            <template #checked="{ record }">
              <a-checkbox v-model="record.checked"></a-checkbox>
            </template>
            <template #operate="{ record, rowIndex }">
              <div class="operate-btn" @click="deleteTool(record, rowIndex)">
                <img src="@/assets/img/setting/delete.png" alt="">删除
              </div>
            </template>
          </a-table>
          <div class="form-footer">
            <a-button type="primary" @click="handleOption('工器具下一步')">下一步</a-button>
          </div>
        </div>
        <div v-show="current == 2" class="brief-step">
          <div class="brief-title">
            <a-checkbox v-model="briefChecked">确认交底</a-checkbox>
          </div>
          <div class="form-footer">
            <a-button type="primary" @click="handleOption('确认交底')">确认交底</a-button>
          </div>
        </div>

      </div>
    </main>
    <a-image-preview :src="previewImgUrl" v-model:visible="showPreview" />
    <!-- 新增工器具 -->
    <a-modal v-model:visible="addToolVisible" title-align="start" :mask="false" :width="850" :footer="false"
      title="新增工器具" class="setting-project-modal" :mask-closable="false" unmount-on-close>
      <a-form :model="toolFormData" label-align="left" size="large">
        <a-form-item label="工具名称" field="toolName">
          <a-input v-model="toolFormData.toolName" placeholder="请输入工具名称" allow-clear></a-input>
        </a-form-item>
        <a-form-item label="数量" field="toolNumber">
          <a-input-number v-model="toolFormData.toolNumber" placeholder="请输入数量" />
        </a-form-item>
        <a-form-item label="附件" field="attachmentId">
          <a-upload accept=".png,.jpg,.jpeg,.webp" name="fileInput" :show-file-list="false" @change="onToolChange"
            @progress="onToolProgress" :custom-request="customToolRequest">
            <template #upload-button>
              <div :class="`arco-upload-list-item${toolFile && toolFile.status === 'error' ? ' arco-upload-list-item-error' : ''
                }`">
                <div class="arco-upload-list-picture " v-if="toolFile && toolFile.url">
                  <img :src="toolFile.url" />
                  <a-progress v-if="toolFile.status === 'uploading' && toolFile.percent < 100"
                    :percent="toolFile.percent" type="circle" size="mini" />
                </div>
                <div class="picture-card" v-else>
                  <img src="@/assets/img/setting/upload.png" alt="" srcset="">
                </div>
              </div>
            </template>
          </a-upload>
        </a-form-item>
        <div class="form-footer">
          <a-button type="primary" @click="handleOption('工器具保存')">保存</a-button>
        </div>
      </a-form>
    </a-modal>
    <a-modal v-model:visible="bindSafeCapVisible" title-align="start" :mask="false" :width="600" :footer="false"
      title="智能安全帽绑定" class="setting-project-modal" :mask-closable="false" unmount-on-close>
      <scan-qr-code @scan-success="scanSuccess"></scan-qr-code>
    </a-modal>
    <a-modal v-model:visible="openCamera" title-align="start" :mask="false" :width="600" :footer="false"
    :title="cameraMode === 'face' ? '人脸识别' : '拍照登记'" class="setting-project-modal" >
      <div class="photo-page">
        <!-- @photo-captured="handlePhotoCaptured" -->
        <CameraCapture           
           @photo-confirmed="handlePhotoCaptured"
          @close-modal="handleCloseModal"
          @camera-error="handleCameraError"
        />
      </div>
    </a-modal>
   
    <FaceSearch 
    v-model:visible="peopleCompareVisible" 
    :group-id="groupId"
    @close="handleFaceSearchClose"
    @row-confirmed="handleFaceRowConfirmed"
  />
  </div>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import { Message, Modal } from '@arco-design/web-vue';
import axios from 'axios';
import scanQrCode from '@/components/scanQrCode.vue'
import scan from '@/assets/img/setting/scan.png'
import lock from '@/assets/img/setting/lock.png'
import { compressImage } from '@/utils/common.js'
import { getToolData, delStaff, staffEnter, bindDevice, saveTool, updateCurStep, completeRegistration,
  queryFace, getList
} from '@/api/staff'
import { getDeviceInfo } from '@/api/board'
import { getFileUrl, getFileUrlAfterUpload, uploadRequest } from '@/api/file'
import CameraCapture from './CameraCapture.vue'
import FaceSearch from '@/components/FaceSearch.vue'
import { useUserStore } from '@/store/user'
const userStore = useUserStore()
const personId = computed(() => userStore.getUserInfo?.userId)
const peopleCompareVisible = ref(false)
const groupId = ref('zny') 
const autoMatchSimilarity = 50

const buttonDisabled=computed(()=>{
  const index = detailFormList.value.findIndex(item => item.prop === 'attachmentId')
  return !detailFormList.value[index].value
})
const props = defineProps({
  projectId: {
    type: String,
    default: ''
  },
})
const emits = defineEmits(['close'])
const stepList = ['人员信息', '工器具', '交底情况']
const current = ref(0)
const realStep = ref(0)
const staffId = ref()
const detailFormList = ref([
  { label: '姓名', value: '', prop: 'name' },
  { label: '性别', value: '', prop: 'gender' },
  // { label: '工号', value: '', prop: 'gh' },
  { label: '联系电话', value: '', prop: 'phone' },
  { label: '工作单位', value: '', prop: 'company', optional: true },
  { label: '工作部门', value: '', prop: 'department', optional: true },
  { label: '设备ID（选填）', value: '未绑定', prop: 'device1', readonly: false },
  { label: '手表IMEI', value: '', prop: 'watchImei', optional: true },
  { label: '登记照', value: '', prop: 'attachmentId' },
])
const peopleFile = ref(); // 人员登记照
const autoFillAttachmentUrl = ref('')
// 人脸匹配到的人员信息台账ID，确认时回传后端，关联既有台账与人脸库subject，避免重复建档
const matchedEmployeeProfileId = ref('')
const toolFile = ref(); // 工具照片
const briefChecked = ref(false) //交底
const openCamera = ref(false) //人脸识别摄像头弹窗
const cameraMode = ref('face') //摄像头弹窗模式：face=人脸识别 photo=拍照登记
const isUrl = (str) => {
  return typeof str === 'string' && str.startsWith('http');
}
// 安全帽绑定
const bindIconText = computed(() => {
  const data = detailFormList.value.find(x => x.prop === 'device1')?.value
  return data && data !== '未绑定'
    ? { icon: lock, text: '智能安全帽解绑' }
    : { icon: scan, text: '智能安全帽绑定' }
})
const columns = [
  {
    title: '序号',
    dataIndex: 'index',
    slotName: 'index',
    align: 'center'
  },
  {
    title: '工具名称',
    dataIndex: 'toolName',
  },
  {
    title: '携带数量',
    dataIndex: 'toolNumber',
    align: 'center'
  },
  {
    title: '附件',
    dataIndex: 'attachment',
    slotName: 'attachment',
  },
  {
    title: '操作',
    slotName: 'operate',
  },
]
const tableData = ref([]) //工器具表格
const addToolVisible = ref(false) //新增工器具
const bindSafeCapVisible = ref(false) // 安全帽绑定
// 工器具表单
const toolFormData = reactive({
  toolName: '',
  toolNumber: 1,
  attachmentId: ''
})
//入场表单
const onPeopleChange = (_, currentFile) => {
  peopleFile.value = {
    ...currentFile,
  };
};
const onPeopleProgress = (currentFile) => {
  peopleFile.value = currentFile;
};
const onToolChange = (_, currentFile) => {
  toolFile.value = {
    ...currentFile,
  };
};
const onToolProgress = (currentFile) => {
  toolFile.value = currentFile;
};
const getToolList = () => {
  getToolData(staffId.value).then(res => {
    const { tools } = res.data
    tableData.value = tools.map(item => {
      const url = item.files && item.files.length > 0 ? getFileUrlAfterUpload(item.files[0].objectId) : ''
      return {
        ...item.tool,
        attachment: url,
        checked: false
      }
    })
  })
}
const showPreview = ref(false)
const previewImgUrl = ref('')
// 预览图片
const previewImg = (item) => {
  previewImgUrl.value = item
  showPreview.value = true
}
// 删除工器具
const deleteTool = (item, index) => {
  let modalInstance = Modal.warning({
    title: '确认删除工具',
    content: '确定要删除该工具吗？',
    onOk: () => {
      if (!item.objectId) {
        tableData.value.splice(index, 1)
        return
      }
      delStaff(item.objectId).then(res => {
        if (res.status) {
          Message.success('删除成功')
          getToolList()
        }
      })
      modalInstance.close()
    }
  })
}



// 修改上传方法
const customPeopleRequest = async (option) => {
  try {
    const compressedFile = await compressImage(option.fileItem.file);

    const formData = new FormData();
    formData.append('fileInput', compressedFile);

    const res = await uploadRequest('SM_StaffInfo', 'djz', formData)
    console.log(res)
    if (res?.data[0]) {
      const index = detailFormList.value.findIndex(item => item.prop === 'attachmentId')
      detailFormList.value[index].value = res.data[0].objectId
    }
    option.onSuccess(res.data);
  } catch (error) {
    option.onError(error);
  }
};
const customToolRequest = async (option) => {
  try {
    const compressedFile = await compressImage(option.fileItem.file);

    const formData = new FormData();
    formData.append('fileInput', compressedFile);

    const res = await uploadRequest('SM_StaffInfo', 'SM_StaffTool.fj', formData)
    if (res?.data[0]) {
      toolFormData.attachmentId = res.data[0].objectId
    }
    option.onSuccess(res.data);
  } catch (error) {
    option.onError(error);
  }
};
const handleChangeStep = (index) => {
  console.log(realStep.value)
  if (realStep.value < index || !realStep.value) {
    return Message.warning('还未到达该步骤')
  }
  current.value = index
  if (index == 1) {
    getToolList()
  } else if (index == 2) {
    briefChecked.value = false
  }
}

const handleOption = (item) => {
  const obj = {
    '确认人员信息': () => {
      const requiredFields = detailFormList.value.filter(item => ['name', 'phone', 'attachmentId'].includes(item.prop));
      const emptyField = requiredFields.find(item => !item.value?.toString().trim());
      if (emptyField) return Message.warning(`${emptyField.label}不能为空`);

      const companyItem = detailFormList.value.find(item => item.prop === 'company');
      const departmentItem = detailFormList.value.find(item => item.prop === 'department');
      if (!companyItem?.value?.toString().trim() && !departmentItem?.value?.toString().trim()) {
        return Message.warning('工作单位和工作部门至少填写一项')
      }

      // 联系电话格式校验
      const lxdhItem = detailFormList.value.find(item => item.prop === 'phone');
      if (lxdhItem && !/^(1[3-9]\d{9}$)|(0\d{2,3}-?\d{7,8})$/.test(lxdhItem.value)) {
        return Message.warning('联系电话格式不正确')
      }
      const index = detailFormList.value.findIndex(item => item.prop === 'attachmentId')
      if (!detailFormList.value[index].value) {
        return Message.warning('请先上传照片')
      }
      // 设备Id为选填：未绑定智能安全帽设备的人员也可登记，入场后不展示安全帽监测信息
      const deviceId = String(detailFormList.value.find(x => x.prop == 'device1').value || '').trim()
      const requestSave = () => {
        const params = {
          ...detailFormList.value.reduce((acc, cur) => {
            acc[cur.prop] = cur.value
            return acc
          }, {}),
          parentId: props.projectId,
          syncEmployeeProfile: true,
          // 人脸匹配到既有台账时回传ID，后端关联同一台账并更新同一个人脸库subject，避免重复建档
          employeeProfileId: matchedEmployeeProfileId.value || undefined,
        }
        staffEnter(params).then(res => {
          const { status, message, data } = res
          if (status) {
            Message.success('确认成功')
            staffId.value = data.objectId
            current.value = 1
            getToolList()
            realStep.value = Math.max(realStep.value || 0, 1)
            if (deviceId && deviceId !== '未绑定') {
              bindDevice(staffId.value, deviceId).then(() => {
                Message.success('绑定成功')
              })
            }
            if (data?.facePhotoSynced === false) {
              Message.warning(data?.faceSyncMessage || '人员台账照片已同步，但人脸库同步失败，可稍后重试')
            }

          } else {
            const msg = message || ''
            const isRegistered = msg.includes('已登记') || msg.includes('已注册') || msg.includes('ID already registered')
            if (!isRegistered) {
              Modal.warning({
                title: '提示',
                content: message
              })
            }
            if (isRegistered) {
              current.value = 0
              realStep.value = 0
            }
          }
        })
      }
      requestSave()
    },
    '工器具下一步': () => {
      updateStep()
      current.value = 2
      realStep.value = Math.max(realStep.value, 2)
    },
    '新增工器具': () => {
      addToolVisible.value = true
    },
    '工器具保存': () => {
      const params = {
        ...toolFormData,
        staffId: staffId.value,
      }
      saveTool(params).then(() => {
        Message.success('保存成功')
        addToolVisible.value = false
        getToolList()
      })
    },
    '确认交底': () => {
      if (!briefChecked.value) {
        return Message.warning('请确认是否交底')
      }
      if (!staffId.value) {
        return Message.warning('请先确认人员信息')
      }
      // CurrentStep 按流程递增：1 -> 2 -> 3
      updateStep(3).then(() => {
        realStep.value = Math.max(realStep.value, 3)
        const deviceId = detailFormList.value.find(x => x.prop === 'device1')?.value
        const normalizedDeviceId = String(deviceId || '').trim()
        const hasBoundDevice = !!normalizedDeviceId && !['未绑定', '鏈粦瀹?'].includes(normalizedDeviceId)

        if (!hasBoundDevice) {
          // 未绑定智能安全帽设备的人员也可入场，仅展示基本人员信息、不显示安全帽监测信息
          completeRegistration(staffId.value).then(() => {
            Message.success('已完成交底，该人员未绑定智能安全帽设备，已入场')
            emits('close')
          })
          return
        }

        completeRegistration(staffId.value).then(() => {
          Message.success('已完成交底，已入场')
          emits('close')
        })
      })
    },
    '人脸查找': () => {
      peopleCompareVisible.value = true
    },
  }
  obj[item]?.()
}

// 人脸查找点击表格数据
const handleFaceRowClicked = (rowData) => {
  // console.log('接收到人脸查询结果行数据:', rowData)

  // // 将查找到后的人员信息，赋值给表单
  // detailFormList.value.forEach(item => {
  //   item.value = rowData[item.prop] || '' // 确保每个字段都有值
  // })
}
// 处理人脸查找确认事件
const applyProfileToForm = (profile) => {
  matchedEmployeeProfileId.value = profile?.objectId || ''
  detailFormList.value.forEach(item => {
    if (item.prop === 'device1' || item.prop === 'watchImei' || item.prop === 'attachmentId') return
    if (profile[item.prop] !== undefined && profile[item.prop] !== null) {
      item.value = profile[item.prop]
    }
  })
}

const fillAttachmentFromProfile = async (profile) => {
  const attachmentItem = detailFormList.value.find(item => item.prop === 'attachmentId')
  if (!attachmentItem) return

  if (profile?.attachmentId) {
    attachmentItem.value = profile.attachmentId
    autoFillAttachmentUrl.value = ''
    return
  }

  if (!profile?.objectId) {
    autoFillAttachmentUrl.value = ''
    return
  }

  autoFillAttachmentUrl.value = getFileUrl('SM_EmployeeProfile', profile.objectId, 'djz')

  try {
    const resp = await fetch(autoFillAttachmentUrl.value)
    const blob = await resp.blob()
    const file = new File([blob], 'profile.jpg', { type: blob.type || 'image/jpeg' })
    const formData = new FormData()
    formData.append('fileInput', file)

    const res = await uploadRequest('SM_StaffInfo', 'djz', formData)
    if (res?.data?.[0]?.objectId) {
      attachmentItem.value = res.data[0].objectId
      autoFillAttachmentUrl.value = ''
    }
  } catch (error) {
    console.error('登记照自动同步失败:', error)
    Message.warning('登记照自动同步失败，请手动上传')
  }
}
const isGuid = (value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value || ''))
const getProfileFilterBySubject = (subject) => [
  { name: isGuid(subject) ? 'objectId' : 'id', value: subject }
]
// 人脸查找确认回填
const handleFaceRowConfirmed = async (rowData) => {
  console.log('人脸查找确认行数据:', rowData)
  peopleCompareVisible.value = false

  try {
    let profile = rowData?.objectId ? rowData : null
    const subject = rowData?.user_id || rowData?.id
    if (!profile && subject) {
      const detailRes = await getList({
        page: 1,
        pageSize: 10,
        filter: getProfileFilterBySubject(subject)
      })
      profile = detailRes?.status && detailRes.data?.rows?.length ? detailRes.data.rows[0] : null
    }

    if (profile) {
      applyProfileToForm(profile)
      await fillAttachmentFromProfile(profile)
      Message.success('已根据人脸查找结果自动回填人员信息台账')
    } else {
      Message.warning('未找到对应人员信息台账记录')
    }
  } catch (error) {
    console.error('人员信息台账查询失败:', error)
    Message.error('人员信息台账查询失败，请重试')
  }
}

const updateStep = (targetStep = Number(current.value) + 1) => {
  return updateCurStep(staffId.value, targetStep).then(res => {
    console.log('更新步骤', res)
  })
}
const isBoundDeviceOnline = async (deviceId) => {
  if (!deviceId || deviceId === '未绑定' || deviceId === '鏈粦瀹?') {
    return false
  }
  try {
    const res = await getDeviceInfo(deviceId, personId.value)
    if (res?.code !== 200 || !Array.isArray(res?.rows) || !res.rows.length) {
      return false
    }
    const reportTime = res.rows[0]?.capsDeviceReport?.updateTime || res.rows[0]?.capsDeviceReport?.createTime
    if (!reportTime) {
      return false
    }
    const diffMinutes = Math.floor((new Date() - new Date(reportTime)) / 60000)
    return diffMinutes === 0
  } catch (error) {
    console.error('Check device online failed:', error)
    return false
  }
}
const isBoundDeviceOnlineV2 = async (deviceId) => {
  const normalizedDeviceId = String(deviceId || '').trim()
  if (
    !normalizedDeviceId ||
    normalizedDeviceId === '未绑定' ||
    normalizedDeviceId === '鏈粦瀹?' ||
    normalizedDeviceId === '閺堫亞绮︾€?'
  ) {
    return false
  }

  const ONLINE_WINDOW_MS = 2 * 60 * 1000
  const RETRY_TIMES = 3
  for (let i = 0; i < RETRY_TIMES; i++) {
    try {
      const res = await getDeviceInfo(normalizedDeviceId, personId.value)
      if (res?.code === 200 && Array.isArray(res?.rows) && res.rows.length) {
        const reportTime = res.rows[0]?.capsDeviceReport?.updateTime || res.rows[0]?.capsDeviceReport?.createTime
        if (reportTime) {
          const diffMs = Date.now() - new Date(reportTime).getTime()
          if (!Number.isNaN(diffMs) && diffMs >= 0 && diffMs <= ONLINE_WINDOW_MS) {
            return true
          }
        }
      }
    } catch (error) {
      if (i === RETRY_TIMES - 1) {
        console.error('Check device online failed:', error)
      }
    }
    if (i < RETRY_TIMES - 1) {
      await new Promise(resolve => setTimeout(resolve, 800))
    }
  }
  return false
}

const scanSuccess = (code) => {
  Message.success('扫码成功：' + code)
  bindSafeCapVisible.value = false
  const index = detailFormList.value.findIndex(item => item.prop === 'device1')
  detailFormList.value[index].value = code
  if (staffId.value) {
    bindDevice(staffId.value, code).then(res => {
      Message.success('绑定成功')
    })
  } else {
    Message.success('绑定成功')
  }
}
//人脸识别
const handleCamera = () => {
  cameraMode.value = 'face'
  openCamera.value = true //打开人脸识别弹窗
}
//登记照拍照登记
const handleTakePhoto = () => {
  cameraMode.value = 'photo'
  openCamera.value = true //打开拍照登记弹窗
}
// 智能安全帽绑定
const handleBindSafetyHelmet = async (text) => {
  const obj = {
    智能安全帽绑定: () => {
      bindSafeCapVisible.value = true
    },
    智能安全帽解绑: () => {
      let modalInstance = Modal.warning({
        title: '提示',
        content: '是否确认解绑该智能安全帽？',
        hideCancel: false,
        onOk: () => {
          const index = detailFormList.value.findIndex(item => item.prop === 'device1')
          if (staffId.value) {
            bindDevice(staffId.value, code).then(res => {
              Message.success('解绑成功')
              detailFormList.value[index].value = res.device1
            })
          } else {
            detailFormList.value[index].value = ''
            Message.success('解绑成功')
          }
          modalInstance.close()
        },
        onCancel: () => {
          modalInstance.close()
        }
      })
    }
  }
  obj[text]()
}
//
// const handlePhotoCaptured = (photo) => {
//   console.log('拍摄的照片:', photo)
//   // 找到登记照字段的索引
//   const index = detailFormList.value.findIndex(item => item.prop === 'attachmentId')
//   if (index !== -1) {
//     // 将拍摄的照片 URL 赋值给登记照字段
//     detailFormList.value[index].value = photo.url
//   }
//   // 关闭人脸识别弹窗
//   // openCamera.value = false
// }
// 人脸识别照片处理方法
const handlePhotoCaptured = async (photo) => {
  console.log('Captured photo:', photo);
  try {
    // Convert base64 to Blob
    const base64Data = photo.url.split(',')[1];
    const binaryString = atob(base64Data);
    const uint8Array = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      uint8Array[i] = binaryString.charCodeAt(i);
    }
    const photoBlob = new Blob([uint8Array], { type: 'image/jpeg' });

    // Compress
    const compressedFile = await compressImage(photoBlob);

    // Keep for later AddFace usage
    peopleFile.value = {
      file: compressedFile,
      url: photo.url,
      status: 'done',
      percent: 100
    };

    // Upload registration photo
    const formData = new FormData();
    formData.append('fileInput', compressedFile);
    const res = await uploadRequest('SM_StaffInfo', 'djz', formData);

    if (!res) {
      throw new Error('Upload returned empty response');
    }
    if (!res.data || res.data.length === 0) {
      throw new Error('Upload returned empty data');
    }

    const index = detailFormList.value.findIndex(item => item.prop === 'attachmentId');
    if (index !== -1) {
      detailFormList.value[index].value = res.data[0].objectId;
      Message.success('登记照已上传');
    }

    // 拍照登记模式：仅上传登记照，不进行人脸匹配
    if (cameraMode.value !== 'face') {
      return
    }

    // Face match and auto-fill
    const matchForm = new FormData();
    matchForm.append('fileInput', compressedFile);
    const matchRes = await queryFace(autoMatchSimilarity, groupId.value || 'zny', matchForm);

    if (matchRes?.status && matchRes.data?.data?.result?.length) {
      const bestMatch = matchRes.data.data.result.reduce((prev, cur) => {
        if (!prev) return cur;
        return (cur.score ?? 0) > (prev.score ?? 0) ? cur : prev;
      }, null);

      if (bestMatch?.user_id) {
        const detailRes = await getList({
          page: 1,
          pageSize: 10,
          filter: getProfileFilterBySubject(bestMatch.user_id)
        });

        if (detailRes?.status && detailRes.data?.rows?.length) {
          const detailInfo = detailRes.data.rows[0];
          matchedEmployeeProfileId.value = detailInfo.objectId || '';
          detailFormList.value.forEach(item => {
            if (item.prop === 'attachmentId' || item.prop === 'device1' || item.prop === 'watchImei') return;
            item.value = detailInfo[item.prop] || '';
          });
          Message.success('Matched profile filled');
        } else {
          Message.warning('No matching profile found, please fill manually');
        }
      } else {
        Message.warning('Face match result incomplete, please fill manually');
      }
    } else {
      Message.warning('No match found, please fill manually');
    }
  } catch (error) {
    console.error('Photo upload failed:', error);
    Message.error('登记照上传失败，请重试');
  }
};
//关闭人脸识别弹窗
const handleCloseModal = () => {
  openCamera.value = false
}
const handleCameraError = (error) => {
  console.error('摄像头错误:', error)
  // 处理错误，如提示用户授权
}
</script>

<style lang="less" scoped>
.people-step-wrapper {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.step-box {
  width: 100%;
  border-radius: 12px;
  background: #0D1E4C;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 20px;

  .step-item {
    flex: 1;
    overflow: hidden;
    display: flex;
    align-items: center;
    color: #fff;
    gap: 10px;

    .step-index {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(168, 168, 168, 0.5);

      &.active {
        background: #0B44E1;
        cursor: pointer;
      }
    }

    .step-text {
      font-size: 16px;
      line-height: 24px;
    }

    .step-line {
      flex: 1;
      overflow: hidden;
      height: 1px;
      background: rgba(255, 255, 255, 0.3);
    }
  }
}

main {
  flex: 1;
  overflow: hidden;
  background: rgba(13, 30, 76, 0.3);
  border: 1px solid rgba(48, 106, 206, 0.5);
  border-radius: 12px;
  padding: 30px;
  display: flex;
  flex-direction: column;
  gap: 30px;

  .title {
    display: flex;
    align-items: center;

    span {
      font-size: 22px;
      line-height: 32px;
      color: #fff;
      margin-right: 18px;
    }

    div {
      padding: 6px 16px;
      border-radius: 4px;
      background: #103999;
      display: flex;
      align-items: center;
      gap: 8px;
      color: #33FFF1;
      margin-right: 15px;
      cursor: pointer;

      img {
        width: 16px;
        height: 16px;
      }
    }
  }
}

:deep(.arco-form) {
  .arco-form-item-label {
    line-height: 20px;
    color: #fff;
  }
}

.brief-step {
  width: 100%;
  display: flex;
  flex-direction: column;

  .brief-title {
    padding: 20px;
    background: #0D1E4C;
    border-radius: 8px;
  }
}

.attachment-actions {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.camera-card {
  width: 150px;
  height: 150px;
  box-sizing: border-box;
  padding: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  cursor: pointer;
  color: #33FFF1;
  font-size: 14px;

  .arco-icon {
    font-size: 28px;
  }

  img {
    width: 28px;
    height: 28px;
  }

  &:hover {
    border-color: #33FFF1;
    background: rgba(48, 101, 244, 0.15);
  }
}


</style>
