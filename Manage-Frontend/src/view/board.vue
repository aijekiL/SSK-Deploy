<template>
  <div class="page-board" :class="{ 'projection-3x1': forceThreeToOneLayout }">
    <header>
      <div class="time">
        <span>{{ staticDate }}</span>
        <span>{{ realTime }}</span>
      </div>
      <span class="title">
        <img class="title-logo" :src="ceecLogo" alt="CEEC">
        有限空间安全监测系统
      </span>
      <div class="option" :style="{ visibility: hiddenButton ? 'hidden' : 'visible' }">
        <div v-for="item in optionList" :key="item.name" @click="handleOption(item.name)">
          <img :src="item.icon" alt="">{{ item.name }}
        </div>
      </div>
    </header>
    <div class="page-board-top-content" v-if="projectId">
      <div class="page-board-left-content common-content">
        <boardWrapper title="现场信息" style="flex: none;">
          <div class="scene-info">
            <div class="scene-info-row" v-for="(row, index) in groupedSceneInfo" :key="index">
              <!-- 鍐呭眰閬嶅巻姣忛」 -->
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
      <div class="page-board-right-content common-content" style="height:100%">
        <boardWrapper title="视频监控" style="flex: 1;height:100%" :headerBg="bigHeaderBg" :contentBg="bigContentBg">
          <div class="video-monitor" :class="gridClass" v-if="!currentCallId">
            <div class="video-item" v-for="(item, index) in videoList" :key="index">
              <!-- <LiveVideo :src="item.url" :options="{ controls: true, autoplay: true }" /> -->
              <webRTCVideo :streamUrl="streamUrl" :deviceId="item.device1" :clarity="selectedClarity"
                v-if="item.videoStatus == '在线'" />
              <a-empty description="设备未上线" v-else />
              <!-- 瑙嗛鍐呭 -->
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
        <template #title>
          <div class="registration-btn" @click="handleOption('人员信息登记')"
            :style="{ visibility: hiddenButton ? 'hidden' : 'visible' }">
            <img src="@/assets/img/setting/user.png" alt="">
            人员信息登记
          </div>
        </template>
        <div class="people-list-panel">
          <div class="carousel-container" ref="peopleViewport" @scroll="syncPeopleScrollbar">
            <div class="carousel-content">
              <peopleItem v-for="(item, index) in currentPeopleList" :key="item.objectId || item.id || index" :peopleData="item"
                @closeDetail="closeDetail" :currentCallId="currentCallId" />
            </div>
          </div>
          <div class="people-drag-scrollbar" v-show="showPeopleScrollbar" ref="peopleScrollbar"
            @mousedown="handlePeopleTrackMouseDown">
            <div class="people-drag-scrollbar-thumb" :style="peopleScrollbarThumbStyle"
              @mousedown.stop="handlePeopleThumbMouseDown"></div>
          </div>
        </div>
      </boardWrapper>
    </div>
    <a-empty class="page-empty" v-else>
      请<span @click="handleOption('新建工程')">&nbsp;新建&nbsp;</span>或<span
        @click="handleOption('切换工程')">&nbsp;选择工程&nbsp;</span>
    </a-empty>
    <!-- 切换工程 -->
    <a-modal v-model:visible="changeProjectVisible" title-align="start" :mask="false" :width="744" :footer="false"
      title="选择工程" class="setting-project-modal" :mask-closable="false">
      <div class="query-project">
        <a-input v-model="searchKeyword" size="large" placeholder="请输入作业区域名称">
          <template #suffix>
            <img src="@/assets/img/search.png" alt="" srcset="">
          </template>
        </a-input>
        <div class="add-project" @click="handleOption('新建工程')">
          <img src="@/assets/img/add-project.png" alt="">新建工程
        </div>
        <div class="add-project" @click="handleOption('删除工程')">
          <img src="@/assets/img/add-project.png" alt="">删除工程
        </div>
      </div>
      <div class="project-list">
        <a-checkbox-group v-model="selectedProjectIds">
          <div class="project-item" v-for="item in displayProjects" :key="item.projectName"
            @click="deleteMode ? null : selectProject(item)">
            <a-checkbox v-if="deleteMode && item.status == 1" :value="item.objectId" @click.stop></a-checkbox>
            <span class="project-name">{{ item.projectName }}</span>
            <div class="project-status" :style="{ background: item.status == 1 ? '#007B25' : '#005EFF' }">{{ item.status == 1 ? '已完成' : '进行中' }}</div>
            <div class="project-manager">负责人：{{ item.managerName }}</div>
            <div>开工时间：{{ item.startWorkDate ? item.startWorkDate.split(' ')[0] : '' }}</div>
          </div>
        </a-checkbox-group>
        <a-empty v-if="displayProjects.length == 0" description="暂无相关工程" />
      </div>
      <div class="project-modal-option">
        <template v-if="deleteMode">
          <div @click="handleOption('删除关闭')">取消</div>
          <div style="background: #f53f3f;" @click="handleOption('删除确认')">删除</div>
        </template>
        <div v-else @click="handleOption('关闭')">关闭</div>
      </div>
    </a-modal>
    <!-- 新建工程 -->
    <a-modal v-model:visible="addProjectVisible" title-align="start" :mask="false" :width="744" :footer="false"
      title="新建工程信息" class="setting-project-modal" :mask-closable="false" @close="handleOption('新建关闭')">
      <a-form :model="formData" label-align="left" size="large">
        <a-form-item label="作业区域名称" field="projectName">
          <a-input v-model="formData.projectName" placeholder="请输入作业区域名称"></a-input>
        </a-form-item>
        <a-form-item label="负责人姓名" field="managerName">
          <a-input v-model="formData.managerName" placeholder="请输入负责人姓名"></a-input>
        </a-form-item>
        <a-form-item label="负责人电话" field="managerPhone">
          <a-input v-model="formData.managerPhone" placeholder="请输入负责人电话"></a-input>
        </a-form-item>
        <a-form-item label="开工时间" field="startWorkDate">
          <a-date-picker v-model="formData.startWorkDate" format="YYYY-MM-DD" placeholder="请选择开工时间" />
        </a-form-item>
        <a-row>
          <a-col :span="8">
            <a-checkbox v-model="formData.condition1">已具备通风条件</a-checkbox>
          </a-col>
          <a-col :span="8">
            <a-checkbox v-model="formData.condition2">已完成作业前检测</a-checkbox>
          </a-col>
          <a-col :span="8">
            <a-checkbox v-model="formData.condition3">已取得作业许可</a-checkbox>
          </a-col>
        </a-row>
      </a-form>
      <div class="project-modal-option">
        <div @click="handleOption('新建确定')" style="background: #0256FF;">新建
        </div>
      </div>
    </a-modal>
    <!-- 人员信息登记 -->
    <a-modal v-model:visible="peopleRegistrationVisible" title-align="start" :mask="false" :width="850" :footer="false"
      title="人员信息登记" class="setting-project-modal" :mask-closable="false" unmount-on-close>
      <peopleStep :projectId="projectId" @close="peopleRegistrationVisible = false"></peopleStep>
    </a-modal>
  </div>
