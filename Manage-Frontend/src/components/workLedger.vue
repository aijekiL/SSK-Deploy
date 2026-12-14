<template>
  <div class="work-ledger">
    <div class="ledger-header-info">
      <div class="info-item">
        <span class="info-label">作业单位：</span>
        <a-input v-model="unitName" class="editable-input" placeholder="请输入作业单位" allow-clear />
      </div>
      <div class="info-item">
        <span class="info-label">工作负责人：</span>
        <a-input v-model="managerName" class="editable-input" placeholder="请输入工作负责人" allow-clear />
      </div>
      <div class="info-item">
        <span class="info-label">专职监护人：</span>
        <a-input v-model="guardianName" class="editable-input" placeholder="请输入专职监护人" allow-clear />
      </div>
      <div class="info-item">
        <span class="info-label">项目管理员：</span>
        <a-input v-model="administratorName" class="editable-input" placeholder="请输入项目管理员" allow-clear />
      </div>
      <div class="info-item">
        <span class="info-label">工作内容：</span>{{ header.workContent || '有限空间作业' }}
      </div>
      <div class="info-item">
        <span class="info-label">作业地点/检测位置：</span>
        <a-input v-model="locationName" class="editable-input" placeholder="请输入作业地点" allow-clear />
      </div>
      <div class="info-item role-save">
        <a-button type="primary" size="small" :loading="saving" @click="handleSaveHeader">保存</a-button>
      </div>
    </div>

    <!-- 日期筛选 -->
    <div class="ledger-date-bar">
      <span class="date-label">查询日期</span>
      <a-date-picker v-model="queryDate" value-format="YYYY-MM-DD" @change="handleDateChange" class="date-picker" />
    </div>

    <!-- 汇总模式：页签切换两张表 -->
    <a-tabs v-if="type === 'all'" v-model:active-key="activeTab" @change="handleTabChange">
      <a-tab-pane key="entryExit" title="进出登记表">
        <div class="tab-toolbar">
          <a-button type="outline" @click="openStandalone('entry')">
            <template #icon><icon-launch /></template>独立窗口打开
          </a-button>
          <a-button type="primary" :loading="exporting" @click="handleExport('EntryExit')">导出Word</a-button>
        </div>
        <a-table :columns="entryExitColumns" :data="entryExitRows" :pagination="false" row-class="ledger-row" :loading="loading">
        </a-table>
      </a-tab-pane>
      <a-tab-pane key="gas" title="气体监测记录表">
        <div class="tab-toolbar gas-legend">
          <span>安全区间：氧气19.5%~21%VOL；可燃性气体&lt;10%LEL；硫化氢&lt;7ppm；一氧化碳&lt;25ppm（每15分钟记录一次瞬时值）</span>
          <div class="toolbar-btns">
            <a-button type="outline" @click="openStandalone('gas')">
              <template #icon><icon-launch /></template>独立窗口打开
            </a-button>
            <a-button type="primary" :loading="exporting" @click="handleExport('Gas')">导出Word</a-button>
          </div>
        </div>
        <a-table :columns="gasColumns" :data="gasRows" :pagination="false" row-class="ledger-row" :loading="loading">
          <template #gasResult="{ record }">
            <span :style="{ color: record.result === '不合格' ? '#ff4d4f' : '#12FF1E' }">{{ record.result || '--' }}</span>
          </template>
        </a-table>
      </a-tab-pane>
      <a-tab-pane key="alarm" title="告警记录表">
        <div class="tab-toolbar">
          <a-button type="outline" @click="openStandalone('alarm')">
            <template #icon><icon-launch /></template>独立窗口打开
          </a-button>
          <a-button type="primary" :loading="exporting" @click="handleExport('Alarm')">导出Word</a-button>
        </div>
        <a-table :columns="alarmColumns" :data="alarmRows" :pagination="false" row-class="ledger-row" :loading="loading">
          <template #alarmIndex="{ rowIndex }">{{ rowIndex + 1 }}</template>
          <template #alarmType="{ record }">
            <span style="color: #ff4d4f">{{ record.alarmType || '--' }}</span>
          </template>
        </a-table>
      </a-tab-pane>
    </a-tabs>

    <!-- 单表模式（独立窗口）：仅进出登记表 -->
    <template v-else-if="type === 'entry'">
      <div class="tab-toolbar">
        <a-button type="primary" :loading="exporting" @click="handleExport('EntryExit')">导出Word</a-button>
      </div>
      <a-table :columns="entryExitColumns" :data="entryExitRows" :pagination="false" row-class="ledger-row"
        :loading="loading">
      </a-table>
    </template>

    <!-- 单表模式（独立窗口）：仅气体监测记录表 -->
    <template v-else-if="type === 'gas'">
      <div class="tab-toolbar gas-legend">
        <span>安全区间：氧气19.5%~21%VOL；可燃性气体&lt;10%LEL；硫化氢&lt;7ppm；一氧化碳&lt;25ppm（每15分钟记录一次瞬时值）</span>
        <a-button type="primary" :loading="exporting" @click="handleExport('Gas')">导出Word</a-button>
      </div>
      <a-table :columns="gasColumns" :data="gasRows" :pagination="false" row-class="ledger-row" :loading="loading">
        <template #gasResult="{ record }">
          <span :style="{ color: record.result === '不合格' ? '#ff4d4f' : '#12FF1E' }">{{ record.result || '--' }}</span>
        </template>
      </a-table>
    </template>

    <!-- 单表模式（独立窗口）：仅告警记录表 -->
    <template v-else-if="type === 'alarm'">
      <div class="tab-toolbar">
        <a-button type="primary" :loading="exporting" @click="handleExport('Alarm')">导出Word</a-button>
      </div>
      <a-table :columns="alarmColumns" :data="alarmRows" :pagination="false" row-class="ledger-row" :loading="loading">
        <template #alarmIndex="{ rowIndex }">{{ rowIndex + 1 }}</template>
        <template #alarmType="{ record }">
          <span style="color: #ff4d4f">{{ record.alarmType || '--' }}</span>
        </template>
      </a-table>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { Message } from '@arco-design/web-vue'
