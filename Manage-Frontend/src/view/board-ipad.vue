<template>
  <div class="page-board">
    <header>有限空间安全监测系统</header>
    <div class="page-board-top-content" v-if="projectId">
      <div class="page-board-left-content common-content">
        <boardWrapper title="现场信息" style="flex: none;">
          <div class="scene-info">
            <div class="scene-info-row" v-for="(row, index) in groupedSceneInfo" :key="index">
              <!-- 内层遍历每项 -->
              <div class="scene-info-item" v-for="item in row" :key="item.name">
                {{ item.name }}：<span :style="{ fontFamily: index == groupedSceneInfo.length - 1 ? 'DINPro' : '' }">{{
                  item.name == '当前在场人数' ? currentPeopleList.length : item.value
                }}</span>{{ item.unit || '' }}
              </div>
            </div>
            <div class="scene-info-row static-conditions">
              <div class="scene-info-item" v-for="item in ['具备通风条件', '完成作业前检测', '已取得作业许可']" :key="item">
                <a-tag size="large" color="#00b42a">{{ item }}</a-tag>
              </div>
            </div>
          </div>
        </boardWrapper>
        <boardWrapper title="设备监测情况">
          <div class="device-monitor" v-if="deviceList.length > 0">
            <div class="device-item" v-for="item in deviceList" :key="item.name">
              <img :src="item.icon" alt="">
              <div>
                <span>{{ item.name }}</span>
                <span :style="{ color: item.status == '正常' ? '#3EFF78' : '#e50000' }">{{ item.status }}</span>
              </div>
            </div>
          </div>
          <a-empty description="暂无气体监测数据" v-else-if="hasOnlineDevice" style="margin: auto;" />
          <a-empty description="设备未上线" v-else style="margin: auto;" />
        </boardWrapper>
      </div>
      <div class="page-board-right-content common-content">
        <boardWrapper title="视频监控" style="flex: 1;" :headerBg="bigHeaderBg" :contentBg="bigContentBg">
          <div class="video-monitor" :class="gridClass" v-if="!callModalVisible">
            <div class="video-item" v-for="(item, index) in videoList" :key="index">
              <webRTCVideo :streamUrl="streamUrl" :deviceId="item.device1" :clarity="selectedClarity"
                v-if="item.videoStatus == '在线'" />
              <a-empty description="设备未上线" v-else />
              <!-- 视频内容 -->
              <div class="video-wrapper">
                <span class="video-title">{{ item.name }}({{ item.device1 }})</span>
              </div>
            </div>
            <a-empty class="hat-empty" description="暂无人员绑定智能安全帽" v-if="!videoList.length" />
          </div>
        </boardWrapper>
      </div>
    </div>
    <div class="page-board-bottom-content" v-if="projectId">
      <boardWrapper title="当前在场人员" height="100%" :headerBg="bestHeaderBg" :contentBg="mediumContentBg">
        <div class="carousel-container">
          <div class="carousel-content">
            <peopleItem v-for="(item, index) in currentPeopleList" :key="item.objectId || item.id || index" :peopleData="item"
              :showDetail="false" />
          </div>
        </div>
      </boardWrapper>
    </div>
    <a-empty class="page-empty" v-else>
      请在App中新建或选择工程
    </a-empty>
    <a-modal v-model:visible="callModalVisible" :mask="false" :width="modalWidth" draggable :footer="false" title="视频通话"
      class="call-modal" :mask-closable="false" @close="closeCallModal">
      <div class="video-container">
        <webRTCVideo v-if="callModalVisible" :streamUrl="streamUrl" :deviceId="callDeviceId" :clarity="selectedClarity"
          autoSpeaking />
      </div>
    </a-modal>
  </div>
