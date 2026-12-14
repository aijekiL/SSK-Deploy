<template>
  <div class="people-item">
    <div class="people-item-img">
      <img :src="peopleData.img" alt="" srcset="">
    </div>
    <div class="current-people-info">
      <div class="people-detail" @click="handleDetail()" v-show="showDetail">查看详情</div>
      <div class="current-people-info-item">
        <div class="people-name">
          <span>{{ peopleData.name }}</span>
          <span v-if="getCurrentStep(peopleData)">{{ getCurrentStep(peopleData)
          }}</span>
        </div>
        <div class="people-time">{{ peopleData.createDate }}</div>
        <div class="enter-time" v-if="peopleData.createDate">
          已工作时间&emsp;{{ formatDuration(peopleData.createDate) }}
        </div>
        <div class="device-status"
          :style="{ visibility: (peopleData.device1 && peopleData.device1 !== '未绑定') ? 'visible' : 'hidden' }">
          <div class="device-status-battery">
            <span class="device-status-name">设备电量</span>
            <div class="battery-box" v-if="peopleData.videoStatus == '在线'">
              <div class="battery-bar">
                <div :style="{
                  width: peopleData.statusObj.batL + '%',
                  background: peopleData.statusObj.batL >= 60 ? '#12FF1E' : (peopleData.statusObj.batL < 60 && peopleData.statusObj.batL >= 30) ? '#faad14' : '#ff4d4f'
                }"></div>
              </div>
              <div class="status-value">{{ peopleData.statusObj.batL }}%</div>
            </div>
            <div class="battery-box offline" v-else>
              - -
            </div>
          </div>
          <div>
            <span class="device-status-name">设备信号</span>
            <div class="signal-box" v-if="peopleData.videoStatus == '在线'">
              <span class="signal-bars">
                <span v-for="n in 5" :key="n" class="signal-bar" :class="{
                  'active': n <= peopleData.statusObj.netStrenth,
                  'weak': peopleData.statusObj.netStrenth <= 2,
                  'medium': peopleData.statusObj.netStrenth === 3,
                  'strong': peopleData.statusObj.netStrenth >= 4
                }"></span>
              </span>
              <span class="status-value">{{ peopleData.statusObj.netStrenth >= 4 ? '良好' :
                peopleData.statusObj.netStrenth
                  ===
                  3 ? '中等' : '微弱' }}</span>
            </div>
            <div class="signal-box offline" v-else>
              - -
            </div>
          </div>
        </div>
      </div>
    </div>
    <div class="gas-box" v-if="peopleData.isExitGas && (peopleData.device1 && peopleData.device1 !== '未绑定')">
      <div class="gas-box-title">气体监测信息</div>
      <div class="gas-list" v-if="peopleData.videoStatus == '在线'">
        <div class="gas-item" v-for="(e, i) in peopleData.gasList" :key="i">
          <span>{{ e.name }}</span>
          <span :style="{ color: e.status == '正常' ? '#12FF1E' : '#ff4d4f' }">{{ e.value }}{{ e.unit || 'ppm' }}</span>
        </div>
      </div>
      <a-empty description="设备未上线" style="margin: auto;" v-else />
    </div>
    <div class="watch-box" v-if="peopleData.watchInfo && (peopleData.watchImei || peopleData.watchInfo.watchImei || peopleData.watchInfo.deviceId)">
      <div class="watch-box-title">手表监测信息</div>
      <div class="watch-list" v-if="peopleData.watchInfo.updateTime || peopleData.watchInfo.heartRate || peopleData.watchInfo.spo2 || peopleData.watchInfo.bloodPressure">
        <div class="watch-item">
          <span>心率</span>
          <span :style="{ color: getWatchMetricColor('heartRate') }">
            {{ !isWatchStale && peopleData.watchInfo.heartRate ? `${peopleData.watchInfo.heartRate}bpm` : '--' }}
          </span>
        </div>
        <div class="watch-item">
          <span>血氧</span>
          <span :style="{ color: getWatchMetricColor('spo2') }">
            {{ !isWatchStale && peopleData.watchInfo.spo2 ? `${peopleData.watchInfo.spo2}%` : '--' }}
          </span>
        </div>
        <div class="watch-item">
          <span>血压</span>
          <span :style="{ color: getWatchMetricColor('bloodPressure') }">
            {{ !isWatchStale && peopleData.watchInfo.bloodPressure ? `${peopleData.watchInfo.bloodPressure}mmHg` : '--/--' }}
          </span>
        </div>
      </div>
      <a-empty description="设备未上线" style="margin: auto;" v-else />
    </div>
    <a-modal v-model:visible="showPeopleExit" title-align="start" :mask="false" :width="744" :footer="false"
      title="人员退场" class="setting-project-modal" :mask-closable="false" unmount-on-close>
      <a-table :columns="columns" :data="tableData" :pagination="false" :scroll="{ y: 400 }" :loading="toolsLoading">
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
      </a-table>
      <div class="project-modal-option">
        <div @click="handleOption('确认退场')"
          :style="{ background: toolsLoading ? '#666f7d' : '#0256FF', cursor: toolsLoading ? 'not-allowed' : 'pointer' }">确认退场
        </div>
      </div>
    </a-modal>
    <a-modal v-model:visible="showPeopleDetail" draggable title-align="start" :mask="false" :width="1000"
      :footer="false" title="人员详情" class="setting-project-modal detail-modal" :mask-closable="false"
      @close="closeDetail" unmount-on-close>
      <div class="people-detail-video">
        <div class="people-detail-video-box">
          <webRTCVideo :streamUrl="streamUrl" :autoSpeaking="autoSpeaking" :deviceId="peopleData.device1"
            v-if="peopleData.videoStatus == '在线'" />
          <a-empty description="未绑定智能安全帽设备" v-else-if="!isDeviceBound" />
          <a-empty description="设备未上线" v-else />
        </div>
        <img class="people-detail-avatar" :src="peopleData.img">
      </div>
      <a-tabs>
        <template #extra>
          <div class="people-exit"
            v-if="Number(peopleData.currentStep ?? peopleData.CurrentStep) >= 3 || Number(peopleData.status ?? peopleData.Status) === 2"
            @click="handleLinkToExit()">点击退场</div>
        </template>
        <a-tab-pane key="1" title="人员概况">
          <div class="people-detail-info">
            <div class="people-detail-item left-box">
              <peopleDetailInfoItem v-for="item in detailFormList.slice(0, 6)" :key="item.label" :label="item.label"
                :value="item.value"></peopleDetailInfoItem>
            </div>
            <div class="people-detail-item" v-if="isDeviceBound">
              <peopleDetailInfoItem v-for="item in detailFormList.slice(6)" :key="item.label" :label="item.label"
                :value="item.value"></peopleDetailInfoItem>
            </div>
            <div class="people-detail-item" v-else>
              <a-empty description="未绑定智能安全帽设备" />
            </div>
          </div>
          <peopleDetailGas :peopleData="peopleData"></peopleDetailGas>
        </a-tab-pane>
        <a-tab-pane key="2" title="工器具列表">
          <a-table :columns="columns.slice(0, 4)" :data="tableData" :pagination="false" :scroll="{ y: 400 }" :loading="toolsLoading">
            <template #index="{ rowIndex }">
              {{ rowIndex + 1 }}
            </template>
            <template #attachment="{ record }">
              <div class="operate-btn" @click="previewImg(record.attachment)" v-if="record.attachment">
                <img src="@/assets/img/setting/preview.png" alt="">查看
              </div>
              <div v-else>无附件</div>
            </template>
            <template #checked="{ record }">
              <a-checkbox v-model="record.checked"></a-checkbox>
            </template>
          </a-table>
        </a-tab-pane>
        <a-tab-pane key="3" title="智能安全帽信息">
          <template v-if="isDeviceBound">
            <div class="people-detail-info">
              <div class="people-detail-item left-box">
                <peopleDetailInfoItem v-for="item in capsDetailList.slice(0, 7)" :key="item.label" :label="item.label"
                  :value="item.value"></peopleDetailInfoItem>
              </div>
              <div class="people-detail-item">
                <peopleDetailInfoItem v-for="item in capsDetailList.slice(7)" :key="item.label" :label="item.label"
                  :value="item.value"></peopleDetailInfoItem>
              </div>
            </div>
            <peopleDetailGas :peopleData="peopleData"></peopleDetailGas>
          </template>
          <a-empty description="未绑定智能安全帽设备" v-else />
        </a-tab-pane>
      </a-tabs>
    </a-modal>
    <a-image-preview :src="previewImgUrl" v-model:visible="showPreview" />
  </div>
