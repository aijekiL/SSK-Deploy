<template>
  <div class="video-container" @click="handleForcePlay">
    <video ref="videoEl" controls playsinline autoplay :muted="!isTalking"></video>
    <div class="control-bar">
      <button @click.stop="toggleVoice" v-show="player" :class="['voice-btn', { talking: isTalking }]" title="语音对讲">
        {{ isTalking ? '挂断通话' : '开启对讲' }}
      </button>
    </div>
    <div v-if="isReconnecting && !bufferingDetected" class="reconnect-status">
      <span v-if="retryCount > 3">视频中断，正在重连...</span>
      <span v-else>连接中断，正在第 {{ retryCount }} 次重连...</span>
    </div>
    <div v-if="bufferingDetected" class="buffering-indicator">
      <div class="loader"></div>
      正在努力加载...
    </div>
    <video ref="pushVideo" v-show="false"></video>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import { ZLMRTCClient } from '@/utils/ZLMRTCClient.js'
import { audioStore } from '@/store/audio'
import emitter from '@/utils/emitter'
import { Message } from '@arco-design/web-vue'

const props = defineProps({
  streamUrl: {
    type: String,
    required: true
  },
  deviceId: {
    type: String,
    required: true
  },
  autoSpeaking: {
    type: Boolean,
    default: false
  },
  clarity: {
    type: String,
    default: '1280*720'
  }
})

const callSeed = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
const localStream = ref(`web_${callSeed}`)
const code = ref(`web_${callSeed}`)
const videoEl = ref(null)
const pushVideo = ref(null)
const isTalking = ref(false)
const retryCount = ref(0)
const isReconnecting = ref(false)
const bufferingDetected = ref(false)
const player = ref(null)
const isMounted = ref(false)

let pusher = null
let remoteStream = null
let retryTimer = null
let mediaCheckTimer = null
let messageBox = ''

const enableRemoteAudio = () => {
  const audioTracks = remoteStream?.getAudioTracks?.() || []
  audioTracks.forEach(track => {
    track.enabled = true
  })
  return audioTracks.length
}

const syncAudioState = () => {
  if (!videoEl.value) {
    return
  }

  videoEl.value.autoplay = true
  videoEl.value.playsInline = true
  videoEl.value.defaultMuted = !isTalking.value
  videoEl.value.muted = !isTalking.value
  videoEl.value.volume = isTalking.value ? 1 : 0
  if (isTalking.value) {
    enableRemoteAudio()
  }
}

const resetVideoElement = () => {
  if (!videoEl.value) {
    return
  }

  remoteStream = null
  videoEl.value.pause()
  videoEl.value.srcObject = null
  videoEl.value.removeAttribute('src')
  videoEl.value.load()
  syncAudioState()
}

const safePlay = async (preferAudio = false) => {
  if (!videoEl.value) {
    return
  }

  if (remoteStream && videoEl.value.srcObject !== remoteStream) {
    videoEl.value.srcObject = remoteStream
  }
  syncAudioState()

  try {
    await videoEl.value.play()
  } catch (error) {
    console.warn('play failed:', error)
    if (preferAudio) {
      throw error
    }
    videoEl.value.defaultMuted = true
    videoEl.value.muted = true
    await videoEl.value.play().catch((retryError) => {
      console.warn('muted replay failed:', retryError)
    })
  }
}

const disposePlayer = () => {
  if (player.value) {
    player.value.close()
    player.value = null
  }
}

const disposePusher = () => {
  if (pusher) {
    pusher.close()
    pusher = null
  }
}

const pullStreamRequest = () => {
  syncAudioState()
  fetch(`${window.config.baseUrl}/caps/api/openDialog?code=${code.value}&stream=${localStream.value}&deviceId=${props.deviceId}`, {
    method: 'POST'
  })
    .then(response => response.json())
    .then(res => {
      console.log('openDialog:', res)
    })
    .catch(error => {
      console.error('openDialog failed:', error)
    })
}

const requestTalkSession = (reason = 'manual') => {
  if (!isTalking.value) {
    return
  }
  console.log('request talk session:', {
    deviceId: props.deviceId,
    reason,
    stream: localStream.value,
    code: code.value
  })
  pullStreamRequest()
}