import { getEntryExitLedger, getGasLedger, getAlarmLedger, exportLedgerWord, saveLedgerHeader } from '@/api/ledger'

const props = defineProps({
  projectId: {
    type: String,
    default: ''
  },
  // all=页签汇总模式（主台账窗口）；entry/gas=单表模式（独立表窗口）
  type: {
    type: String,
    default: 'all'
  }
})

const activeTab = ref('entryExit')
const loading = ref(false)
const exporting = ref(false)
const header = ref({})
const unitName = ref('')
const managerName = ref('')
const locationName = ref('')
const guardianName = ref('')
const administratorName = ref('')
const saving = ref(false)
const entryExitRows = ref([])
const gasRows = ref([])
const alarmRows = ref([])

const formatDate = (d) => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
// 默认查询当天；后台会按人员实际在场时段筛选，包含前一日入场但当天仍在场的记录。
const queryDate = ref(formatDate(new Date()))

const entryExitColumns = [
  { title: '日期', dataIndex: 'date', align: 'center' },
  { title: '姓名', dataIndex: 'name', align: 'center' },
  { title: '单位/部门', dataIndex: 'department', align: 'center' },
  { title: '进（时:分）', dataIndex: 'enterTime', align: 'center' },
  { title: '出（时:分）', dataIndex: 'exitTime', align: 'center' },
  { title: '携带工器具及数量', dataIndex: 'tools', ellipsis: true },
  { title: '监护人', dataIndex: 'guardian', align: 'center' },
  { title: '备注', dataIndex: 'remark', align: 'center' }
]

const gasColumns = [
  { title: '氧气(%VOL)', dataIndex: 'o2', align: 'center' },
  { title: '可燃性气体(%LEL)', dataIndex: 'ch4', align: 'center' },
  { title: '硫化氢(ppm)', dataIndex: 'h2s', align: 'center' },
  { title: '一氧化碳(ppm)', dataIndex: 'co', align: 'center' },
  { title: '检测结果', dataIndex: 'result', slotName: 'gasResult', align: 'center' },
  { title: '检测时间', dataIndex: 'detectTime', align: 'center' },
  { title: '记录人', dataIndex: 'recorder', align: 'center' }
]

