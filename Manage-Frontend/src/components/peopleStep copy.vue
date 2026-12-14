<template>
  <div class="people-step-wrapper">
    <div class='step-box'>
      <div class="step-item" v-for="(item, index) in stepList" :key="item" @click="handleChangeStep(index)">
        <div :class="current == index ? 'active' : ''" class="step-index">{{ index + 1 }}</div>
        <div class="step-text">{{ item }}</div>
        <div class="step-line" v-show="index < 3"></div>
      </div>
    </div>
    <main>
      <div class="title">
        <span>{{ stepList[current] }}</span>       
        <div v-show="current == 0"  @click="handleOption('人脸查找')">人脸查找</div>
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
              <a-form-item :key="item.label" :label="item.label" :field="item.prop">
                <div v-if="item.prop == 'attachmentId'">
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
                </div>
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
            <a-button type="primary" @click="handleOption('确认人员信息')">确认人员信息</a-button>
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
        <div v-show="current == 3" class="entrance-step">
          <div class="tip">上传入场照片</div>
          <a-upload accept=".png,.jpg,.jpeg,.webp" name="fileInput" :show-file-list="false" @change="onEntranceChange"
            @progress="onEntranceProgress" :custom-request="customEntranceRequest">
            <template #upload-button>
              <div :class="`arco-upload-list-item${entranceFile && entranceFile.status === 'error' ? ' arco-upload-list-item-error' : ''
                }`">
                <div class="arco-upload-list-picture " v-if="entranceFile && entranceFile.url">
                  <img :src="entranceFile.url" />
                  <a-progress v-if="entranceFile.status === 'uploading' && entranceFile.percent < 100"
                    :percent="entranceFile.percent" type="circle" size="mini" />
                </div>
                <div class="picture-card" v-else>
                  <img src="@/assets/img/setting/upload.png" alt="" srcset="">
                </div>
              </div>
            </template>
          </a-upload>
          <div class="form-footer">
            <a-button type="primary" @click="handleOption('确认入场')">确认入场</a-button>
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
    title="人脸识别" class="setting-project-modal" >
      <div class="photo-page">
        <!-- @photo-captured="handlePhotoCaptured" -->
        <CameraCapture           
           @photo-confirmed="handlePhotoCaptured"
          @close-modal="handleCloseModal"
          @camera-error="handleCameraError"
        />
      </div>
    </a-modal>
    <!-- 人脸查找弹窗 -->
    <a-modal v-model:visible="peopleCompareVisible" title-align="start" :mask="false" :width="780" :footer="false"
      title="人脸查找" class="setting-project-modal face-modal" :mask-closable="false" unmount-on-close @close="close">
      <div class="people-compare-wrapper">
        <span class="upload-button-text">上传图片</span>
        <div class="face-upload-box">
          <a-upload accept=".png,.jpg,.jpeg,.webp" :auto-upload="false" :show-file-list="false" @change="onFaceChange"
            @progress="onFaceProgress">
            <template #upload-button>
              <div ref="uploadTriggerRef" v-show="false"></div>
              <div :class="`arco-upload-list-item${faceFile && faceFile.status === 'error' ? ' arco-upload-list-item-error' : ''
                }`">
                <div class="arco-upload-list-picture face-upload" v-if="faceFile && faceFile.url">
                  <img :src="faceFile.url" />
                  <a-progress v-if="faceFile.status === 'uploading' && faceFile.percent < 100"
                    :percent="faceFile.percent" type="circle" size="mini" />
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
              <a-button v-show="faceFile && faceFile.url" @click="handleOption('重新上传')">重新上传</a-button>
              <a-button :loading="loading" @click="handleOption('开始查询')">开始查询</a-button>
            </div>
          </div>
        </div>
      </div>
      <div class="query-result">
        <span class="query-result-text">查询结果</span>
        <a-table :columns="faceResultColumns" :data="faceResultTableData" :pagination="false" :scroll="{ y: 400 }">
          <template #attachment="{ record }">
            <div class="operate-btn" @click="previewImg(record.attachment)" v-if="record.attachment">
              <img src="@/assets/img/setting/preview.png" alt="">预览
            </div>
            <div v-else>无附件</div>
          </template>
        </a-table>
      </div>
    </a-modal>
    <a-image-preview :src="previewImgUrl" v-model:visible="showPreview" />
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
import { getToolData, delStaff, staffEnter, bindDevice, saveTool, updateCurStep,
  getList, save, queryFace , addFace
 } from '@/api/staff'
import { getFileUrlAfterUpload, uploadRequest } from '@/api/file'
import CameraCapture from './CameraCapture.vue'
const props = defineProps({
  projectId: {
    type: String,
    default: ''
  },
})
const emits = defineEmits(['close'])
const stepList = ['人员信息', '工器具', '交底情况', '入场']
const current = ref(0)
const realStep = ref(0)
const staffId = ref()
const queryParams = reactive({
  xm: '',
  sfzh: '',
  page: 1,
  pageSize: 10
})
const minSimilarity = ref(0)
const loading = ref(false)
const detailFormList = ref([
  { label: '姓名', value: '', prop: 'name' },
  { label: '性别', value: '', prop: 'gender' },
  // { label: '工号', value: '', prop: 'gh' },
  { label: '身份证号', value: '', prop: 'id' },
  { label: '联系电话', value: '', prop: 'phone' },
  { label: '工作单位', value: '', prop: 'company' },
  { label: '工作部门', value: '', prop: 'department' },
  { label: '设备Id', value: '未绑定', prop: 'device1', readonly: false },
  { label: '登记照', value: '', prop: 'attachmentId' },
])
const faceResultColumns = [
  {
    title: '姓名',
    dataIndex: 'name',
    align: 'center'
  },
  {
    title: '性别',
    dataIndex: 'gender',
    align: 'center'
  },
  {
    title: '身份证号',
    dataIndex: 'id',
    align: 'center',
    width: 150
  },
  {
    title: '联系电话',
    dataIndex: 'phone',
    align: 'center',
    width: 150
  },
  {
    title: '照片',
    dataIndex: 'attachment',
    slotName: 'attachment'
  },
  {
    title: '相似度',
    dataIndex: 'score',
    align: 'center',
    width: 120
  }
]
const faceFile = ref()
const faceResultTableData = ref([])
const peopleFile = ref(); // 人员登记照
const toolFile = ref(); // 工具照片
const briefChecked = ref(false) //交底
const entranceFile = ref() // 入场照片
const openCamera = ref(false) //人脸识别摄像头弹窗
const peopleCompareVisible = ref(false)//人脸查找弹窗
// 安全帽绑定
const bindIconText = computed(() => {
  const data = detailFormList.value.find(x => x.prop === 'device1')?.value
  return data && data !== '未绑定' ? { icon: lock, text: '智能安全帽解绑' } : { icon: scan, text: '智能安全帽绑定' }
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
const entranceForm = reactive({
  attachmentId: ''
})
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
const onEntranceChange = (_, currentFile) => {
  entranceFile.value = {
    ...currentFile,
  };
};
const onEntranceProgress = (currentFile) => {
  entranceFile.value = currentFile;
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
const customEntranceRequest = async (option) => {
  try {
    const compressedFile = await compressImage(option.fileItem.file);

    const formData = new FormData();
    formData.append('fileInput', compressedFile);

    const res = await uploadRequest('SM_StaffInfo', `rczp?BizObjectId=${staffId.value}`, formData)
    if (res?.data[0]) {
      entranceForm.attachmentId = res.data[0].objectId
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
    确认人员信息: () => {
      const requiredFields = detailFormList.value.filter(item => item.prop !== 'device1');
      const emptyField = requiredFields.find(item => !item.value?.toString().trim());
      if (emptyField) Message.warning(`${emptyField.label}不能为空`);

      // 身份证格式校验（15/18位）
      const idItem = detailFormList.value.find(item => item.prop === 'id');
      if (!/^(\d{15}$|^\d{17}(\d|X|x))$/.test(idItem.value)) {
        return Message.warning('身份证号格式不正确')
      }

      // 联系电话校验（手机号/固话）
      const phoneItem = detailFormList.value.find(item => item.prop === 'phone');
      if (!/^(1[3-9]\d{9}$)|(0\d{2,3}-?\d{7,8})$/.test(phoneItem.value)) {
        return Message.warning('联系电话格式不正确')
      }
      const index = detailFormList.value.findIndex(item => item.prop === 'attachmentId')
      if (!detailFormList.value[index].value) {
        return Message.warning('请先上传照片')
      }
      const deviceId = detailFormList.value.find(x => x.prop == 'device1').value
      const requestSave = () => {
        const params = {
          ...detailFormList.value.reduce((acc, cur) => {
            acc[cur.prop] = cur.value
            return acc
          }, {}),
          parentId: props.projectId,
        }
        staffEnter(params).then(res => {
          const { status, message, data } = res
          console.log(status, message, data)
          if (status) {
            Message.success('确认成功')
            staffId.value = data.objectId
            current.value = 1
            getToolList()
            realStep.value = Math.max(realStep.value || 0, 1)
            if (deviceId && deviceId !== '未绑定') {
              bindDevice(staffId.value, deviceId).then(res => {
                Message.success('绑定成功')
              })
            }
          } else {
            Modal.warning({
              title: '提示',
              content: message
            });
          }
        })
      }
      if (!deviceId || deviceId == '未绑定') {
        let modalInstance = Modal.warning({
          title: '提示',
          content: '当前暂未绑定安全帽设备',
          hideCancel: false,
          onOk: () => {
            requestSave()
            modalInstance.close()
          },
          onCancel: () => {
            modalInstance.close()
          }
        })
        return
      }
      requestSave()
    },
    工器具下一步: () => {
      updateStep()
      current.value = 2
      realStep.value = Math.max(realStep.value, 2)
    },
    新增工器具: () => {
      addToolVisible.value = true
    },
    工器具保存: () => {
      const params = {
        ...toolFormData,
        staffId: staffId.value,
      }
      saveTool(params).then(res => {
        Message.success('保存成功')
        addToolVisible.value = false
        getToolList()
      })
    },
    确认交底: () => {
      if (!briefChecked.value) {
        return Message.warning('请确认是否交底')
      }
      updateStep()
      current.value = 3
      realStep.value = Math.max(realStep.value, 3)
    },
    确认入场: () => {
      updateStep()
      realStep.value = Math.max(realStep.value, 4)
      Message.success('已入场')
      emits('close')
    },
    人脸查找: () => {
      peopleCompareVisible.value = true
      minSimilarity.value = 50
      loading.value = false
    },
    开始查询: async () => {
      loading.value = true
      if (!faceFile.value?.file) {
        return Message.warning('请先上传图片')
      }
      
      const formData = new FormData()
      const compressedFile = await compressImage(faceFile.value.file);
      formData.append('fileInput', compressedFile)
      const groupId = 'zny'
      
      try {
        const res = await queryFace(minSimilarity.value, groupId, formData)
        loading.value = false
        
        if (res.status && res.data && res.data.data && res.data.data.result) {
          // 先清空结果表格
          faceResultTableData.value = []
          
          // 第一步：收集所有人脸识别结果中的sfzh和score信息
          const faceResults = res.data.data.result.map(item => ({
            id: item.user_id, // 假设user_id就是sfzh
            score: item.score,
            // 保留原始数据，以便后续处理
            rawItem: item
          }))
          
          // 第二步：根据sfzh批量查询详细信息并合并
          for (const faceItem of faceResults) {
            try {
              // 根据sfzh查找相同的人员详细信息
              const params = {
                page: 1,
                pageSize: 10,
                filter: [
                  {name: "name", value: ""},
                  {name: "id", value: faceItem.id}
                ]
              }
              
              const detailRes = await getList(params)
              if (detailRes.status && detailRes.data.rows && detailRes.data.rows.length > 0) {
                // 获取第一个匹配的详细信息
                const detailInfo = detailRes.data.rows[0]
                
                // 第三步：合并数据并将objectId修改为attachment
                const mergedData = {
                  ...detailInfo,           // 详细信息字段
                  score: faceItem.score,    // 从人脸识别结果中获取score
                  // attachment: detailInfo.objectId, // 将objectId字段修改为attachment
                  attachment: getFileUrl('SM_EmployeeProfile', detailInfo.objectId, 'djz'), // 直接构建完整URL          
                }
                
                // 将合并后的数据添加到结果表格中
                faceResultTableData.value.push(mergedData)
              } else {
                console.log(`未找到sfzh为${faceItem.id}的人员信息`)
                // 如果没有找到详细信息，也可以添加仅包含sfzh和score的记录
                faceResultTableData.value.push({
                  id: faceItem.id,
                  score: faceItem.score,
                  attachment: '',
                  name: '未知',
                  gender: '',
                  phone: '',
                  company: '',
                  department: ''
                })
              }
            } catch (error) {
              console.error('获取人员详情失败:', error)
              // 错误处理：即使某个查询失败，也不影响其他结果
            }
          }
          
          // 更新总数
          total.value = faceResultTableData.value.length
          console.log('整合后的人脸查询结果:', faceResultTableData.value)
        }
      } catch (e) {
        loading.value = false
        console.error('人脸查询失败:', e)
      }
    },
  }
  obj[item]()
}
// 更新步骤
const updateStep = () => {
  updateCurStep(staffId.value, Number(current.value) + 1).then(res => {
    console.log('更新步骤', res)

  })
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
  openCamera.value = true //打开人脸识别弹窗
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
  console.log('拍摄的照片:', photo);
  try {
    // 1. 将base64转换为blob（关键步骤：与上传组件保持一致的文件格式）
    const base64Data = photo.url.split(',')[1]; // 提取base64数据部分
    const binaryString = atob(base64Data);
    const uint8Array = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      uint8Array[i] = binaryString.charCodeAt(i);
    }
    const photoBlob = new Blob([uint8Array], { type: 'image/jpeg' });

    // 2. 压缩图片（复用现有压缩逻辑）
    const compressedFile = await compressImage(photoBlob);

    // 3. 构造表单数据并上传（与customPeopleRequest保持完全一致的参数）
    const formData = new FormData();
    formData.append('fileInput', compressedFile);
    const res = await uploadRequest('SM_StaffInfo', 'djz', formData);

    // 4. 处理接口返回（增加严谨的判空逻辑）
    if (!res) {
      throw new Error('上传接口无返回数据');
    }
    if (!res.data || res.data.length === 0) {
      throw new Error('上传接口返回数据格式不正确');
    }

    // 5. 赋值attachmentId完成回显
    const index = detailFormList.value.findIndex(item => item.prop === 'attachmentId');
    if (index !== -1) {
      detailFormList.value[index].value = res.data[0].objectId;
      Message.success('拍照上传成功');
    }
  } catch (error) {
    console.error('拍照上传失败:', error);
    Message.error('照片上传失败，请重试');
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

.entrance-step {
  .tip {
    margin-bottom: 12px;
    font-size: 14px;
    line-height: 20px;
    color: #fff;
  }
}
</style>