const closeStreamRequest = () => {
  isTalking.value = false
  syncAudioState()
  fetch(`${window.config.baseUrl}/caps/api/closeDialog?code=${code.value}&stream=${localStream.value}&deviceId=${props.deviceId}`, {
    method: 'POST'
  }).catch(error => {
    console.error('closeDialog failed:', error)
  })
  audioStore.setActiveDevice('')
  disposePusher()
}

const handleReconnect = () => {
  isReconnecting.value = true
  bufferingDetected.value = true
  retryCount.value += 1

  disposePlayer()
  resetVideoElement()

  clearTimeout(retryTimer)
  retryTimer = setTimeout(() => {
    initPlayer()
  }, Math.min(3000 * retryCount.value, 3000))
}

const initPlayer = () => {
  const w = Number(props.clarity.split('*')[0])
  const h = Number(props.clarity.split('*')[1])

  bufferingDetected.value = true
  disposePlayer()
  resetVideoElement()

  player.value = new ZLMRTCClient.Endpoint({
    element: videoEl.value,
    debug: process.env.NODE_ENV === 'development',
    zlmsdpUrl: `${props.streamUrl}&stream=${props.deviceId}&type=play`,
    simulcast: false,
    audioEnable: true,
    videoEnable: true,
    recvOnly: true,
    resolution: { w, h },
    usedatachannel: false
  })

  if (mediaCheckTimer) {
    clearInterval(mediaCheckTimer)
  }

  player.value.on(ZLMRTCClient.Events.WEBRTC_ON_REMOTE_STREAMS, (event) => {
    remoteStream = event?.streams?.[0] || null
    const videoTracks = remoteStream?.getVideoTracks?.() || []
    const audioTracks = remoteStream?.getAudioTracks?.() || []
    if (remoteStream && videoEl.value) {
      videoEl.value.srcObject = remoteStream
    }
    enableRemoteAudio()

    console.log('remote stream ready:', {
      deviceId: props.deviceId,
      videoTracks: videoTracks.length,
      audioTracks: audioTracks.length
    })
    if (isTalking.value && audioTracks.length === 0) {
      Message.warning('通话已建立，但未收到安全帽音频流')
    }

    retryCount.value = 0
    isReconnecting.value = false
    bufferingDetected.value = false

    safePlay(isTalking.value).catch((error) => {
      console.warn('remote stream play failed:', error)
    })
  })

  player.value.on(ZLMRTCClient.Events.WEBRTC_ICE_CANDIDATE_ERROR, (error) => {
    console.error('ICE error:', error)
    handleReconnect()
  })

  player.value.on(ZLMRTCClient.Events.WEBRTC_OFFER_ANWSER_EXCHANGE_FAILED, (error) => {
    console.error('offer/answer failed:', error)
    handleReconnect()
  })

  player.value.on(ZLMRTCClient.Events.CAPTURE_STREAM_FAILED, () => {
    console.error('capture stream failed')
    handleReconnect()
  })

  player.value.on(ZLMRTCClient.Events.WEBRTC_ON_DATA_CHANNEL_ERR, (event) => {
    console.error('data channel error:', event)
    handleReconnect()
  })

  player.value.on(ZLMRTCClient.Events.WEBRTC_ON_CONNECTION_STATE_CHANGE, (state) => {
    console.log('connection state:', state)
    if (['disconnected', 'failed'].includes(state)) {
      handleReconnect()
    }
  })
}