</template>

<script setup>
import { Message, Modal, Notification } from '@arco-design/web-vue'
import { ref, computed, watch } from 'vue'
import peopleDetailInfoItem from '@/components/peopleDetailInfoItem.vue'
import peopleDetailGas from '@/components/people-detail-gas.vue'
import webRTCVideo from '@/components/webRTCVideo.vue'
import emitter from '@/utils/emitter';
import { getToolData, staffExit } from '@/api/staff'
import { getFileUrlAfterUpload } from '@/api/file'
import { createNotificationContent } from '@/utils/common';
import { h } from 'vue'

const props = defineProps({
  peopleData: {
    type: Object,
    default: {}
  },
  showDetail: {
    type: Boolean,
    default: true
  },
  currentCallId: {
    type: String,
    default: ''
  }
})
const emit = defineEmits(['closeDetail'])
// 是否绑定智能安全帽设备：未绑定时只展示基本人员信息，不显示安全帽监测信息
const isDeviceBound = computed(() => !!props.peopleData.device1 && props.peopleData.device1 !== '未绑定')
const WATCH_NORMAL_COLOR = '#12FF1E'
const WATCH_ABNORMAL_COLOR = '#ff4d4f'
const WATCH_DEFAULT_COLOR = '#fff'
const WATCH_HEART_RATE_MAX = 100
const WATCH_STALE_MINUTES = 30
const toNumber = (value) => {
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}
const isInRange = (value, min, max) => {
  const number = toNumber(value)
  return number !== null && number >= min && number <= max
}
const getBloodPressureValues = () => {
  const watchInfo = props.peopleData.watchInfo || {}
  const systolic = toNumber(watchInfo.systolic)
  const diastolic = toNumber(watchInfo.diastolic)
  if (systolic !== null && diastolic !== null) {
    return { systolic, diastolic }
  }

  const match = String(watchInfo.bloodPressure || '').match(/(\d+(?:\.\d+)?)\D+(\d+(?:\.\d+)?)/)
  if (!match) {
    return null
  }

  return {
    systolic: toNumber(match[1]),
    diastolic: toNumber(match[2])
  }
}
const isWatchStale = computed(() => {
  const watchInfo = props.peopleData.watchInfo || {}
  const time = watchInfo.updateTime
  if (!time) return false
  const parsed = new Date(time)
  if (Number.isNaN(parsed.getTime())) return false
  return (Date.now() - parsed.getTime()) > WATCH_STALE_MINUTES * 60 * 1000
})
const getWatchMetricColor = (type) => {
  if (isWatchStale.value) return WATCH_DEFAULT_COLOR
  const watchInfo = props.peopleData.watchInfo || {}
  if (type === 'heartRate') {
    if (!watchInfo.heartRate) return WATCH_DEFAULT_COLOR
    return isInRange(watchInfo.heartRate, 60, WATCH_HEART_RATE_MAX) ? WATCH_NORMAL_COLOR : WATCH_ABNORMAL_COLOR
  }
  if (type === 'spo2') {
    if (!watchInfo.spo2) return WATCH_DEFAULT_COLOR
    return isInRange(watchInfo.spo2, 95, 100) ? WATCH_NORMAL_COLOR : WATCH_ABNORMAL_COLOR
  }
  if (type === 'bloodPressure') {
    const bloodPressure = getBloodPressureValues()
    if (!bloodPressure || bloodPressure.systolic === null || bloodPressure.diastolic === null) {
      return WATCH_DEFAULT_COLOR
    }
    return bloodPressure.systolic >= 90 && bloodPressure.systolic <= 140 &&
      bloodPressure.diastolic >= 60 && bloodPressure.diastolic <= 90
      ? WATCH_NORMAL_COLOR
      : WATCH_ABNORMAL_COLOR
  }
  return WATCH_DEFAULT_COLOR
}
const streamUrl = computed(() => {
  return `${window.config.playerUrl}/index/api/webrtc?app=live`
})
const showPeopleExit = ref(false)
const showPreview = ref(false)
const showPeopleDetail = ref(false)
const previewImgUrl = ref('')
const detailFormList = ref([
  { label: '姓名', value: '', prop: 'name' },
  { label: '性别', value: '', prop: 'gender' },
  { label: '联系电话', value: '', prop: 'phone' },
  { label: '工作单位', value: '', prop: 'company' },
  { label: '工作部门', value: '', prop: 'department' },
  { label: '手表IMEI', value: '', prop: 'watchImei' },
  { label: '设备状态', value: '', prop: 'deviceStatus' },
  { label: '设备id', value: '', prop: 'device1' },
  { label: '最后响应时间', value: '', prop: 'createTime' },
  { label: '当前电量(%)', value: '', prop: 'batL' },
  { label: '网络信号强度', value: '', prop: 'netStrenth' }
])
const capsDetailList = ref([
  { label: '设备状态', value: '', prop: 'deviceStatus' },
  { label: '设备id', value: '', prop: 'deviceId' },
  { label: '最后响应时间', value: '', prop: 'createTime' },
  { label: '当前电量(%)', value: '', prop: 'batL' },
  { label: '充电状态', value: '', prop: 'charging' },
  { label: '定位类型', value: '', prop: 'gps' },
  { label: 'GPS信号', value: '', prop: 'gpsLevel' },
  { label: '帽子状态', value: '', prop: 'inUse' },
  { label: '穿戴状态', value: '', prop: 'isWeared' },
  { label: '网络信号强度', value: '', prop: 'netStrenth' },
  { label: '网络类型', value: '', prop: 'netType' },
  { label: '经度', value: '', prop: 'yPoint' },
  { label: '纬度', value: '', prop: 'xPoint' }
])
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
    title: '复核',
    dataIndex: 'checked',
    slotName: 'checked',
  },
]
const tableData = ref([])
// 工器具加载中禁止确认退场，防止列表未加载完成时跳过复核
const toolsLoading = ref(false)
const getCurrentStep = (item) => {
  if (item.currentStep && (item.currentStep - 1) >= 0 && item.currentStep < 6) {
    return ['人员登记', '工器具登记', '已交底', '已入场', '已退场'][item.currentStep - 1]
  }
  return ''
}
const getToolList = () => {
  toolsLoading.value = true
  getToolData(props.peopleData.objectId).then(res => {
    const { tools } = res.data
    tableData.value = tools.map(item => {
      const url = item.files && item.files.length > 0 ? getFileUrlAfterUpload(item.files[0].objectId) : ''
      return {
        ...item.tool,
        attachment: url,
        checked: false
      }
    })
  }).catch(() => {
    tableData.value = []
  }).finally(() => {
    toolsLoading.value = false
  })
}
const formatDuration = (createDate) => {
  try {
    const createTime = new Date(createDate).getTime()
    const now = Date.now()
    const diff = now - createTime

    if (diff < 0) return '--' // 处理未来时间

    const hours = Math.floor(diff / (1000 * 60 * 60))
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))

    return `${String(hours).padStart(2, '0')}时${String(minutes).padStart(2, '0')}分`
  } catch {
    return '--'
  }
}
const previewImg = (item) => {
  previewImgUrl.value = item
  showPreview.value = true
}
// 人员退场
const handleLinkToExit = () => {
  showPeopleExit.value = true
  getToolList()
}
// 字典映射关系
const statusMaps = {
  charging: {
    0: '正在充电',
    1: '没有充电'
  },
  gps: {
    0: '基站定位',
    1: 'GPS定位',
    2: 'WIFI定位'
  },
  gpsLevel: {
    0: '弱',
    1: '强',
    '-1': '无信号'
  },
  inUse: {
    1: '在线',
    2: '监控',
    3: '视频通话'
  },
  isWeared: {
    1: '未佩戴',
    2: '已佩戴'
  },
  netType: {
    1: '4G',
    2: 'WIFI'
  },
  deviceStatus: {
    online: {
      type: 'success',
      text: '在线'
    },
    offline: {
      type: 'error',
      text: '已离线'
    }
  }
}
const DEVICE_ONLINE_TIMEOUT_MINUTES = 2
const getDeviceStatusText = (data = {}) => {
  const reportTime = data.updateTime || data.createTime
  const lastReportTime = reportTime ? new Date(reportTime) : null
  if (!lastReportTime || Number.isNaN(lastReportTime.getTime())) {
    return '未知状态'
  }

  const diffMinutes = Math.floor((Date.now() - lastReportTime.getTime()) / 60000)
  return diffMinutes <= DEVICE_ONLINE_TIMEOUT_MINUTES ? '在线' : diffMinutes > 60 ? '已离线' : `离线${diffMinutes}分钟`
}
// 人员详情
const handleDetail = () => {
  let data = props.peopleData
  autoSpeaking.value = false
  showPeopleDetail.value = true
  detailFormList.value.forEach(item => {
    const rawValue = data[item.prop]
    // 根据字段类型转换状态值
    switch (item.prop) {
      case 'charging':
        item.value = statusMaps.charging[rawValue] || '未知状态'
        break
      case 'gps':
        item.value = statusMaps.gps[rawValue] || '未知定位类型'
        break
      case 'gpsLevel':
        item.value = statusMaps.gpsLevel[String(rawValue)] // 注意key是字符串类型
        break
      case 'inUse':
        item.value = statusMaps.inUse[rawValue] || '未知状态'
        break
      case 'isWeared':
        item.value = statusMaps.isWeared[rawValue] || '未知状态'
        break
      case 'netType':
        item.value = statusMaps.netType[rawValue] || '未知类型'
        break
      case 'deviceStatus':
        item.value = getDeviceStatusText(data)
        break;
      case 'watchImei':
        item.value = rawValue || '未绑定';
        break;
      case 'o2':
      case 'co':
      case 'h2s':
        item.value = data[item.prop] ? `${data[item.prop]}ppm` : '--';
        break;
      case 'ch4':
        item.value = '0ppm';
        break;
      default:
        item.value = rawValue
    }
    if (item.prop === 'netStrenth') {
      // 确保值在1-5范围内
      item.value = Math.min(5, Math.max(1, data[item.prop]))
    }
  })
  capsDetailList.value.forEach(item => {
    const rawValue = data[item.prop]
    // 根据字段类型转换状态值
    switch (item.prop) {
      case 'charging':
        item.value = statusMaps.charging[rawValue] || '未知状态'
        break
      case 'gps':
        item.value = statusMaps.gps[rawValue] || '未知定位类型'
        break
      case 'gpsLevel':
        item.value = statusMaps.gpsLevel[String(rawValue)] // 注意key是字符串类型
        break
      case 'inUse':
        item.value = statusMaps.inUse[rawValue] || '未知状态'
        break
      case 'isWeared':
        item.value = statusMaps.isWeared[rawValue] || '未知状态'
        break
      case 'netType':
        item.value = statusMaps.netType[rawValue] || '未知类型'
        break
      case 'deviceStatus':
        item.value = getDeviceStatusText(data)
        break;
      case 'o2':
      case 'co':
      case 'h2s':
        item.value = data[item.prop] ? `${data[item.prop]}ppm` : '--';
        break;
      case 'ch4':
        item.value = '0ppm';
        break;
      default:
        item.value = rawValue
    }
    if (item.prop === 'netStrenth') {
      // 确保值在1-5范围内
      item.value = Math.min(5, Math.max(1, data[item.prop]))
    }
  })
  getToolList()
}
const doStaffExit = () => {
  staffExit(props.peopleData.objectId).then(res => {
    if (res.status) {
      Message.success('已退场')
      emitter.emit('updatePeople')
      showPeopleExit.value = false
      showPeopleDetail.value = false
    } else {
      Modal.warning({
        title: '提示',
        content: res.message,
      });
    }
  })
}
const handleOption = (item) => {
  const obj = {
    确认退场: () => {
      // 工器具未加载完成前禁止退场，防止跳过复核
      if (toolsLoading.value) {
        return Message.warning('工器具加载中，请稍后再确认退场')
      }
      const check = tableData.value.find(x => !x.checked)
      if (check) {
        return Message.warning('请先复核工器具')
      }
      // 入场时未登记工器具的人员，退场前需二次确认
      if (tableData.value.length === 0) {
        Modal.warning({
          title: '人员退场',
          content: '该人员入场时未携带工器具，确认直接退场？',
          hideCancel: false,
          onOk: () => doStaffExit()
        })
        return
      }
      doStaffExit()
    }
  }
  obj[item]()
}
const closeDetail = () => {
  showPeopleDetail.value = false
  emit('closeDetail');
}
const autoSpeaking = ref(false)