const alarmColumns = [
  { title: '序号', dataIndex: 'index', slotName: 'alarmIndex', width: 70, align: 'center' },
  { title: '报警时间', dataIndex: 'time', align: 'center' },
  { title: '姓名', dataIndex: 'name', align: 'center' },
  { title: '单位/部门', dataIndex: 'department', align: 'center' },
  { title: '联系电话', dataIndex: 'phone', align: 'center' },
  { title: '设备编号', dataIndex: 'deviceId', align: 'center' },
  { title: '报警类型', dataIndex: 'alarmType', slotName: 'alarmType', align: 'center' },
  { title: '处理情况', dataIndex: 'remark', align: 'center' }
]

const applyHeader = (data = {}) => {
  header.value = data
  unitName.value = data.unit || ''
  managerName.value = data.manager || ''
  locationName.value = data.location || ''
  guardianName.value = data.guardian || data.manager || ''
  administratorName.value = data.administrator || data.manager || ''
}

const loadEntryExit = async () => {
  if (!props.projectId) return
  loading.value = true
  try {
    const res = await getEntryExitLedger(props.projectId, queryDate.value)
    if (res.status) {
      applyHeader(res.data.header || {})
      entryExitRows.value = res.data.rows || []
    } else {
      Message.warning(res.message || '获取进出登记表失败')
    }
  } catch (error) {
    console.error('获取进出登记表失败:', error)
    Message.error('获取进出登记表失败')
  } finally {
    loading.value = false
  }
}

const loadGas = async () => {
  if (!props.projectId) return
  loading.value = true
  try {
    const res = await getGasLedger(props.projectId, queryDate.value)
    if (res.status) {
      applyHeader(res.data.header || {})
      gasRows.value = res.data.rows || []
    } else {
      Message.warning(res.message || '获取气体监测记录表失败')
    }
  } catch (error) {
    console.error('获取气体监测记录表失败:', error)
    Message.error('获取气体监测记录表失败')
  } finally {
    loading.value = false
  }
}

const loadAlarm = async () => {
  if (!props.projectId) return
  loading.value = true
  try {
    const res = await getAlarmLedger(props.projectId, queryDate.value)
    if (res.status) {
      applyHeader(res.data.header || {})
      alarmRows.value = res.data.rows || []
    } else {
      Message.warning(res.message || '获取告警记录表失败')
    }
  } catch (error) {
    console.error('获取告警记录表失败:', error)
    Message.error('获取告警记录表失败')
  } finally {
    loading.value = false
  }
}

const handleTabChange = (key) => {
  if (key === 'gas' && gasRows.value.length === 0) {
    loadGas()
  } else if (key === 'alarm' && alarmRows.value.length === 0) {
    loadAlarm()
  }
}

/// 三连屏估算定位：左侧副屏（availLeft 为负）/右侧副屏（主屏右边界外），单屏时左右错开
const estimateSidePosition = (side) => {
  const fallback = side === 'left' ? 40 : 680
  try {
    if (!window.screen || !window.screen.isExtended) {
      return fallback
    }
    const base = window.screen.availLeft || 0
    const mainScreenWidth = window.screen.width || 1920
    if (side === 'left') {
      // 主屏左边界再往左一个窗口宽度（进入左副屏区域）
      return Math.round(base - 1240)
    }
    // 主屏右边界外 40px（进入右副屏区域）
    return Math.round(base + mainScreenWidth + 40)
  } catch {
    return fallback
  }
}

// 在独立浏览器窗口打开单张表（窗口可拖动到左右副屏，同名窗口复用刷新）
const openStandalone = (tableType) => {
  const url = `${window.location.origin}${window.location.pathname}#/ledgerWindow?type=${tableType}&projectId=${props.projectId}`
  const side = tableType === 'entry' ? 'left' : 'right'
  const left = estimateSidePosition(side)
  const opened = window.open(url, `ledger-window-${tableType}-${props.projectId}`,
    `width=1220,height=800,left=${left},top=60`)
  if (!opened) {
    Message.warning('浏览器拦截了弹出窗口，请允许本站点弹出窗口后重试')
  }
}