</template>
<script setup>
import O2Icon from '@/assets/img/board/O2.png'
import COIcon from '@/assets/img/board/CO.png'
import CH4Icon from '@/assets/img/board/CH4.png'
import H2SIcon from '@/assets/img/board/H2S.png'
import bigHeaderBg from '@/assets/img/board/big-header-bg.png'
import bestHeaderBg from '@/assets/img/board/best-header-bg.png'
import mediumContentBg from '@/assets/img/board/medium-content-bg.png'
import bigContentBg from '@/assets/img/board/big-content-bg.png'
import boardWrapper from '@/components/boardWrapper.vue'
import { ref, computed, onMounted, onUnmounted, h, watch, nextTick } from 'vue'
import webRTCVideo from '@/components/webRTCVideo.vue'
import Socket from '@/utils/websocket.js'
import { getDeviceInfo, getWatchInfo, closeHuaheDevice, checkDeviceStream } from '@/api/board'
import { getCurrentProjectId, getProjectInfo } from '@/api/project'
import { getProjectPeopleList } from '@/api/staff'
import { getUserInfo } from '@/api/user'
import { getFileUrl } from '@/api/file'
import _ from 'lodash';
import emitter from '@/utils/emitter';
import { createNotificationContent } from '@/utils/common';
import { isOnSiteStaff } from '@/utils/staff';
import { Modal, Notification, Message } from '@arco-design/web-vue';
import peopleItem from '@/components/peopleItem.vue'
import { useElementSize } from '@vueuse/core'
import { useUserStore } from '@/store/user'
import { useRouter } from 'vue-router'
const router = useRouter()
const userStore = useUserStore()
const callModalVisible = ref(false)
const modalWidth = computed(() => {
  const viewportWidth = document.documentElement.clientWidth
  return Math.min(720, viewportWidth * 0.9) // 最大720px，最小视口宽度的90%
})
const personId = computed(() => {
  return userStore.getUserInfo?.userId
})
const callDeviceId = ref('')
const streamUrl = computed(() => {
  return `${window.config.playerUrl}/index/api/webrtc?app=live`
})
const sceneInfoList = ref([
  { name: '区域名称', value: '', prop: 'projectName' },
  { name: '负责人', value: '', prop: 'managerName' },
  { name: '联系电话', value: '', prop: 'managerPhone' },
  { name: '开工时间', value: '', prop: 'startWorkDate' },
  { name: '当前在场人数', value: '0', unit: '人' },
])
const groupedSceneInfo = computed(() => {
  const [areaItem, ...otherItems] = sceneInfoList.value;
  const groups = [[areaItem]];
  for (let i = 0; i < otherItems.length; i += 2) {
    groups.push(otherItems.slice(i, i + 2));
  }

  return groups;
});
const hasOnlineDevice = computed(() => {
  return currentPeopleList.value.some(x => x.device1 && x.device1 !== '未绑定' && x.videoStatus == '在线')
})
const deviceList = computed(() => {
  const statusMap = {
    '氧气': '正常',
    '一氧化碳': '正常',
    '硫化氢': '正常',
    '可燃性气体': '正常'
  }
  const list = currentPeopleList.value.filter(x => x.device1 && x.isExitGas && x.videoStatus == '在线')
  // 遍历所有在场人员
  list.forEach(person => {
    if (person.gasList) {
      person.gasList.forEach(gas => {
        if (gas.status === '异常') {
          statusMap[gas.name] = '异常'
        }
      })
    }
  })

  return list.length > 0 ? [
    { name: '氧气监测设备', status: statusMap['氧气'], icon: O2Icon },
    { name: '一氧化碳监测设备', status: statusMap['一氧化碳'], icon: COIcon },
    { name: '硫化氢监测设备', status: statusMap['硫化氢'], icon: H2SIcon },
    { name: '可燃性气体监测设备', status: statusMap['可燃性气体'], icon: CH4Icon }
  ] : []
})
const selectedClarity = ref('1280*720')
// 清晰度选择
const clarityOptions = [
  { value: '1920*1080', label: '超清' },
  { value: '1280*720', label: '高清' },
  { value: '640*360', label: '标清' }
]
const currentPeopleList = ref([])
const videoList = ref([])
const projectId = ref('')
const streamCheckedDeviceIds = new Set()
const projectUrl = window.config.projectUrl
let alarmAudio = null
// 计算布局类名
const gridClass = computed(() => {
  const count = videoList.value.length
  if (count <= 1) return ''
  if (count === 2) return 'grid-2'
  if (count <= 4) return 'grid-4'
  if (count <= 6) return 'grid-6'
  return 'grid-9'
})