const toggleVoice = async () => {
  try {
    if (!videoEl.value || !pushVideo.value) {
      console.warn('video element is not ready for talk')
      return
    }

    if (audioStore.activeDeviceId && audioStore.activeDeviceId !== props.deviceId) {
      emitter.emit('closeCall')
    }

    if (!isTalking.value) {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.getTracks().forEach(track => track.stop())
    }

    isTalking.value = !isTalking.value
    syncAudioState()

    if (isTalking.value) {
      await safePlay(true).catch((error) => {
        console.warn('activate audio failed:', error)
        Message.warning('浏览器阻止了通话音频播放，请点击视频画面后重试')
      })

      requestTalkSession('toggle_on')

      disposePusher()
      let talkSessionOpened = false
      const handleLocalAudioReady = () => {
        if (talkSessionOpened || !isTalking.value) {
          return
        }
        talkSessionOpened = true
        console.log('local audio stream ready')
        audioStore.setActiveDevice(props.deviceId)
        safePlay(true).catch((error) => {
          console.warn('unmute after push failed:', error)
        })
        requestTalkSession('local_audio_ready')
      }

      pusher = new ZLMRTCClient.Endpoint({
        element: pushVideo.value,
        debug: process.env.NODE_ENV === 'development',
        zlmsdpUrl: `${props.streamUrl}&stream=${localStream.value}&type=push`,
        simulcast: false,
        audioEnable: true,
        videoEnable: false,
        recvOnly: false,
        resolution: { w: 1280, h: 720 },
        usedatachannel: false
      })

      pusher.on(ZLMRTCClient.Events.WEBRTC_ON_LOCAL_STREAM, handleLocalAudioReady)

      if (pusher.localStream?.getAudioTracks?.().length) {
        handleLocalAudioReady()
      }

      pusher.on(ZLMRTCClient.Events.WEBRTC_ICE_CANDIDATE_ERROR, (error) => {
        console.error('push ICE error:', error)
        closeStreamRequest()
      })

      pusher.on(ZLMRTCClient.Events.WEBRTC_OFFER_ANWSER_EXCHANGE_FAILED, (error) => {
        console.error('push offer/answer failed:', error)
        closeStreamRequest()
      })
    } else {
      closeStreamRequest()
      if (props.autoSpeaking) {
        emitter.emit('closeCallModalEvent')
      }
    }
  } catch (error) {
    console.error('microphone access failed:', error)
    if (!messageBox) {
      messageBox = Message.warning(`麦克风访问受限：${error}`)
    } else {
      messageBox = ''
    }
    isTalking.value = false
    syncAudioState()
  }
}

const handleForcePlay = () => {
  if (videoEl.value?.paused) {
    safePlay(isTalking.value).catch((error) => {
      console.warn('manual play failed:', error)
    })
  }
}

watch(() => props.deviceId, (newVal, oldVal) => {
  if (newVal !== oldVal) {
    retryCount.value = 0
    isReconnecting.value = false
    disposePusher()
    initPlayer()
  }
})

watch(() => props.clarity, (newVal, oldVal) => {
  if (newVal !== oldVal) {
    retryCount.value = 0
    isReconnecting.value = false
    initPlayer()
  }
})

watch(() => props.autoSpeaking, (newVal) => {
  if (newVal && !isTalking.value) {
    if (!isMounted.value) {
      return
    }
    toggleVoice()
  }
}, {
  immediate: true
})

watch(() => audioStore.activeDeviceId, (activeDeviceId) => {
  if (isTalking.value && activeDeviceId && activeDeviceId !== props.deviceId) {
    closeStreamRequest()
  }
})

onMounted(() => {
  isMounted.value = true
  syncAudioState()
  initPlayer()
  if (props.autoSpeaking && !isTalking.value) {
    toggleVoice()
  }
  window.addEventListener('online', handleReconnect)

  emitter.on('call', (deviceId) => {
    audioStore.setActiveDevice(deviceId)
  })
  emitter.on('closeCall', () => {
    closeStreamRequest()
  })

  window.addEventListener('beforeunload', closeStreamRequest)
})

onBeforeUnmount(() => {
  isMounted.value = false
  disposePlayer()
  disposePusher()
  resetVideoElement()

  if (retryTimer) {
    clearTimeout(retryTimer)
  }
  if (mediaCheckTimer) {
    clearInterval(mediaCheckTimer)
  }

  window.removeEventListener('online', handleReconnect)
  window.removeEventListener('beforeunload', closeStreamRequest)
  emitter.off('call')
  emitter.off('closeCall')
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

.control-bar {
  position: absolute;
  bottom: 30px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 3;
}

.voice-btn {
  padding: 6px 12px;
  background: rgba(0, 0, 0, 0.7);
  border: 1px solid #00b42a;
  color: #00b42a;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.3s;
}

.voice-btn:hover {
  background: rgba(0, 180, 42, 0.2);
}

.voice-btn.talking {
  background: #00b42a;
  color: white;
  border-color: transparent;
}
</style>