const handleExport = async (ledgerType) => {
  if (!props.projectId) {
    return Message.warning('未选择工程')
  }
  exporting.value = true
  try {
    const location = header.value.location || ''
    if (ledgerType === 'EntryExit') {
      await exportLedgerWord('ExportEntryExitWord', props.projectId, queryDate.value, `有限空间作业进出登记表-${location}.docx`)
    } else if (ledgerType === 'Alarm') {
      await exportLedgerWord('ExportAlarmWord', props.projectId, queryDate.value, `有限空间作业告警记录表-${location}.docx`)
    } else {
      await exportLedgerWord('ExportGasWord', props.projectId, queryDate.value, `有限空间作业过程中气体监测记录表-${location}.docx`)
    }
    Message.success('已导出到本地')
  } catch (error) {
    console.error('导出失败:', error)
    Message.error(error?.message || '导出失败，请重试')
  } finally {
    exporting.value = false
  }
}

const handleDateChange = () => {
  if (props.type === 'gas') {
    loadGas()
  } else if (props.type === 'entry') {
    loadEntryExit()
  } else if (props.type === 'alarm') {
    loadAlarm()
  } else if (activeTab.value === 'gas') {
    loadGas()
  } else if (activeTab.value === 'alarm') {
    loadAlarm()
  } else {
    loadEntryExit()
  }
}

const handleSaveHeader = async () => {
  if (!props.projectId) {
    return Message.warning('未选择工程')
  }
  saving.value = true
  try {
    const res = await saveLedgerHeader(
      props.projectId,
      unitName.value,
      managerName.value,
      locationName.value,
      guardianName.value,
      administratorName.value
    )
    if (res.status) {
      Message.success('保存成功')
      header.value.unit = unitName.value
      header.value.manager = managerName.value
      header.value.location = locationName.value
      header.value.guardian = guardianName.value
      header.value.administrator = administratorName.value
    } else {
      Message.warning(res.message || '保存失败')
    }
  } catch (error) {
    console.error('保存台账表头失败:', error)
    Message.error('保存失败，请重试')
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  // 单表模式按类型加载；汇总模式默认加载进出表，气体/告警表切换页签时懒加载
  if (props.type === 'gas') {
    loadGas()
  } else if (props.type === 'alarm') {
    loadAlarm()
  } else {
    loadEntryExit()
  }
})
</script>

<style lang="less" scoped>
.work-ledger {
  .ledger-header-info {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 30px;
    padding: 14px 18px;
    background: rgba(0, 36, 97, 0.6);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 8px;
    margin-bottom: 16px;

    .info-item {
      font-size: 14px;
      color: #fff;
      display: inline-flex;
      align-items: center;
      gap: 4px;

      .info-label {
        color: #33fff1;
        flex-shrink: 0;
      }

      .editable-input {
        width: 180px;
        display: inline-block;
      }

      &.role-save {
        padding-left: 8px;
      }
    }
  }

  .ledger-date-bar {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 14px;

    .date-label {
      font-size: 14px;
      color: #33fff1;
    }

    .date-picker {
      width: 200px;
    }
  }

  .tab-toolbar {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 16px;
    margin-bottom: 12px;

    &.gas-legend {
      justify-content: space-between;

      span {
        font-size: 13px;
        color: rgba(255, 255, 255, 0.7);
      }

      .toolbar-btns {
        display: flex;
        gap: 12px;
      }
    }
  }
}

// 行高加大，避免被表头压住不易辨认（沿用全局深色表格样式，仅调整行高）
:deep(.ledger-row td) {
  padding-top: 14px !important;
  padding-bottom: 14px !important;
  font-size: 14px;
}

// 页签深色化（与人员信息台账 tab 风格一致）
:deep(.arco-tabs) {
  .arco-tabs-tab {
    color: rgba(255, 255, 255, 0.7);

    &.arco-tabs-tab-active {
      color: #33fff1;
    }
  }

  .arco-tabs-nav::before {
    background-color: rgba(255, 255, 255, 0.1);
  }

  .arco-tabs-nav-ink {
    background-color: #33fff1;
  }
}

// 日期选择器深色化
:deep(.ledger-date-bar .date-picker) {
  .arco-picker {
    background: rgba(0, 36, 97, 0.6) !important;
    border: 1px solid rgba(255, 255, 255, 0.2) !important;
  }

  .arco-picker-input input {
    color: #33fff1 !important;
  }

  .arco-picker-suffix-icon {
    color: #33fff1;
  }
}
</style>