let timer
onMounted(() => {

  // 获取地址栏中的token
  const token = window.location.href.split('?token=')[1]
  userStore.setUserInfo({
    token: token
  })
  if (token) {
    getUserInfo().then(res => {
      console.log(res.data, 'res.data')
      if (res.status) {
        userStore.setUserInfo({
          ...res.data,
          token: token
        })
        // 1. 初始化页面数据
        init();
        // 2. 获取实时数据
        getRealTimeData();
        // 3. 启动定时刷新
        timer = setInterval(() => {
          getRealTimeData();
        }, 10 * 1000);
      } else {
        router.push('/login')
      }
    }).catch(err => {
      router.push('/login')
    })
  } else {
    router.push('/login')
  }

  emitter.on('closeCallModalEvent', () => {
    callModalVisible.value = false
  })
})
onUnmounted(() => {
  handleAudioEnd()
  timer && clearInterval(timer)
  emitter.off('closeCallModalEvent')
})
let modalInstance
const ALARM_EVENT_COOLDOWN_MS = 60 * 1000
const alarmEventLastShownAt = new Map()
const makeAlarmEventKey = (event) => `${event?.deviceId || ''}|${event?.type ?? ''}|${event?.typeInfo || ''}`
const shouldShowAlarmEvent = (event) => {
  const hasIdentity = event?.deviceId || event?.typeInfo || event?.type !== undefined
  if (!hasIdentity) return true
  const now = Date.now()
  const key = makeAlarmEventKey(event)
  const lastShownAt = alarmEventLastShownAt.get(key)
  if (lastShownAt && now - lastShownAt < ALARM_EVENT_COOLDOWN_MS) return false
  alarmEventLastShownAt.set(key, now)
  if (alarmEventLastShownAt.size > 200) {
    for (const [k, ts] of alarmEventLastShownAt) {
      if (now - ts > ALARM_EVENT_COOLDOWN_MS * 5) alarmEventLastShownAt.delete(k)
    }
  }
  return true
}
const init = () => {
  console.log(personId.value, userStore.getUserInfo, 'userStore')
  const ws1 = new Socket(window.config.alarmUrl + '/websocket/message', {
    initialMessage: { "act": "web_one_register", "person_id": personId.value },
    onMessage: (e) => {
      if (e.data == '连接成功') {
        return
      }
      console.log('接收到消息:', e.data)
      const data = JSON.parse(e.data)
      const user = currentPeopleList.value.find(person => person.device1 == data.deviceId)
      if (!user) {
        return
      }
      if (!shouldShowAlarmEvent(data)) {
        return
      }
      // 关闭通知或接听时，需要调用关闭帽子报警接口
      const closeMap = () => {
        closeHuaheDevice(personId.value).then(res => {
          console.log(res)
        })
      }
      // 手动报警需要发起语音通话，不需要播放报警声
      if (data.type == 0) {
        if (!callDeviceId.value) {
          modalInstance = Modal.warning({
            title: data.typeInfo,
            content: createNotificationContent(user),
            okText: '接听',
            cancelText: '拒接',
            hideCancel: false,
            closable: true,
            mask: false,
            draggable: true,
            onOk: () => {
              const targetVideo = videoList.value.find(v => v.device1 === data.deviceId)
              console.log('targetVideo:', targetVideo)
              if (targetVideo) {
                callDeviceId.value = targetVideo.device1
                closeMap()
                // 触发该设备的通话
                emitter.emit('call', targetVideo.device1)
                callModalVisible.value = true
              }
              modalInstance.close()
            },
            onCancel: () => {
              modalInstance.close() // 关闭当前弹窗
              closeMap() // 关闭报警设备
            }
          })
        }

      } else {
        if (alarmAudio) {
          alarmAudio.pause()
          alarmAudio.removeEventListener('ended', handleAudioEnd)
          alarmAudio = null
        }

        // 创建新音频实例
        alarmAudio = new Audio('alarm.mp3')
        alarmAudio.volume = 0.6

        // 添加播放完成监听
        alarmAudio.addEventListener('ended', handleAudioEnd)

        // 尝试播放
        alarmAudio.play().catch(error => {
          console.error('音频播放失败:', error)
        })
        Notification.error({
          title: data.typeInfo,
          showIcon: false,
          content: createNotificationContent(user),
          duration: 60 * 1000,
          closable: true,
          closeIconElement: () => h('div', { class: 'close-icon' }),
          class: 'clean-notification-wrapper',
          onClose: () => {
            closeMap()
          }
        })
      }
      console.log('Received:', data)
    },
    onOpen: () => console.log('Connected'),
    onClose: () => console.log('Disconnected')
  })
  getCurrentProjectId().then(res => {
    if (res.status) {
      projectId.value = res.data?.objectId
      getRealTimeData()
    }
  })
  const ws2 = new Socket(window.config.projectInfoUrl + '/api/ProjectInfo/GetMonitorProjectInfo', {
    headers: {
      authtoken: userStore.userInfo.token
    },
    onMessage: (e) => {
      try {
        const parsedData = JSON.parse(e.data)
      } catch (err) {
        projectId.value = e.data
        getRealTimeData()
      }
    }
  })
}

