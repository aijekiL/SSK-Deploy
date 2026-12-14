<template>
  <div class="qr-scanner">
    <video ref="videoEl" autoplay muted playsinline></video>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import jsQR from 'jsqr'

const emit = defineEmits(['scan-success', 'scan-error'])

const videoEl = ref(null)
const stream = ref(null)
const scanning = ref(false)
const canvas = document.createElement('canvas')
const ctx = canvas.getContext('2d')

// 初始化摄像头
const initCamera = async () => {
  try {
    stream.value = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" }
    })
    videoEl.value.srcObject = stream.value
    startScanning()
  } catch (error) {
    emit('scan-error', error)
  }
}

// 开始扫描
const startScanning = () => {
  videoEl.value.addEventListener('playing', scanFrame)
}

// 扫描处理
const scanFrame = () => {
  if (!scanning.value) return

  try {
    const video = videoEl.value
    if (video.readyState < video.HAVE_ENOUGH_DATA) {
      requestAnimationFrame(scanFrame)
      return
    }

    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const code = jsQR(imageData.data, canvas.width, canvas.height, {
      inversionAttempts: "attemptBoth"
    })

    if (code) {
      emit('scan-success', code.data)
      stopScanning()
    } else {
      requestAnimationFrame(scanFrame)
    }
  } catch (error) {
    emit('scan-error', error)
    scanning.value = false
  }
}

// 停止扫描
const stopScanning = () => {
  scanning.value = false
  if (stream.value) {
    stream.value.getTracks().forEach(track => track.stop())
  }
}

onMounted(() => {
  scanning.value = true
  initCamera()
})

onUnmounted(() => {
  stopScanning()
})

// 暴露控制方法
defineExpose({
  startScan: () => scanning.value = true,
  stopScan: stopScanning
})
</script>

<style lang="less" scoped>
.qr-scanner {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;

  video {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transform: scaleX(-1); // 镜像翻转
  }
}
</style>