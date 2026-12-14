<template>
  <div class="video-container" @click="handleForcePlay">
    <video ref="videoEl" controls playsinline autoplay muted></video>
    <div v-if="isReconnecting" class="reconnect-status">
      <span v-if="retryCount > 3">视频已中断，正在重连...</span>
      <span v-else>连接中断，正在第{{ retryCount }}次重连...</span>
    </div>
    <div v-if="bufferingDetected" class="buffering-indicator">
      <div class="loader"></div>
      正在努力加载中...
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import Hls from 'hls.js'

const props = defineProps({
  src: {
    type: String,
    required: true
  },
  autoplay: {
    type: Boolean,
    default: true
  }
})

const videoEl = ref(null)
const retryCount = ref(0)
const isReconnecting = ref(false)
const bufferingDetected = ref(false)
let hls = null
let retryTimer = null
let playCheckInterval = null
let lastPlayPos = 0

const initPlayer = () => {
  // 清理旧实例
  if (hls) {
    hls.destroy()
    hls = null
  }

  // 重置视频元素
  videoEl.value.removeAttribute('src')
  videoEl.value.load()
  videoEl.value.muted = true
  videoEl.value.autoplay = true

  if (Hls.isSupported()) {
    hls = new Hls({
      autoStartLoad: true,
      capLevelToPlayerSize: true,
      debug: process.env.NODE_ENV === 'development',
      maxMaxBufferLength: 30,
      maxBufferSize: 10 * 1000 * 1000,
      liveSyncDuration: 5,
      lowLatencyMode: true
    })

    hls.on(Hls.Events.MEDIA_ATTACHED, () => {
      hls.loadSource(props.src)
    })

    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      retryCount.value = 0
      isReconnecting.value = false
      safePlay()
    })

    hls.on(Hls.Events.FRAG_LOADED, () => {
      checkStuckState()
    })

    hls.on(Hls.Events.ERROR, (event, data) => {
      if (data.fatal) {
        handleReconnect()
      }
    })

    hls.attachMedia(videoEl.value)
  } else if (videoEl.value.canPlayType('application/vnd.apple.mpegurl')) {
    videoEl.value.src = props.src
    videoEl.value.autoplay = true
    videoEl.value.muted = true
    videoEl.value.addEventListener('loadeddata', safePlay)
    videoEl.value.addEventListener('error', handleReconnect)
  }
}

const safePlay = () => {
  if (videoEl.value.paused) {
    videoEl.value.play()
      .catch(err => {
        console.warn('自动播放失败:', err)
        videoEl.value.muted = true
        videoEl.value.play()
      })
  }
}

const checkStuckState = () => {
  const currentPos = videoEl.value.currentTime
  const delta = currentPos - lastPlayPos

  if (delta < 0.1 && !videoEl.value.paused) {
    if (!bufferingDetected.value) {
      console.warn('检测到视频卡顿，尝试恢复...')
      bufferingDetected.value = true
      videoEl.value.currentTime = currentPos + 0.5
      safePlay()
      setTimeout(() => bufferingDetected.value = false, 2000)
    }
  }
  lastPlayPos = currentPos
}

const handleReconnect = () => {
  isReconnecting.value = true
  retryCount.value += 1

  if (retryTimer) clearTimeout(retryTimer)

  videoEl.value.pause()
  videoEl.value.removeAttribute('src')
  videoEl.value.load()

  retryTimer = setTimeout(() => {
    initPlayer()
  }, 5000)
}

const handleVideoError = () => {
  const error = videoEl.value.error
  if (error && [2, 3, 4].includes(error.code)) {
    handleReconnect()
  }
}

const handleForcePlay = () => {
  if (videoEl.value.paused) {
    safePlay()
  }
}

onMounted(() => {
  initPlayer()
  playCheckInterval = setInterval(checkStuckState, 3000)
  videoEl.value.addEventListener('error', handleVideoError)
  window.addEventListener('online', handleReconnect)
})

onBeforeUnmount(() => {
  clearInterval(playCheckInterval)
  window.removeEventListener('online', handleReconnect)
  if (hls) hls.destroy()
  if (retryTimer) clearTimeout(retryTimer)
  videoEl.value.removeEventListener('error', handleVideoError)
})
</script>

<style scoped>
.video-container {
  width: 100%;
  height: 100%;
  position: relative;
  background: #000;
  cursor: pointer;
}

video {
  position: absolute;
  width: 100%;
  height: 100%;
  object-fit: contain;
  z-index: 1;
}

.reconnect-status,
.buffering-indicator {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  color: white;
  background: rgba(0, 0, 0, 0.7);
  padding: 10px 20px;
  border-radius: 8px;
  z-index: 2;
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.loader {
  border: 2px solid #f3f3f3;
  border-top: 2px solid #3498db;
  border-radius: 50%;
  width: 16px;
  height: 16px;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% {
    transform: rotate(0deg);
  }

  100% {
    transform: rotate(360deg);
  }
}

@keyframes pulse {
  0% {
    opacity: 0.6;
  }

  50% {
    opacity: 1;
  }

  100% {
    opacity: 0.6;
  }
}
</style>