const closeCallModal = () => {
  if (modalInstance) {
    modalInstance.close()
  }
  callDeviceId.value = ''
  // 关闭该设备的通话
  emitter.emit('closeCall')
}
const handleAudioEnd = () => {
  if (alarmAudio) {
    alarmAudio.pause()
    alarmAudio.removeEventListener('ended', handleAudioEnd)
    alarmAudio.remove()
    alarmAudio = null
  }
}
const getDeviceData = (deviceId) => {
  return new Promise((resolve) => {
    getDeviceInfo(deviceId, personId.value).then(res => {
      if (res.code == 200 && res.rows.length > 0) {
        const device = res.rows[0]
        resolve({
          ...(device.capsDeviceReport || {}),
          capsUserId: device.userId || device.capsDeviceReport?.userId || ''
        })
      } else {
        resolve({})
      }
    }).catch(() => resolve({}))
  })
}
const checkInitialStreamStatus = (list) => {
  list
    .filter(item =>
      item.videoStatus == '在线' &&
      item.device1 &&
      item.device1 !== '未绑定' &&
      item.capsUserId &&
      !streamCheckedDeviceIds.has(item.device1)
    )
    .forEach(item => {
      streamCheckedDeviceIds.add(item.device1)
      checkDeviceStream(item.capsUserId)
        .then(res => {
          console.log('[board-ipad] check_stream:', {
            deviceId: item.device1,
            userId: item.capsUserId,
            push: res?.data?.push
          })
        })
        .catch(error => {
          console.warn('[board-ipad] check_stream failed:', item.device1, error)
        })
    })
}
const DEVICE_ONLINE_TIMEOUT_MINUTES = 2
const getDeviceVideoStatus = (deviceData = {}) => {
  const reportTime = deviceData.updateTime || deviceData.createTime
  const lastReportTime = reportTime ? new Date(reportTime) : null
  if (!lastReportTime || Number.isNaN(lastReportTime.getTime())) {
    return '未知状态'
  }

  const diffMinutes = Math.floor((Date.now() - lastReportTime.getTime()) / 60000)
  return diffMinutes <= DEVICE_ONLINE_TIMEOUT_MINUTES ? '在线' : '离线'
}
const getWatchData = (staffId, watchImei) => {
  if (!staffId && !watchImei) {
    return Promise.resolve(null)
  }
  return getWatchInfo(staffId, watchImei)
    .then(res => res?.data || null)
    .catch(error => {
      console.warn('[board-ipad] getWatchInfo failed:', { staffId, watchImei, error })
      return null
    })
}
const getRealTimeData = async () => {
  if (!projectId.value) {
    return
  }
  const peopleData = await getProjectPeopleList(projectId.value)
  const rawStaffData = peopleData?.data ?? peopleData?.Data ?? peopleData?.rows ?? peopleData?.Rows
  const sourceList = Array.isArray(rawStaffData)
    ? rawStaffData.map(x => x?.staff ?? x?.Staff ?? x).filter(Boolean)
    : []
  const onSiteList = sourceList.filter(isOnSiteStaff)
  console.log('[board-ipad] people filter:', {
    projectId: projectId.value,
    total: sourceList.length,
    onSite: onSiteList.length
  })
  currentPeopleList.value = await Promise.all(onSiteList.map(async (item) => {
    const normalizedObjectId = item.objectId ?? item.ObjectId
    const normalizedDeviceId = item.device1 ?? item.Device1 ?? ''
    const normalizedWatchImei = item.watchImei ?? item.WatchImei ?? ''
    const normalizedName = item.name ?? item.Name ?? ''
    const normalizedCreateDate = item.createDate ?? item.CreateDate ?? item.enterTime ?? item.EnterTime ?? ''
    const normalizedEnterTime = item.enterTime ?? item.EnterTime ?? normalizedCreateDate
    const [deviceData, watchInfo] = await Promise.all([
      (normalizedDeviceId && normalizedDeviceId !== '未绑定') ? getDeviceData(normalizedDeviceId) : Promise.resolve({}),
      normalizedWatchImei ? getWatchData(normalizedObjectId, normalizedWatchImei) : Promise.resolve(null)
    ])
    const check = (deviceData.o2 === null ? false : true)

    item.videoStatus = getDeviceVideoStatus(deviceData)
    return {
      ...item,
      objectId: normalizedObjectId,
      device1: normalizedDeviceId,
      watchImei: normalizedWatchImei,
      name: normalizedName,
      createDate: normalizedCreateDate,
      enterTime: normalizedEnterTime,
      capsUserId: deviceData.capsUserId,
      num: item.gqjsl,
      isExitGas: check, // 是否存在气体
      img: normalizedObjectId ? getFileUrl('SM_StaffInfo', normalizedObjectId, 'djz') : '',
      watchInfo,
      // 气体安全区间：氧气19.5%~21%VOL、可燃性气体<10%LEL、硫化氢<7ppm、一氧化碳<25ppm
      gasList: [
        {
          name: '氧气',
          value: Number(deviceData.o2 || 0).toFixed(1),
          unit: '%VOL',
          status: (deviceData.o2 >= 19.5 && deviceData.o2 <= 21) ? '正常' : '异常',
        },
        {
          name: '一氧化碳',
          value: Number(deviceData.co || 0).toFixed(1),
          unit: 'ppm',
          status: (deviceData.co < 25) ? '正常' : '异常',
        },
        {
          name: '硫化氢',
          value: Number(deviceData.h2s || 0).toFixed(1),
          unit: 'ppm',
          status: (deviceData.h2s < 7) ? '正常' : '异常',
        },
        {
          name: '可燃性气体',
          value: Number(deviceData.ch4 || 0).toFixed(1),
          unit: '%LEL',
          status: (deviceData.ch4 < 10) ? '正常' : '异常',
        },
      ],
      statusObj: {
        batL: Number(deviceData.batL),
        netStrenth: Number(deviceData.netStrenth)
      }
    }
  })).then(sortedList => sortedList.sort((a, b) => {
    const hasValidA = a.device1 && a.device1 !== "未绑定";
    const hasValidB = b.device1 && b.device1 !== "未绑定";
    const timeA = new Date(a.enterTime || a.createDate || 0).getTime()
    const timeB = new Date(b.enterTime || b.createDate || 0).getTime()
    const safeTimeDiff = (Number.isFinite(timeB) ? timeB : 0) - (Number.isFinite(timeA) ? timeA : 0)
    const nameA = String(a.name || '')
    const nameB = String(b.name || '')
    // 有设备排前，无设备排后
    return hasValidB - hasValidA ||
      // 次级排序：按在场时间倒序
      safeTimeDiff ||
      // 三级排序：按姓名拼音排序
      nameA.localeCompare(nameB)
  }))
  const newVideoList = currentPeopleList.value.filter(x => x.device1 && x.device1 !== "未绑定")
  //   .map(item => {
  //   return {
  //     ...item, url: window.config.videoUrl + '/live/' + item.device1 + '.m3u8'
  //   }
  // })
  if (!_.isEqual(newVideoList, videoList.value)) {
    videoList.value = newVideoList;
  }
  checkInitialStreamStatus(newVideoList)
  console.log('currentPeopleList', currentPeopleList.value)
  projectId.value && getProjectInfo(projectId.value).then(res => {
    if (res.data) {
      sceneInfoList.value.forEach(item => {
        // 特别处理开工时间格式
        if (item.prop === 'startWorkDate' && res.data[item.prop]) {
          item.value = res.data[item.prop].split(' ')[0]; // 去除时分秒
        } else {
          item.value = res.data[item.prop];
        }
      });
    }
  }).catch(() => {
    // keep previous scene info silently when refresh fails
  })
}
</script>