</template>
<script setup>
import O2Icon from '@/assets/img/board/O2.png'
import COIcon from '@/assets/img/board/CO.png'
import CH4Icon from '@/assets/img/board/CH4.png'
import H2SIcon from '@/assets/img/board/H2S.png'
import ceecLogo from '@/assets/img/board/CEEC.png'
import bigHeaderBg from '@/assets/img/board/big-header-bg.png'
import bestHeaderBg from '@/assets/img/board/best-header-bg.png'
import mediumContentBg from '@/assets/img/board/medium-content-bg.png'
import bigContentBg from '@/assets/img/board/big-content-bg.png'
import boardWrapper from '@/components/boardWrapper.vue'
import { ref, reactive, computed, onMounted, onUnmounted, h, watch, nextTick } from 'vue'
import webRTCVideo from '@/components/webRTCVideo.vue'
import dayjs from 'dayjs'
import { Message, Notification, Modal } from '@arco-design/web-vue';
import Socket from '@/utils/websocket.js'
import { getDeviceInfo, getWatchInfo, closeHuaheDevice, checkDeviceStream } from '@/api/board'
import { getProjectList, getProjectInfo, endProject, getCurrentProjectId, saveProject, deleteProject, setCurrentProjectId } from '@/api/project'
import { getProjectPeopleList } from '@/api/staff'
import { getFileUrl } from '@/api/file'
import _ from 'lodash';
import emitter from '@/utils/emitter';
import { createNotificationContent } from '@/utils/common';
import { isOnSiteStaff } from '@/utils/staff';
import peopleItem from '@/components/peopleItem.vue'
import peopleStep from '@/components/peopleStep.vue'
import settingIcon from '@/assets/img/setting.png'
import changeIcon from '@/assets/img/change.png'
import endIcon from '@/assets/img/end.png'
import ledgerIcon from '@/assets/img/setting/user-group.png'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/store/user'
const userStore = useUserStore()
const router = useRouter()
const route = useRoute()
// A casting device may keep the browser viewport at the controller's aspect ratio.
// Allow the receiver/player URL to explicitly select the 3:1 dashboard layout.
const forceThreeToOneLayout = computed(() => route.query.screen === '3x1')
const optionList = [
  { icon: ledgerIcon, name: '作业台账' },
  { icon: settingIcon, name: '配置管理' },
  { icon: changeIcon, name: '切换工程' },
  { icon: endIcon, name: '结束工程' },
]
const personId = computed(() => {
  return userStore.getUserInfo?.userId
})
const hiddenButton = window.config.hiddenButton
// 接听ID
const currentCallId = ref('')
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
const currentPeopleList = ref([])
const videoList = ref([])
const projectId = ref()
const streamCheckedDeviceIds = new Set()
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
let dateTimer
const staticDate = ref('') // 闈欐€佹棩鏈?
const realTime = ref('')
const updateTime = () => {
  staticDate.value = dayjs().format('YYYY.MM.DD')
  realTime.value = dayjs().format('HH:mm:ss')
}
onMounted(() => {
  // 1. 鍒濆鍖栭〉闈㈡暟鎹?
  init();
  // 2. 鑾峰彇瀹炴椂鏁版嵁
  getRealTimeData();
  // 3. 鍚姩瀹氭椂鍒锋柊
  timer = setInterval(() => {
    getRealTimeData();
  }, 10 * 1000);
  // 4. 鍚姩鏃堕棿鏇存柊瀹氭椂鍣?
  dateTimer = setInterval(updateTime, 1000);
  // 5. 监听人员更新事件
  emitter.on('updatePeople', () => {
    getRealTimeData();
  });
})
onUnmounted(() => {
  handleAudioEnd()
  timer && clearInterval(timer)
  dateTimer && clearInterval(dateTimer)
  emitter.off('updatePeople')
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
  projectId.value = localStorage.getItem('systemProjectId')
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

      // 关闭閫氱煡鎴栬€呮帴鍚渶瑕佽皟鐢ㄥ叧闂附瀛愭姤璀︽帴鍙?
      const closeMap = () => {
        closeHuaheDevice(personId.value).then(res => {
          console.log(res)
        })
      }
      // 鎵嬪姩鎶ヨ闇€瑕佸彂璧疯闊抽€氳瘽锛屼笉闇€瑕佹挱鏀炬姤璀﹀０
      if (data.type == 0) {
        if (!currentCallId.value) {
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
                currentCallId.value = targetVideo.device1
                closeMap()
                // 触发该设备通话，并打开详情弹窗
                emitter.emit('call', targetVideo.device1)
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

        // 鍒涘缓鏂伴煶棰戝疄渚?
        alarmAudio = new Audio('alarm.mp3')
        alarmAudio.volume = 0.6

        // 娣诲姞鎾斁瀹屾垚鐩戝惉
        alarmAudio.addEventListener('ended', handleAudioEnd)

        // 灏濊瘯鎾斁
        alarmAudio.play().catch(error => {
          console.error('音频播放失败:', error)
        })
        Notification.error({
          title: data.typeInfo,
          showIcon: false,
          content: createNotificationContent(user),
          duration: 30 * 1000,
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
  Promise.all([
    getCurrentProjectId().catch(() => null),
    getProjectList().catch(() => null)
  ]).then(([curRes, listRes]) => {
    const list = Array.isArray(listRes?.data) ? listRes.data : []
    projectList.value = list
    const normalizeId = (id) => (id || '').toString().toLowerCase()
    const curId = curRes?.status ? curRes?.data?.objectId : ''
    const currentProject = list.find(p => normalizeId(p?.objectId) === normalizeId(curId))
    if (currentProject?.objectId) {
      projectId.value = currentProject.objectId
      localStorage.setItem('systemProjectId', currentProject.objectId)
      applyProjectSceneInfo(currentProject)
      getRealTimeData(currentProject.objectId)
      return
    }

    // 无当前工程时自动选择默认工程：优先进行中，其次按创建时间最新
    const sorted = [...list].sort((a, b) => {
      const ta = new Date(a?.createDate || a?.startWorkDate || 0).getTime()
      const tb = new Date(b?.createDate || b?.startWorkDate || 0).getTime()
      return tb - ta
    })
    const defaultProject = sorted.find(x => Number(x?.status) !== 1) || sorted[0]
    if (!defaultProject?.objectId) {
      projectId.value = ''
      localStorage.setItem('systemProjectId', '')
      return
    }
    setCurrentProjectId(defaultProject.objectId).finally(() => {
      projectId.value = defaultProject.objectId
      localStorage.setItem('systemProjectId', defaultProject.objectId)
      applyProjectSceneInfo(defaultProject)
      getRealTimeData(defaultProject.objectId)
    })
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
          console.log('[board] check_stream:', {
            deviceId: item.device1,
            userId: item.capsUserId,
            push: res?.data?.push
          })
        })
        .catch(error => {
          console.warn('[board] check_stream failed:', item.device1, error)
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
      console.warn('[board] getWatchInfo failed:', { staffId, watchImei, error })
      return null
    })
}
const isBoundSafetyHelmetDeviceId = (deviceId) => {
  const value = String(deviceId ?? '').trim()
  return !!value && value !== '未绑定'
}
const isSafetyHelmetBound = (item = {}) => isBoundSafetyHelmetDeviceId(item.device1 ?? item.Device1)
const getRealTimeData = async (targetProjectId = projectId.value) => {
  const activeProjectId = targetProjectId
  if (!activeProjectId) {
    return
  }
  const peopleData = await getProjectPeopleList(activeProjectId)
  const rawStaffData = peopleData?.data ?? peopleData?.Data ?? peopleData?.rows ?? peopleData?.Rows
  const sourceList = Array.isArray(rawStaffData)
    ? rawStaffData.map(x => x?.staff ?? x?.Staff ?? x).filter(Boolean)
    : []
  const onSiteList = sourceList.filter(isOnSiteStaff)
  console.log('[board] people filter:', {
    projectId: activeProjectId,
    total: sourceList.length,
    onSite: onSiteList.length
  })
  const nextPeopleList = await Promise.all(onSiteList.map(async (item) => {
    const normalizedObjectId = item.objectId ?? item.ObjectId
    const normalizedDeviceId = String(item.device1 ?? item.Device1 ?? '').trim()
    const normalizedWatchImei = String(item.watchImei ?? item.WatchImei ?? '').trim()
    const normalizedName = item.name ?? item.Name ?? ''
    const normalizedCreateDate = item.createDate ?? item.CreateDate ?? item.enterTime ?? item.EnterTime ?? ''
    const normalizedEnterTime = item.enterTime ?? item.EnterTime ?? normalizedCreateDate
    const [deviceData, watchInfo] = await Promise.all([
      isBoundSafetyHelmetDeviceId(normalizedDeviceId) ? getDeviceData(normalizedDeviceId) : Promise.resolve({}),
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
      ...deviceData,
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
    const hasValidA = isSafetyHelmetBound(a)
    const hasValidB = isSafetyHelmetBound(b)
    const timeA = new Date(a.enterTime || a.createDate || 0).getTime()
    const timeB = new Date(b.enterTime || b.createDate || 0).getTime()
    const safeTimeDiff = (Number.isFinite(timeB) ? timeB : 0) - (Number.isFinite(timeA) ? timeA : 0)
    const nameA = String(a.name || '')
    const nameB = String(b.name || '')
    // 鏈夎澶囨帓鍓嶏紝鏃犺澶囨帓鍚?
    return Number(hasValidB) - Number(hasValidA) ||
      // 次级排序：按在场时间倒序
      safeTimeDiff ||
      // 三级排序：按姓名拼音排序
      nameA.localeCompare(nameB)
  }))
  // 若切换工程后旧请求晚到，直接丢弃旧结果，避免页面回跳
  if (normalizeProjectId(activeProjectId) !== normalizeProjectId(projectId.value)) {
    return
  }
  currentPeopleList.value = nextPeopleList
  console.log('currentPeopleList:', currentPeopleList.value)
  const newVideoList = currentPeopleList.value.filter(isSafetyHelmetBound)
  if (!_.isEqual(newVideoList, videoList.value)) {
    videoList.value = newVideoList;
  }
  checkInitialStreamStatus(newVideoList)
  console.log('videoList:', videoList.value)
  projectId.value && getProjectInfo(activeProjectId).then(res => {
    if (normalizeProjectId(activeProjectId) !== normalizeProjectId(projectId.value)) {
      return
    }
    if (res.data) {
      applyProjectSceneInfo(res.data)
    }
  }).catch(() => {
    if (normalizeProjectId(activeProjectId) !== normalizeProjectId(projectId.value)) {
      return
    }
    // keep previous scene info silently when refresh fails
  })
}
const changeProjectVisible = ref(false) // 切换工程
const addProjectVisible = ref(false) // 新建工程
const peopleRegistrationVisible = ref(false) //人员信息登记
const searchKeyword = ref('') // 鎼滅储鍏抽敭瀛?
const projectList = ref([]) // 工程列表
const deleteMode = ref(false)
const selectedProjectIds = ref([])
const filteredProjects = computed(() => {
  console.log(projectList.value)
  return projectList.value
    .filter(item =>
      item.projectName.toLowerCase().includes(searchKeyword.value.toLowerCase())
    )
    .sort((a, b) => {
      // 将时间字符串转为时间戳进行比较
      const timeA = new Date(a.createDate).getTime()
      const timeB = new Date(b.createDate).getTime()
      return timeB - timeA // 倒序排列
    })
})
const displayProjects = computed(() => {
  if (!deleteMode.value) {
    return filteredProjects.value
  }
  return filteredProjects.value.filter(item => item.status == 1)
})
const formData = reactive({
  projectName: '',
  managerName: '',
  startWorkDate: '',
  managerPhone: '',
  condition1: false,
  condition2: false,
  condition3: false
}) // 新增工程表单数据

const normalizeProjectId = (id) => (id || '').toString().toLowerCase()
const readProjectField = (project, prop) => {
  if (!project) return ''
  const pascalProp = prop.charAt(0).toUpperCase() + prop.slice(1)
  return project[prop] ?? project[pascalProp] ?? ''
}
const applyProjectSceneInfo = (project) => {
  if (!project) return
  sceneInfoList.value.forEach(item => {
    if (item.prop === 'startWorkDate') {
      const dateVal = readProjectField(project, item.prop)
      item.value = dateVal ? String(dateVal).split(' ')[0] : ''
    } else {
      item.value = readProjectField(project, item.prop)
    }
  })
}

const selectProject = (item) => {
  setCurrentProjectId(item.objectId).then(res => {
    if (!res.status) {
      return Message.error(res.message || '切换工程失败')
    }
    handleOption('关闭')
    Message.success(`已切换到工程：${item.projectName}`)
    getCurrentProjectId().then(curRes => {
      const currentId = curRes?.data?.objectId || item.objectId
      projectId.value = currentId
      localStorage.setItem('systemProjectId', currentId)
      applyProjectSceneInfo(item)
      getRealTimeData(currentId)
    }).catch(() => {
      projectId.value = item.objectId
      localStorage.setItem('systemProjectId', item.objectId)
      applyProjectSceneInfo(item)
      getRealTimeData(item.objectId)
    })
  }).catch(() => {
    Message.error('切换工程失败')
  })
}
const handleOption = (item) => {
  const obj = {
    作业台账: () => {
      if (!projectId.value) {
        return Message.warning('请先新建或选择工程')
      }
      // 在独立浏览器窗口打开作业台账（可拖动到副屏），同名窗口复用刷新
      const url = `${window.location.origin}${window.location.pathname}#/ledgerWindow?projectId=${projectId.value}`
      const opened = window.open(url, 'work-ledger-window', 'width=1280,height=880')
      if (!opened) {
        return Message.warning('浏览器拦截了弹出窗口，请允许本站点弹出窗口后重试')
      }
    },
    配置管理: () => {
      router.push('/setting')
    },
    切换工程: () => {
      deleteMode.value = false
      selectedProjectIds.value = []
      changeProjectVisible.value = true
      getProjectList().then(res => {
        console.log(res)
        projectList.value = res.data
      }).catch(() => {
        Message.error('获取工程列表失败')
      })
    },
    删除工程: () => {
      deleteMode.value = true
      selectedProjectIds.value = []
      changeProjectVisible.value = true
      getProjectList().then(res => {
        projectList.value = res.data
      }).catch(() => {
        Message.error('获取工程列表失败')
      })
    },
    结束工程: () => {
      if (currentPeopleList.value.length > 0) {
        return Message.warning('请先将人员退场')
      }
      if (!projectId.value) {
        return Message.warning('请新建或选择工程')
      }
      let modalInstance = Modal.warning({
        title: '提示',
        content: '确定要结束当前工程吗？',
        hideCancel: false,
        onOk: () => {
          endProject(projectId.value).then(() => {
            Message.success('工程已结束')
            projectId.value = ''
            localStorage.setItem('systemProjectId', '')
          })
          modalInstance.close()
        },
        onCancel: () => {
          modalInstance.close()
        }
      })
    },
    关闭: () => {
      deleteMode.value = false
      selectedProjectIds.value = []
      changeProjectVisible.value = false
    },
    删除关闭: () => {
      deleteMode.value = false
      selectedProjectIds.value = []
    },
    删除确认: () => {
      if (!selectedProjectIds.value.length) {
        Message.warning('请先选择需要删除的工程')
        return
      }
      deleteProject(selectedProjectIds.value).then(res => {
        if (res.status) {
          Message.success('删除成功')
          selectedProjectIds.value = []
          deleteMode.value = false
          handleOption('切换工程')
        } else {
          Message.error(res.message || '删除失败')
        }
      }).catch(() => {
        Message.error('删除失败')
      })
    },
    新建工程: () => {
      changeProjectVisible.value = false
      addProjectVisible.value = true
    },
    新建确定: () => {
      const rules = {
        projectName: '请输入作业区域名称',
        managerName: '请输入负责人姓名',
        managerPhone: '请输入负责人电话',
        startWorkDate: '请选择开工时间',
        condition1: '必须具备通风条件',
        condition2: '必须完成作业前检测',
        condition3: '必须取得作业许可',
      }
      for (const key in rules) {
        if (!formData[key]) {
          Message.warning(rules[key])
          return
        }
      }
      if (!/^(1[3-9]\d{9}$)|(0\d{2,3}-?\d{7,8})$/.test(formData.managerPhone)) {
        return Message.warning('电话格式不正确')
      }
      const params = {
        ...formData,
        startWorkDate: formData.startWorkDate + " 00:00:00"
      }
      delete params.condition1
      delete params.condition2
      delete params.condition3
      saveProject(params).then(res => {
        if (res.status) {
          Message.success('工程创建成功')
          handleOption('新建关闭')
          handleOption('切换工程')
        } else {
          Message.error(res.message)
        }
      })
    },
    新建关闭: () => {
      for (const key in formData) {
        formData[key] = null
      }
      addProjectVisible.value = false
    },
    人员信息登记: () => {
      peopleRegistrationVisible.value = true
    }
  }
  obj[item] && obj[item]()
}
const peopleViewport = ref(null)
const peopleScrollbar = ref(null)
const showPeopleScrollbar = ref(false)
const peopleScrollbarThumbWidth = ref(0)
const peopleScrollbarThumbLeft = ref(0)
let peopleScrollbarDragState = null
const peopleSignature = computed(() =>
  (currentPeopleList.value || [])
    .map(p => `${p.objectId || p.id || p.name}:${isSafetyHelmetBound(p) ? 1 : 0}`)
    .join('|')
)
const peopleScrollbarThumbStyle = computed(() => ({
  width: `${peopleScrollbarThumbWidth.value}px`,
  transform: `translateX(${peopleScrollbarThumbLeft.value}px)`
}))
const getPeopleScrollbarMetrics = () => {
  const viewport = peopleViewport.value
  const track = peopleScrollbar.value
  if (!viewport || !track) return null

  const maxScrollLeft = Math.max(viewport.scrollWidth - viewport.clientWidth, 0)
  const trackWidth = track.clientWidth
  const minThumbWidth = Math.min(80, trackWidth)
  const thumbWidth = maxScrollLeft > 0
    ? Math.max(minThumbWidth, Math.round((viewport.clientWidth / viewport.scrollWidth) * trackWidth))
    : trackWidth
  const maxThumbLeft = Math.max(trackWidth - thumbWidth, 0)

  return { viewport, maxScrollLeft, trackWidth, thumbWidth, maxThumbLeft }
}
const syncPeopleScrollbar = () => {
  const metrics = getPeopleScrollbarMetrics()
  if (!metrics || metrics.trackWidth <= 0) return

  peopleScrollbarThumbWidth.value = metrics.thumbWidth
  peopleScrollbarThumbLeft.value = metrics.maxScrollLeft > 0
    ? (metrics.viewport.scrollLeft / metrics.maxScrollLeft) * metrics.maxThumbLeft
    : 0
}
const updatePeopleScrollbar = async () => {
  await nextTick()
  const viewport = peopleViewport.value
  if (!viewport) return

  showPeopleScrollbar.value = viewport.scrollWidth - viewport.clientWidth > 1
  if (!showPeopleScrollbar.value) {
    viewport.scrollLeft = 0
    peopleScrollbarThumbWidth.value = 0
    peopleScrollbarThumbLeft.value = 0
    return
  }

  await nextTick()
  syncPeopleScrollbar()
}
const setPeopleScrollByThumbLeft = (left) => {
  const metrics = getPeopleScrollbarMetrics()
  if (!metrics || metrics.maxThumbLeft <= 0) return

  const nextLeft = Math.min(Math.max(left, 0), metrics.maxThumbLeft)
  peopleScrollbarThumbLeft.value = nextLeft
  metrics.viewport.scrollLeft = (nextLeft / metrics.maxThumbLeft) * metrics.maxScrollLeft
}
const handlePeopleScrollbarMouseMove = (event) => {
  if (!peopleScrollbarDragState) return
  setPeopleScrollByThumbLeft(peopleScrollbarDragState.startLeft + event.clientX - peopleScrollbarDragState.startX)
}
const stopPeopleScrollbarDrag = () => {
  peopleScrollbarDragState = null
  document.removeEventListener('mousemove', handlePeopleScrollbarMouseMove)
  document.removeEventListener('mouseup', stopPeopleScrollbarDrag)
}
const startPeopleScrollbarDrag = (event, startLeft = peopleScrollbarThumbLeft.value) => {
  event.preventDefault()
  peopleScrollbarDragState = {
    startX: event.clientX,
    startLeft
  }
  document.addEventListener('mousemove', handlePeopleScrollbarMouseMove)
  document.addEventListener('mouseup', stopPeopleScrollbarDrag)
}
const handlePeopleThumbMouseDown = (event) => {
  startPeopleScrollbarDrag(event)
}
const handlePeopleTrackMouseDown = (event) => {
  const track = peopleScrollbar.value
  if (!track) return

  const rect = track.getBoundingClientRect()
  const nextLeft = event.clientX - rect.left - (peopleScrollbarThumbWidth.value / 2)
  setPeopleScrollByThumbLeft(nextLeft)
  startPeopleScrollbarDrag(event, peopleScrollbarThumbLeft.value)
}
watch(peopleSignature, updatePeopleScrollbar)
onMounted(() => {
  updatePeopleScrollbar()
  window.addEventListener('resize', updatePeopleScrollbar)
})
onUnmounted(() => {
  window.removeEventListener('resize', updatePeopleScrollbar)
  stopPeopleScrollbarDrag()
})
const closeDetail = () => {
  if (modalInstance) {
    modalInstance.close()
  }
  currentCallId.value = ''
  // 关闭该设备的通话
  emitter.emit('closeCall')

}
</script>

<style lang="less" scoped>
@import '@/assets/style/main.less';

.title-logo {
  width: auto;
  height: 48px;
  object-fit: contain;
  flex: none;
}
</style>



