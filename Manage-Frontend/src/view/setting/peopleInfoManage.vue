<template>
  <div class="manage-container">
    <a-form :model="queryParams" label-align="left" size="large" auto-label-width>
      <a-row :gutter="50">
        <a-col :span="8">
          <a-form-item label="姓名" field="name">
            <a-input v-model="queryParams.name" placeholder="请输入姓名" allow-clear></a-input>
          </a-form-item>
        </a-col>
        <a-col :span="8">
          <a-form-item label="身份证号" field="id">
            <a-input v-model="queryParams.id" placeholder="请输入身份证号" allow-clear></a-input>
          </a-form-item>
        </a-col>
        <a-col :span="8">
          <a-form-item label="">
            <a-button type="primary" @click="findPage">查询</a-button>
            <a-button type="outline" @click="resetQuery">重置</a-button>
          </a-form-item>
        </a-col>
      </a-row>
    </a-form>
    <div class="operate-btn page-btn">
      <div v-for="item in ['新增人脸信息', '人脸查找']" :key="item" @click="handleOption(item)">
        <img src="@/assets/img/setting/add.png" alt="" v-show="item === '新增人脸信息'">
        {{ item }}
      </div>
    </div>
    <a-table :columns="faceInfoColumns" :data="faceInfoTableData" :scroll="{ y: 600 }" :pagination="{
      current: queryParams.page,
      pageSize: queryParams.pageSize,
      total: total,
      showTotal: true, showJumper: true, showPageSize: true, onChange: (current) => handleCurrnntPage(current),
      onPageSizeChange: (pageSize) => handlePageSize(pageSize)
    }">
      <template #index="{ rowIndex }">
        {{ rowIndex + 1 }}
      </template>
      <template #action="{ record }">
        <div class="action-group">
          <div class="operate-btn" @click="handleOption('编辑', record)">
            <img src="@/assets/img/setting/edit.png" alt="">编辑
          </div>
          <div class="operate-btn" @click="handleOption('删除', record)">
            <img src="@/assets/img/setting/delete.png" alt="">删除
          </div>
        </div>
      </template>
    </a-table>
    <a-modal v-model:visible="peopleUpdateVisible" title-align="start" :mask="false" :width="850" :footer="false"
      :title="modalTitle + '人脸信息'" class="setting-project-modal" :mask-closable="false" unmount-on-close @close="close">
      <a-form label-align="left" size="large" layout="vertical">
        <div  @click="handleCamera()" class="operate-btn page-btn" style="text-decoration: none;">
          <div >拍摄照片</div>
        </div>         
        <a-row :gutter="50">
          <a-col :span="8" v-for="item in detailFormList">
            <a-form-item :key="item.label" :label="item.optional ? `${item.label}（选填）` : item.label" :field="item.prop">
              <div v-if="item.prop == 'attachmentId'" style="width: 150px;height: 150px;">
                <a-upload accept=".png,.jpg,.jpeg,.webp" :auto-upload="true" name="fileInput"
                  :fileList="[]" :show-file-list="false"
                  @change="onPeopleChange" @progress="onPeopleProgress" :custom-request="customPeopleRequest">
                  <template #upload-button>
                    <div :class="`arco-upload-list-item${peopleFile && peopleFile.status === 'error' ? ' arco-upload-list-item-error' : ''
                      }`">
                      <div class="picture-card" v-if="modalTitle == '新增'">
                        <img src="@/assets/img/setting/upload.png" width="24" height="24" alt="" srcset="">
                      </div>
                      <img v-else :src="item.value ? getFileUrlAfterUpload(item.value) : getFileUrl('SM_EmployeeProfile', objectId, 'djz')" width="150" height="150">
                    </div>
                  </template>
                </a-upload>
              </div>
              <a-select v-model="item.value" placeholder="请选择性别" v-else-if="item.prop === 'gender'">
                <a-option v-for="item in ['男', '女']" :key="item">{{ item }}</a-option>
              </a-select>
              <a-input v-else v-model="item.value" :placeholder="'请输入' + item.label" allow-clear></a-input>
            </a-form-item>
          </a-col>
        </a-row>
        <div class="form-footer">
          <a-button type="primary" @click="handleOption('确认')" :disabled="buttonDisabled">确认</a-button>
        </div>
      </a-form>
    </a-modal>
    <FaceSearch 
    v-model:visible="peopleCompareVisible" 
    :group-id="groupId"
    @close="handleFaceSearchClose"
  />
    <!-- <a-modal v-model:visible="peopleCompareVisible" title-align="start" :mask="false" :width="780" :footer="false"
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
    </a-modal> -->
    <a-modal v-model:visible="openCamera" title-align="start" :mask="false" :width="600" :footer="false"
    title="人脸识别" class="setting-project-modal" >
      <div class="photo-page">
        <CameraCapture 
          @photo-confirmed="handlePhotoCaptured"
          @close-modal="handleCloseModal"
          @camera-error="handleCameraError"
        />
      </div>
    </a-modal>
    <a-image-preview :src="previewImgUrl" v-model:visible="showPreview" />
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, watch, computed } from 'vue'
import { Message, Modal } from '@arco-design/web-vue';
import { compressImage } from '@/utils/common.js'
import { uploadRequest, getFileUrl, getFileUrlAfterUpload } from '@/api/file'
import { getList, save, queryFace , addFace, deleteEmployeeProfile } from '@/api/staff'
import FaceSearch from '@/components/FaceSearch.vue'
import CameraCapture from '@/components/CameraCapture.vue'
const modalTitle = ref('新增')
const openCamera = ref(false)//人脸识别摄像头弹��?
const objectId = ref('')
const queryParams = reactive({
  name: '',
  id: '',
  page: 1,
  pageSize: 10
})
const total = ref(0)
const peopleFile = ref()
const faceFile = ref()
const uploadTriggerRef = ref(null);
const peopleUpdateVisible = ref(false)
const peopleCompareVisible = ref(false)
const groupId = ref('zny') 
const minSimilarity = ref(0)
const loading = ref(false)
const buttonDisabled=computed(()=>{
  const index = detailFormList.value.findIndex(item => item.prop === 'attachmentId')
  // Existing profiles already have a stored registration photo even when
  // the list API does not return its attachment id.
  return !detailFormList.value[index].value && !objectId.value
})
const onPeopleChange = (_, currentFile) => {
  peopleFile.value = {
    ...currentFile,
  };
};
const onPeopleProgress = (currentFile) => {
  peopleFile.value = currentFile;
};
const onFaceChange = (_, currentFile) => {
  faceFile.value = {
    ...currentFile 
  }
  console.log(faceFile.value)
};
const onFaceProgress = (currentFile) => {
  faceFile.value = currentFile;
};
const close = () => {
  objectId.value = ''
  editingId.value = ''
  console.log('关闭')
  peopleFile.value = null
  detailFormList.value.forEach(item => {
    item.value = ''
  })
  faceFile.value = null
  faceResultTableData.value=[]
}
const faceInfoColumns = [
  {
    title: '序号',
    dataIndex: 'index',
    slotName: 'index',
    align: 'center'
  },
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
    title: '工作部门',
    dataIndex: 'department',
    align: 'center'
  },
  {
    title: '工作单位',
    dataIndex: 'company',
    align: 'center'
  },
  {
    title: '手表IMEI',
    dataIndex: 'watchImei',
       align: 'center'
  },
  {
    title: '联系电话',
    dataIndex: 'phone',
    align: 'center'
  },
  {
    title: '操作',
    dataIndex: 'action',
    slotName: 'action',
    align: 'center'
  }
]
const faceInfoTableData = ref([])
const detailFormList = ref([
  { label: '姓名', value: '', prop: 'name' },
  { label: '性别', value: '', prop: 'gender' },
  { label: '联系电话', value: '', prop: 'phone' },
  { label: '工作单位', value: '', prop: 'company', optional: true },
  { label: '工作部门', value: '', prop: 'department', optional: true },
  { label: '设备Id', value: '', prop: 'device1' },
  { label: '手表IMEI', value: '', prop: 'watchImei', optional: true },
  { label: '登记照', value: '', prop: 'attachmentId' },
])
const editingId = ref('')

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
const faceResultTableData = ref([])
const findPage = () => {
  const params = {
    page: 1,
    pageSize: 10,
    filter: Object.keys(queryParams).filter(x => !['page', 'pageSize'].includes(x)).map(x => {
      return { name: x, value: queryParams[x] }
    })
  }
  getList(params).then(res => {
    console.log('测试res的数据9010',res)
    const { status, message, data } = res
    if (status) {       
      faceInfoTableData.value = res.data.rows
      total.value = res.data.total
    } 
    else { 
      console.log('message测试是否触发',res.status,res.message)
      Modal.warning({
        title: '提示',
        content: message
      });
    }
  })
}
const resetQuery = () => {
  Object.keys(queryParams).filter(x => !['page', 'pageSize'].includes(x)).forEach(item => {
    queryParams[item] = ''
  })
  findPage()
}
const customPeopleRequest = async (option) => {
  console.log(option,'进入上传照片')
  try {
    const compressedFile = await compressImage(option.fileItem.file);
    const formData = new FormData();
    formData.append('fileInput', compressedFile);
    uploadRequest('SM_EmployeeProfile', 'djz', formData).then(res => {
      if (res?.data[0]) {    
        const index = detailFormList.value.findIndex(item => item.prop === 'attachmentId')
        detailFormList.value[index].value = res.data[0].objectId
      }
      option.onSuccess(res.data);
    })
  } catch (error) {
    option.onError(error);
  }
};
const handleOption = (item, record = null) => {
  const obj = {
    确认: () => {
      const requiredFields = detailFormList.value.filter(item => ['name', 'gender', 'phone', 'device1'].includes(item.prop));
      const emptyField = requiredFields.find(item => !item.value?.toString().trim());
      if (emptyField) return Message.warning(`${emptyField.label}不能为空`);

      const watchImeiItem = detailFormList.value.find(item => item.prop === 'watchImei');
      const watchImeiValue = watchImeiItem?.value?.toString().trim() || '';
      if (watchImeiValue && !/^\d{15}$/.test(watchImeiValue)) {
        return Message.warning('手表IMEI应为15位数字')
      }

      // 联系电话校验（手机号/固话��?
      const lxdhItem = detailFormList.value.find(item => item.prop === 'phone');
      if (!/^(1[3-9]\d{9}$)|(0\d{2,3}-?\d{7,8})$/.test(lxdhItem.value)) {
        return Message.warning('联系电话格式不正确')
      }
      const index = detailFormList.value.findIndex(item => item.prop === 'attachmentId')
      if (!detailFormList.value[index].value && !objectId.value) {
        return Message.warning('请先上传照片')
      }
      const params = detailFormList.value.reduce((acc, cur) => {
        acc[cur.prop] = cur.value
        return acc
      }, {})
      if (!params.attachmentId) {
        delete params.attachmentId
      }
      if (objectId.value) {
        params.objectId = objectId.value
        params.id = editingId.value
      }
      save(params).then(res => {
        const { status, message, data } = res
        if (status) {
          peopleUpdateVisible.value = false
          Message.success(message)
          // const groupId = localStorage.getItem('systemProjectId')
          const groupId = 'zny'//后端不需要写��?
          // A profile edit may keep the existing photo. In that case there is
          // no local File to send to the legacy face endpoint.
          if (!peopleFile.value?.file) return
          const formData = new FormData()
          // const userInfo = JSON.stringify({
          //   name: params.name,
          //   gender: params.gender,
          //   id: params.id,
          //   phone: params.phone,
          //   department: params.department,
          //   company: params.company,
          // })
          const userInfo= 'aa';//后端不需要写��?
          console.log(peopleFile.value.file,faceFile.value,peopleFile.value)
          formData.append('fileInput', peopleFile.value.file)          
          console.log('formData111111111',formData)
          //添加人脸到用户组
          addFace(params.id,userInfo,groupId,formData).then(res => {            
            console.log("添加人脸到用户组测试数据",res,params,formData,userInfo)
          })
        } else {
          Modal.warning({
            title: '提示',
            content: message
          });
          findPage()
        }
      })
    },
    编辑: () => {
      modalTitle.value = '编辑'
      // 保存当前设备ID
      objectId.value = record.objectId
      editingId.value = record.id || ''
      // 填充表单数据
      detailFormList.value.forEach(item => {
        item.value = record[item.prop] ?? record[item.prop.charAt(0).toUpperCase() + item.prop.slice(1)] ?? ''
      })
      console.log(detailFormList.value, objectId.value)
      // 显示模态框
      peopleUpdateVisible.value = true
    },
    删除: () => {
      if (!record?.objectId) {
        return Message.warning('请选择要删除的人员信息')
      }
      let modalInstance = Modal.warning({
        title: '提示',
        content: '确定要删除该人员档案吗？',
        hideCancel: false,
        onOk: () => {
          deleteEmployeeProfile(record.objectId).then(res => {
            if (res.status) {
              Message.success(res.message || '删除成功')
              findPage()
            } else {
              Message.error(res.message || '删除失败')
            }
          })
          modalInstance.close()
        },
        onCancel: () => {
          modalInstance.close()
        }
      })
    },

    新增人脸信息: () => {
      modalTitle.value = '新增'
      objectId.value = ''
      peopleUpdateVisible.value = true
      detailFormList.value.forEach(item => {
        item.value = ''
      })
    },
    人脸查找: () => {
      peopleCompareVisible.value = true
      // minSimilarity.value = 50
      // loading.value = false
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
        console.log('人脸查询结果:', res)
        if (res.status && res.data && res.data.data && res.data.data.result) {
          // 先清空结果表格
          faceResultTableData.value = []
          
          // 第一步：收集所有人脸识别结果中的sfzh和score信息
          const faceResults = res.data.data.result.map(item => ({
            id: item.user_id, // 假设user_id就是id
            score: item.score,
            // 保留原始数据，以便后续处理
            rawItem: item
          }))
          
          // 第二步：根据id批量查询详细信息并合并
          for (const faceItem of faceResults) {
            try {
              // 根据id查找相同的人员详细信息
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
                  department: '',
                  company: ''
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
    // 开始查��? async () => {
    //   loading.value = true
    //   if (!faceFile.value?.file) {
    //     return Message.warning('请先上传图片')
    //   }
    //   const formData = new FormData()
    //   const compressedFile = await compressImage(faceFile.value.file);
    //   formData.append('fileInput', compressedFile)
    //   // const groupId = localStorage.getItem('systemProjectId')
    //   const groupId = 'zny'
    //   queryFace(minSimilarity.value, groupId , formData).then(res => {
    //     if (res.status) {
    //       loading.value = false
    //       faceResultTableData.value = res.data.data.result.map(item => {
    //         console.log('11111',item,item.user_id)

    //         const params = {
    //           page: 1,
    //           pageSize: 10,
    //           filter: [{name: "name", value: ""}, {name: "id", value: item.user_id}]
    //         }
    //         getList(params).then(res => {        
    //           console.log('22222222222',res.data.rows[0])
    //             const { status, message, data } = res
    //             faceInfoTableData.value = data.rows
    //             total.value = data.total
    //             // if (status) {
    //             //   // faceInfoTableData.value = data.rows
    //             //   // total.value = data.total
    //             // } else {
    //             //   Modal.warning({
    //             //     title: '提示',
    //             //     content: message
    //             //   });
    //             // }
    //           })
    //         return {
    //           ...item, ...JSON.parse(item.user_info)
    //         }
    //       })
    //     }
    //   }).catch(e => {
    //     loading.value = false
    //   })
    // },
    重新上传: () => {
      uploadTriggerRef.value?.click();
    }
  }
  obj[item]()
}
const handleCurrnntPage = (current) => {
  queryParams.page = current
  findPage()
}
const handlePageSize = (pageSize) => {
  queryParams.pageSize = pageSize
  findPage()
}
const showPreview = ref(false)
const previewImgUrl = ref('')
const previewImg = (item) => {
  previewImgUrl.value = item
  showPreview.value = true
}
onMounted(() => {
  findPage()
})
const handleCamera = () => {
  openCamera.value = true
}
// 人脸识别照片处理方法
const handlePhotoCaptured = async (photo) => {
  console.log('拍摄的照��?', photo);
  try {
    // 1. 将base64转换为blob（关键步骤：与上传组件保持一致的文件格式��?
    const base64Data = photo.url.split(',')[1]; // 提取base64数据部分
    const binaryString = atob(base64Data);
    const uint8Array = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      uint8Array[i] = binaryString.charCodeAt(i);
    }
    const photoBlob = new Blob([uint8Array], { type: 'image/jpeg' });

    // 2. 压缩图片（复用现有压缩逻辑��?
    const compressedFile = await compressImage(photoBlob);

    // 3. 构造表单数据并上传（与customPeopleRequest保持完全一致的参数��?
    const formData = new FormData();
    formData.append('fileInput', compressedFile);
    const res = await uploadRequest('SM_EmployeeProfile', 'djz', formData);

    // 4. 处理接口返回（增加严谨的判空逻辑��?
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
// const handlePhotoCaptured = (photo) => {
//   console.log('拍摄的照��?', photo)
//   // 找到登记照字段的索引
//   // const index = detailFormList.value.findIndex(item => item.prop === 'attachmentId')
//   // if (index !== -1) {
//   //   // 将拍摄的照片 URL 赋值给登记照字��?
//   //   detailFormList.value[index].value = photo.url
//   // }
//   // 关闭人脸识别弹窗
//   // openCamera.value = false
// }
//关闭人脸识别弹窗
const handleCloseModal = () => {
  openCamera.value = false
}
const handleCameraError = (error) => {
  console.error('摄像头错误', error)
  // 处理错误，如提示用户授权
}
</script>

<style lang="less" scoped>
@import '@/assets/style/manage.less';
</style>