<style lang="less" scoped>
.page-board {
  width: 100%;
  height: 100%;
  background-image: url(@/assets/img/board/background.png);
  background-size: 100% 100%;
  // display: flex;
  // flex-direction: column;
  overflow-y: auto;
  position: relative;

  header {
    width: 100%;
    height: 100px;
    background-image: url(@/assets/img/board/header.png);
    background-size: 100% 100%;
    font-family: Alibaba;
    font-size: 34px;
    font-weight: bold;
    line-height: 48px;
    color: #E5F5FF;
    text-shadow: 0px 4px 10px #1168FF;
    text-align: center;
    letter-spacing: 2px;
    padding-top: 20px;
  }

  .page-board-top-content {
    flex: 1;
    overflow: hidden;
    padding: 0 20px 20px 20px;
    display: flex;
    gap: 30px;

    .page-board-left-content {
      width: 35%;

      :deep(.board-wrapper) {
        flex: 1;
        overflow: hidden;
      }
    }

    .page-board-right-content {
      flex: 1;
      overflow: hidden;
    }

    .common-content {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
  }

  .page-board-bottom-content {
    padding: 0 20px;
    overflow: hidden;
    min-height: 300px;
  }
}

.scene-info {
  width: 100%;
  height: 100%;
  padding: 15px;
  display: flex;
  flex-direction: column;
  gap: 15px;

  .scene-info-row {
    width: 100%;
    background-image: url(@/assets/img/board/scene-line.png);
    background-size: 100% 100%;
    flex: 1;
    display: flex;
    align-items: center;
    padding: 0 50px;
    gap: 30px;
  }

  .scene-info-item {
    width: calc(50% - 15px);
    font-size: 18px;
    line-height: 26px;
    color: #fff;
    display: flex;
    align-items: center;
    white-space: nowrap;

    span {
      color: #00FDE2;
      margin-left: 10px;
    }
  }
}

.device-monitor {
  width: 100%;
  height: 100%;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  align-items: center;
  column-gap: 20px;
  row-gap: 10px;
  padding: 10px 35px;

  .device-item {
    height: 68px;
    display: flex;
    gap: 15px;

    img {
      width: 68px;
      height: 100%;
    }

    div {
      flex: 1;
      height: 100%;
      background-image: url(@/assets/img/board/device-bg.png);
      background-size: 100% 100%;
      font-size: 16px;
      line-height: 23px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      padding: 0 20px;
      position: relative;

      span:nth-of-type(1) {
        color: #fff;
      }

      &::before {
        content: '';
        width: 8px;
        height: 100%;
        position: absolute;
        top: 0;
        left: 0;
        background-image: url(@/assets/img/board/device-left-line.png);
        background-size: 100% 100%;
      }

      &::after {
        content: '';
        width: 8px;
        height: 100%;
        position: absolute;
        top: 0;
        right: 0;
        background-image: url(@/assets/img/board/device-right-line.png);
        background-size: 100% 100%;
      }
    }
  }
}





.video-monitor {
  width: 100%;
  height: 100%;
  padding: 10px;
  display: grid;
  gap: 10px;
  min-height: 0;

  // 默认布局（1个）
  & {
    grid-template-columns: 1fr;
    grid-template-rows: 1fr;
  }

  // 2个视频
  &.grid-2 {
    grid-template-columns: repeat(2, 1fr);
    grid-template-rows: 1fr;
  }

  // 3-4个视频
  &.grid-4 {
    grid-template-columns: repeat(2, 1fr);
    grid-template-rows: repeat(2, 1fr);
  }

  // 5-6个视频
  &.grid-6 {
    grid-template-columns: repeat(2, 1fr);
    grid-template-rows: repeat(3, 1fr);
  }

  // 7-9个视频
  &.grid-9 {
    grid-template-columns: repeat(3, 1fr);
    grid-template-rows: repeat(3, 1fr);
  }

  .video-item {
    position: relative;
    background: rgba(0, 0, 0, 0.3);
    border: 1px solid #1650FF;
    display: flex;
    align-items: center;
    min-height: 300px;
    overflow: hidden;

    .video-wrapper {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      display: flex;
      justify-content: center;
      align-items: center;
    }

    .video-title {
      position: absolute;
      bottom: 10px;
      left: 10px;
      color: #fff;
      font-size: 14px;
      text-shadow: 0 0 4px rgba(0, 0, 0, 0.5);
      z-index: 10;
    }
  }
}


@keyframes scrolling {
  0% {
    transform: translateX(0);
  }

  100% {
    transform: translateX(-100%);
  }
}

:deep(.arco-badge-number) {
  min-width: 12px;
  height: 12px;
  position: relative;
  box-shadow: none;
  line-height: 12px;
  vertical-align: super;
  margin-left: 5px;
}

.hat-empty {
  :deep(&.arco-empty) {
    margin: auto;
  }
}

.page-empty {
  :deep(&.arco-empty) {
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);

    .arco-empty-image {
      svg {
        width: 180px;
        height: 180px;
        filter: drop-shadow(0 4px 10px rgba(22, 80, 255, 0.3));
      }
    }

    // 描述文字
    .arco-empty-description {
      color: #00FDE2; // 使用主题色
      font-size: 18px;
      text-shadow: 0 2px 4px rgba(22, 80, 255, 0.5);
      margin-top: 20px;
      position: relative;

      // 添加渐变装饰线
      &::before {
        content: '';
        display: block;
        width: 100px;
        height: 2px;
        background: linear-gradient(90deg, transparent, #1650FF, transparent);
        position: absolute;
        top: -15px;
        left: 50%;
        transform: translateX(-50%);
      }
    }
  }
}


// 如需动画效果可保留
@keyframes empty-float {
  0% {
    transform: translateY(0px);
  }

  50% {
    transform: translateY(-10px);
  }

  100% {
    transform: translateY(0px);
  }
}

:deep(.arco-empty-image) {
  animation: empty-float 3s ease-in-out infinite;
}

.static-conditions {
  justify-content: space-between;
  padding-bottom: 5px !important;

  .scene-info-item {
    width: 30%;
    flex: 1;
    justify-content: center;
  }

  :deep(.arco-tag) {
    width: fit-content;
    margin: auto;
    color: #fff !important;
  }
}

.select-clarity {
  margin-left: auto;
}

.select-clarity {
  :deep(.arco-select-view) {
    width: 150px;
    background: rgba(22, 80, 255, 0.2);
    border: 1px solid #1650FF;
    border-radius: 4px;
    color: #fff;

    .prefix-icon {
      color: #00FDE2;
      font-size: 16px;
      margin-right: 8px;
    }

    .arco-select-view-value {
      font-size: 14px;
    }

    .arco-select-arrow-icon {
      color: #00FDE2;
    }
  }

  :deep(.arco-select-popup) {
    .arco-select-option {
      background: #0A1833;
      color: #fff;

      &:hover {
        background: rgba(22, 80, 255, 0.3);
      }

      &-selected {
        background: rgba(22, 80, 255, 0.5);
        color: #00FDE2;
      }
    }
  }
}

.carousel-container {
  display: flex;
  padding: 10px;
  overflow-y: auto;
  width: 100%;
  height: 100%;

  .carousel-content {
    display: inline-flex;
    flex-direction: column;
    gap: 30px;
    padding: 0 20px;
    transition: transform 0.5s ease;

    // 默认状态（<=4人）
    &.enable-scroll {
      -webkit-overflow-scrolling: touch;
      width: 100%;
      display: flex;
      flex-wrap: nowrap;
      padding-bottom: 15px; // 给滚动条留空
      will-change: transform;

      &::after {
        content: "";
        display: block;
        min-width: 100%;
        height: 1px;
      }

      &::-webkit-scrollbar {
        height: 6px;
        background-color: rgba(0, 0, 0, 0.1);
      }

      &::-webkit-scrollbar-thumb {
        background-color: rgba(22, 80, 255, 0.5);
        border-radius: 3px;
      }

      &:hover {
        animation-play-state: paused !important;
      }
    }
  }

  // 移动端适配
  @media (max-width: 768px) {
    .carousel-content {
      gap: 15px;
      padding: 0 10px;

      &.enable-scroll {
        &::-webkit-scrollbar {
          height: 4px;
        }
      }
    }
  }
}
</style>
