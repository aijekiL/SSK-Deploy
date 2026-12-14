<template>
  <div class="manage-container">
    <a-form :model="queryParams" label-align="left" size="large" auto-label-width>
      <a-row :gutter="50">
        <a-col :span="6">
          <a-form-item label="设备名称" field="deviceName">
            <a-input v-model="queryParams.deviceName" placeholder="请输入设备名称" allow-clear></a-input>
          </a-form-item>
        </a-col>
        <a-col :span="6">
          <a-form-item label="设备编号" field="deviceNumber">
            <a-input v-model="queryParams.deviceNumber" placeholder="请输入设备编号" allow-clear></a-input>
          </a-form-item>
        </a-col>
        <a-col :span="6">
          <a-form-item label="设备类型" field="deviceType">
            <a-select v-model="queryParams.deviceType" placeholder="请选择设备类型">
              <a-option v-for="item in typeList" :key="item.value">{{ item.label }}</a-option>
            </a-select>
          </a-form-item>
        </a-col>
        <a-col :span="6">
          <a-form-item label="">
            <a-button type="primary" @click="findPage">查询</a-button>
            <a-button type="outline" @click="resetQuery">重置</a-button>
          </a-form-item>
        </a-col>
      </a-row>
    </a-form>
    <div class="operate-btn page-btn">
      <div @click="handleOption('新增')">
        <img src="@/assets/img/setting/add.png" alt="">新增
      </div>
    </div>
    <a-table :columns="columns" :data="tableData" :scroll="{ y: 600 }" :pagination="{
      current: queryParams.page,
      pageSize: queryParams.pageSize,
      total: total,
      showTotal: true, showJumper: true, showPageSize: true, onChange: (current) => handleCurrnntPage(current),
      onPageSizeChange: (pageSize) => handlePageSize(pageSize)
    }">
      <template #index="{ rowIndex }">
        {{ rowIndex + 1 }}
      </template>
      <template #location="{ record }">
        {{ location.failed ? '加载失败' : location.loading ? '加载中' : location.byDevice.get(record.deviceId) || '未绑定' }}
      </template>
      <template #action="{ record }">
        <div class="device-actions">
          <div class="operate-btn" @click="handleOption('编辑', record)">
            <img src="@/assets/img/setting/edit.png" alt="">编辑
          </div>
          <button class="operate-btn tag-action" :disabled="location.saving || location.loading" @click="location.open(record)">
            <icon-link />{{ location.failed ? '管理标签' : location.byDevice.has(record.deviceId) ? '解绑标签' : '绑定标签' }}
          </button>
        </div>
      </template>
    </a-table>
    <a-modal v-model:visible="location.visible" title="定位标签" title-align="start" :width="460"
      class="setting-project-modal" :mask-closable="false" :closable="!location.saving" :footer="false" unmount-on-close>
      <a-form layout="vertical" size="large" class="location-form">
        <a-form-item label="设备">
          <span class="location-text">{{ location.device?.deviceName }}（{{ location.device?.deviceNumber }}）</span>
        </a-form-item>
        <a-form-item label="定位标签">
          <a-spin v-if="location.loading" />
          <span v-else-if="location.failed" class="location-text">标签加载失败</span>
          <span v-else-if="location.current" class="location-text">确认解除与标签 {{ location.current }} 的绑定？</span>
          <a-select v-else-if="location.available.length" v-model="location.selection" allow-search allow-clear
            :disabled="location.saving" placeholder="选择或搜索未绑定标签">
            <a-option v-for="tag in location.available" :key="tag.tagId" :value="tag.tagId">{{ tag.tagId }}</a-option>
          </a-select>
          <span v-else class="location-text">暂无可绑定的标签</span>
          <a-tooltip content="刷新标签">
            <a-button type="text" aria-label="刷新标签" :disabled="location.saving || location.loading" @click="location.refresh">
              <template #icon><icon-refresh /></template>
            </a-button>
          </a-tooltip>
        </a-form-item>
        <div class="form-footer">
          <a-button :disabled="location.saving" @click="location.visible = false">取消</a-button>
          <a-button type="primary" :status="location.current ? 'danger' : 'normal'" :loading="location.saving"
            :disabled="location.failed || location.loading || !(location.current || location.selection)" @click="location.submit">
            {{ location.current ? '确认解绑' : '确认绑定' }}
          </a-button>
        </div>
      </a-form>
    </a-modal>
    <a-modal v-model:visible="deviceUpdateVisible" title-align="start" :mask="false" :width="500" :footer="false"
      :title="modalTitle + '设备信息'" class="setting-project-modal" :mask-closable="false" unmount-on-close @close="close">
      <a-form label-align="left" size="large" layout="vertical">
        <a-form-item v-for="item in detailFormList" :key="item.label" :label="item.label" :field="item.prop">
          <a-select v-model="item.value" placeholder="请选择设备类型" v-if="item.prop === 'deviceType'">
            <a-option v-for="item in typeList" :key="item.value">{{ item.label }}</a-option>
          </a-select>
          <a-input v-else v-model="item.value" :placeholder="'请输入' + item.label" allow-clear></a-input>
        </a-form-item>
        <div class="form-footer">
          <a-button type="primary" @click="handleOption('确认')">确认</a-button>
        </div>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { Message, Modal } from '@arco-design/web-vue';