watch(() => props.currentCallId, (newVal) => {
  console.log(newVal, props.peopleData.device1)
  if (newVal == props.peopleData.device1) {
    handleDetail()
    autoSpeaking.value = true
  }
}, {
  deep: true
})
// 电池报警状态管理 {deviceId: { lastAlertTime: timestamp, hasAlerted: boolean }}
const batteryAlarmState = ref({});

// 监听电量变化
watch(
  () => props.peopleData.statusObj?.batL,
  (newBatL) => {
    console.log('newBatL', newBatL)
    // 检查必要条件
    if (
      !props.peopleData.device1 ||
      props.peopleData.device1 === '未绑定' ||
      props.peopleData.videoStatus !== '在线' ||
      newBatL === undefined
    ) {
      return;
    }

    const deviceId = props.peopleData.device1;
    const currentTime = Date.now();

    // 初始化设备状态
    if (!batteryAlarmState.value[deviceId]) {
      batteryAlarmState.value[deviceId] = {
        lastAlertTime: 0,
        hasAlerted: false
      };
    }

    // 电量低于30%且未报警或超过10分钟间隔
    if (newBatL < 50) {
      // 检查是否超过10分钟间隔
      const canAlert = currentTime - batteryAlarmState.value[deviceId].lastAlertTime > 10 * 60 * 1000;

      if (!batteryAlarmState.value[deviceId].hasAlerted || canAlert) {
        Notification.error({
          title: '设备电量低',
          showIcon: false,
          content: createNotificationContent(props.peopleData),
          duration: 30 * 1000,
          closable: true,
          closeIconElement: () => h('div', { class: 'close-icon' }),
          class: 'clean-notification-wrapper'
        })

        // 更新报警状态
        batteryAlarmState.value[deviceId] = {
          lastAlertTime: currentTime,
          hasAlerted: true
        };
      }
    }
    // 电量恢复时重置状态
    else if (newBatL >= 30 && batteryAlarmState.value[deviceId].hasAlerted) {
      batteryAlarmState.value[deviceId].hasAlerted = false;
    }
  },
  { immediate: true } // 初始加载时立即检查
);
</script>

