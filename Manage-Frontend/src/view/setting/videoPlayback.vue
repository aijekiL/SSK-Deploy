<template>
  <div class="manage-container">
    <a-form :model="queryParams" label-align="left" size="large" auto-label-width>
      <a-row :gutter="50">
        <a-col :span="6">
          <a-form-item label="姓名" field="name">
            <a-input v-model="queryParams.name" placeholder="请输入姓名" allow-clear @clear="findPage"
              @press-enter="findPage"></a-input>
          </a-form-item>
        </a-col>
        <a-col :span="6">
          <a-form-item label="工号/证件号" field="no">
            <a-input v-model="queryParams.no" placeholder="请输入工号/证件号" allow-clear @clear="findPage"
              @press-enter="findPage"></a-input>
          </a-form-item>
        </a-col>
        <a-col :span="6">
          <a-form-item label="部门" field="department">
            <a-input v-model="queryParams.department" placeholder="请输入部门" allow-clear @clear="findPage"
              @press-enter="findPage"></a-input>
          </a-form-item>
        </a-col>
        <a-col :span="6">
          <a-form-item label="">
            <a-button type="primary" @click="findPage">查询</a-button>
            <a-button type="outline" style="margin-left: 12px;" @click="resetQuery">重置</a-button>
          </a-form-item>
        </a-col>
      </a-row>
    </a-form>
    <div class="query-tip">系统保留七天内录像</div>
    <a-table :columns="columns" :data="tableData" :scroll="{ y: 540 }" :loading="loading" :pagination="{
      current: queryParams.page,
      pageSize: queryParams.pageSize,
      total: total,
      showTotal: true, showJumper: true, showPageSize: true,
      onChange: (current) => handleCurrentPage(current),
      onPageSizeChange: (pageSize) => handlePageSize(pageSize)
    }">
      <template #index="{ rowIndex }">
        {{ rowIndex + 1 }}
      </template>
      <template #duration="{ record }">
        {{ formatDuration(record.durationSeconds) }}
      </template>
      <template #fileSize="{ record }">
        {{ formatFileSize(record.fileSizeBytes) }}
      </template>
      <template #action="{ record }">
        <div class="action-group">
          <div class="operate-btn" @click="handlePlay(record)">
            <img src="@/assets/img/setting/preview.png" alt="">播放
          </div>
          <div class="operate-btn" @click="handleDownload(record)">
            <img src="@/assets/img/setting/edit.png" alt="">下载
          </div>
        </div>
      </template>
    </a-table>
    <!-- 视频播放弹窗 -->
    <a-modal v-model:visible="playVisible" title-align="start" :mask="false" :width="880" :footer="false"
      :title="playTitle" class="setting-project-modal" :mask-closable="false" unmount-on-close @close="playUrl = ''">
      <video v-if="playUrl" :src="playUrl" controls autoplay class="play-video"></video>
      <a-empty v-else description="无法获取录像地址" />
    </a-modal>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { Message } from '@arco-design/web-vue'
import { getVideoClipPage, downloadVideoClip } from '@/api/video'

const queryParams = reactive({
  name: '',
  no: '',
  department: '',
  page: 1,
  pageSize: 10
})
const total = ref(0)
const tableData = ref([])
const loading = ref(false)
const playVisible = ref(false)
const playUrl = ref('')
const playTitle = ref('视频回放')

const columns = [
  { title: '序号', dataIndex: 'index', slotName: 'index', align: 'center', width: 70 },
  { title: '姓名', dataIndex: 'name', align: 'center' },
  { title: '工号/证件号', dataIndex: 'no', align: 'center', width: 170 },
  { title: '部门', dataIndex: 'department', align: 'center' },
  { title: '设备ID', dataIndex: 'deviceId', align: 'center' },
  { title: '开始时间', dataIndex: 'startTime', align: 'center', width: 160 },
  { title: '结束时间', dataIndex: 'endTime', align: 'center', width: 160 },
  { title: '时长', dataIndex: 'duration', slotName: 'duration', align: 'center', width: 90 },
  { title: '大小', dataIndex: 'fileSize', slotName: 'fileSize', align: 'center', width: 90 },
  { title: '操作', dataIndex: 'action', slotName: 'action', align: 'center', width: 140 }
]

const formatDuration = (seconds) => {
  const value = Number(seconds) || 0
  const minute = Math.floor(value / 60)
  const second = value % 60
  return `${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`
}

const formatFileSize = (bytes) => {
  const value = Number(bytes) || 0
  if (value >= 1024 * 1024) return (value / 1024 / 1024).toFixed(1) + 'MB'
  if (value >= 1024) return (value / 1024).toFixed(0) + 'KB'
  return value + 'B'
}

const findPage = () => {
  loading.value = true
  const params = {
    page: queryParams.page,
    pageSize: queryParams.pageSize,
    sort: 'StartTime',
    order: 'DESC',
    filter: [
      { name: 'Name', value: queryParams.name },
      { name: 'No', value: queryParams.no },
      { name: 'Department', value: queryParams.department }
    ].filter(x => x.value)
  }
  getVideoClipPage(params).then(res => {
    const { status, message, data } = res
    if (status) {
      tableData.value = data.rows || []
      total.value = data.total || 0
    } else {
      Message.warning(message || '查询失败')
    }
  }).catch(() => {
    Message.error('查询失败')
  }).finally(() => {
    loading.value = false
  })
}

const resetQuery = () => {
  queryParams.name = ''
  queryParams.no = ''
  queryParams.department = ''
  queryParams.page = 1
  findPage()
}

const handleCurrentPage = (current) => {
  queryParams.page = current
  findPage()
}

const handlePageSize = (pageSize) => {
  queryParams.pageSize = pageSize
  queryParams.page = 1
  findPage()
}

const handlePlay = (record) => {
  if (!record.relPath) {
    return Message.warning('该片段缺少录像文件路径')
  }
  playTitle.value = `视频回放 - ${record.name || record.deviceId} ${record.startTime}`
  // 录像文件通过 nginx /zlm 代理回源到 ZLM 的 HTTP 文件服务（playerUrl 即 /zlm）
  playUrl.value = `${(window.config.playerUrl || '').replace(/\/$/, '')}/${record.relPath.replace(/^\//, '')}`
  playVisible.value = true
}

const handleDownload = async (record) => {
  try {
    await downloadVideoClip(record.objectId)
    Message.success('已下载到本地')
  } catch (error) {
    console.error('下载失败:', error)
    Message.error(error?.message || '下载失败，请重试')
  }
}

onMounted(() => {
  findPage()
})
</script>

<style lang="less" scoped>
@import '@/assets/style/manage.less';

.query-tip {
  color: rgba(255, 255, 255, 0.65);
  font-size: 13px;
  margin: 0 0 12px 4px;
}

.play-video {
  width: 100%;
  max-height: 520px;
  background: #000;
}
</style>