import { getList, save } from '@/api/device'
import { IconLink, IconRefresh } from '@arco-design/web-vue/es/icon'
import { useLocationTags } from './useLocationTags'
const location = reactive(useLocationTags())
const modalTitle = ref('新增')
const objectId = ref('')
const queryParams = reactive({
  deviceName: '',
  deviceNumber: '',
  deviceType: '',
  page: 1,
  pageSize: 10
})
const typeList = [
  {
    label: '智能安全帽',
    value: 'znaqm'
  },
  {
    label: '声光报警器',
    value: 'sgbjq'
  }
]
const total = ref(0)
const deviceUpdateVisible = ref(false)

const close = () => {
  detailFormList.value.forEach(item => {
    item.value = ''
  })
}
const columns = [
  {
    title: '序号',
    dataIndex: 'index',
    slotName: 'index',
    align: 'center'
  },
  {
    title: '设备名称',
    dataIndex: 'deviceName',
    align: 'center'
  },
  {
    title: '设备编号',
    dataIndex: 'deviceNumber',
    align: 'center'
  },
  {
    title: '设备类型',
    dataIndex: 'deviceType',
    slotName: 'deviceType',
    align: 'center',
    render: ({ record }) => {
      const type = typeList.find(t => t.value === record.deviceType)
      return type ? type.label : record.deviceType
    }
  },
  {
    title: '定位标签',
    slotName: 'location',
    align: 'center'
  },
  {
    title: '操作',
    width: 220,
    dataIndex: 'action',
    slotName: 'action',
    align: 'center'
  }
]
const tableData = ref([])
const detailFormList = ref([
  { label: '设备名称', value: '', prop: 'deviceName' },
  { label: '设备编号', value: '', prop: 'deviceNumber' },
  { label: '设备类型', value: '', prop: 'deviceType' },
])

const findPage = () => {
  location.refresh()
  const params = {
    page: queryParams.page,
    pageSize: queryParams.pageSize,
    filter: Object.keys(queryParams).filter(x => !['page', 'pageSize'].includes(x)).map(x => {
      return { name: x, value: queryParams[x] }
    })
  }
  getList(params).then(res => {
    const { status, message, data } = res
    if (status) {
      tableData.value = data.rows
      total.value = data.total
    } else {
      Modal.warning({
        title: '提示',
        content: message
      });
    }
  })
}
const resetQuery = () => {
  queryParams.page = 1
  Object.keys(queryParams).filter(x => !['page', 'pageSize'].includes(x)).forEach(item => {
    queryParams[item] = ''
  })
  findPage()
}
const handleOption = (item, record = null) => {
  const obj = {
    新增: () => {
      modalTitle.value = '新增'
      objectId.value = ''
      deviceUpdateVisible.value = true
    },
    编辑: () => {
      modalTitle.value = '编辑'
      // 保存当前设备ID
      objectId.value = record.objectId || record.deviceId
      // 填充表单数据
      detailFormList.value.forEach(item => {
        item.value = record[item.prop] || ''
      })
      // 显示模态框
      deviceUpdateVisible.value = true
    },
    确认: () => {
      const params = detailFormList.value.reduce((acc, cur) => {
        acc[cur.prop] = cur.value
        return acc
      }, {})
      // 如果是编辑操作，添加设备ID
      if (objectId.value) {
        params.deviceId = objectId.value
      }
      save(params).then(res => {
        const { status, message, data } = res
        if (status) {
          deviceUpdateVisible.value = false
          findPage()
          Message.success(message)
        } else {
          Modal.warning({
            title: '提示',
            content: message
          });
        }
      })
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
onMounted(() => {
  findPage()
})
</script>

<style lang="less" scoped>
@import '@/assets/style/manage.less';
.location-form {
  .location-text, :deep(.arco-select-view input), :deep(.arco-select-view-value) {
    color: #f0f7ff;
    overflow-wrap: anywhere;
  }
  :deep(.arco-select-view input::placeholder), :deep(.arco-select-view-placeholder),
  :deep(.arco-select-view-suffix), :deep(.arco-btn-text) {
    color: #bdddff;
  }
}
.device-actions {
  display: flex;
  justify-content: center;
  gap: 18px;
  white-space: nowrap;
}
.tag-action {
  background: transparent;
  padding: 0;
  border: 0;
  &:disabled { opacity: .6; cursor: wait; }
}
</style>