<style lang="less" scoped>
.people-item {
  min-width: fit-content;
  height: 100%;
  display: flex;
  align-items: center;
  background-image: url(@/assets/img/board/exist-gas-bg.webp);
  background-size: 100% 100%;
  position: relative;

  .people-item-img {
    width: 186px;
    height: 100%;
    padding: 10px;
    display: flex;
    align-items: center;
    margin-right: 10px;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  .people-detail {
    width: 76px;
    height: 23.5px;
    background-image: url(@/assets/img/exit.png);
    background-size: 100% 100%;
    display: flex;
    justify-content: center;
    align-items: center;
    font-size: 14px;
    line-height: 20px;
    color: #000;
    margin-left: auto;
    cursor: pointer;
    position: absolute;
    top: 0;
    right: 0;
  }



  .current-people-info {
    padding: 25px 25px 25px 0;
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    margin: 0 auto;
    position: relative;

    .current-people-info-item {
      flex: 1;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .people-name {
      display: flex;
      justify-content: center;
      align-items: center;
      color: #fff;
      margin-bottom: 12px;

      span:nth-of-type(1) {
        line-height: 29px;
        font-size: 20px;
        margin-right: 7px;
      }

      span:nth-of-type(2) {
        color: #fff;
        border-radius: 4px;
        line-height: 20px;
        font-size: 14px;
        padding: 2px 8px;
        background-color: #005EFF;
      }
    }

    .people-time {
      width: 100%;
      text-align: center;
      font-size: 16px;
      line-height: 23px;
      color: rgba(255, 255, 255, 0.7);
      padding-bottom: 15px;
      border-bottom: 1px solid rgba(216, 216, 216, 0.2);
    }

    .device-status {
      padding-top: 15px;
      display: flex;
      justify-content: space-between;
      gap: 40px;

      .device-status-battery {
        .battery-box {
          display: flex;
          align-items: center;
          justify-content: space-between;

          .battery-bar {
            width: 22px;
            height: 11px;
            background-image: url(@/assets/img/board/battery-border.png);
            background-size: 100% 100%;
            padding: 2px;

            div {
              height: 100%;
              background: #12FF1E;
            }
          }
        }
      }

      .device-status-name {
        line-height: 23px;
        font-size: 16px;
        color: rgba(255, 255, 255, 0.7);
        margin-bottom: 6px;
        display: block;
        white-space: nowrap;
      }

      .status-value {
        font-size: 16px;
        line-height: 23px;
        color: #fff;
      }
    }
  }

  .gas-box,
  .watch-box {
    width: 187px;
    height: 100%;
    padding: 10px 20px 20px 20px;
    background-image: url(@/assets/img/board/gas-bg.png);
    background-size: 100% 100%;
    display: flex;
    flex-direction: column;
    justify-content: space-between;

    .gas-box-title,
    .watch-box-title {
      width: 100%;
      text-align: center;
      font-size: 18px;
      line-height: 26px;
      color: #fff;
      margin-bottom: 12px;
    }

    .gas-list,
    .watch-list {
      width: 100%;
      flex: 1;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;

      .gas-item,
      .watch-item {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 16px;
        line-height: 23px;
        color: #fff;
      }
    }
  }

}

.enter-time {
  font-size: 14px;
  color: rgba(255, 255, 255, 0.7);
  margin-top: 4px;
  white-space: nowrap;

  &::before {
    content: '⏱ ';
    margin-right: 4px;
  }
}

.offline {
  justify-content: center !important;
  color: #fff;
}
</style>
