<template>
    <div class="camera-capture">
      <!-- 视频容器 -->
      <div class="video-container">
        <video 
          ref="videoEl" 
          autoplay 
          muted 
          playsinline
          :class="{ 'hidden': !isCameraActive || previewImage }"
          @error="handleVideoError"
        ></video>
        
        <!-- 初始状态提示 -->
        <div v-if="!isCameraActive && !previewImage && !errorMessage" class="initial-state">
          <p>请授予摄像头权限以开始拍摄</p>
        </div>
        
        <!-- 错误提示 -->
        <div v-if="errorMessage" class="error-state">
          <div class="error-icon">
            <!-- <IconCloseCircleFilled /> -->
          </div>
          <p class="error-message">{{ errorMessage }}</p>
          <a-button 
            type="primary" 
            size="small" 
            @click="resetErrorAndRetry"
          >
            重试
          </a-button>
        </div>
        
        <!-- 加载状态 -->
        <div v-if="isLoading && !errorMessage" class="loading-state">
          <div class="spinner"></div>
          <p>正在启动摄像头...</p>
        </div>
        
        <!-- 拍摄预览图 -->
        <div v-if="previewImage" class="preview-overlay">
          <img :src="previewImage" alt="拍摄预览" class="preview-image">
          <div class="preview-actions">
            <a-button 
              type="primary" 
              @click="confirmPhoto"
            >
              确认使用
            </a-button>
            <a-button 
              type="secondary" 
              @click="resetPreview"
            >
              重新拍摄
            </a-button>
          </div>
        </div>
      </div>
      
      <!-- 操作按钮 -->
      <div class="control-buttons" :class="{ 'hidden': previewImage }">
        <a-button 
          type="secondary" 
          size="large" 
          @click="toggleCamera"
          :loading="isLoading"
        >
          {{ isCameraActive ? '关闭摄像头' : '打开摄像头' }}
        </a-button>
        
        <a-button 
          type="primary" 
          size="large" 
          shape="circle" 
          class="capture-btn" 
          @click="capturePhoto"
          :disabled="!isCameraActive || isLoading || !!errorMessage"
        >
          <!-- <IconCamera /> -->
        </a-button>
        
        <a-button
          type="secondary"
          size="large"
          @click="switchCamera"
          :disabled="!isCameraActive || isLoading || !hasMultipleCameras"
        >
          切换摄像头
        </a-button>

        <a-button
          type="outline"
          status="danger"
          size="large"
          @click="markCurrentUnavailable"
          :disabled="!isCameraActive || isLoading"
          title="将当前摄像头标记为不可用，自动切换到下一个"
        >
          标记当前为不可用
        </a-button>
      </div>
    </div>
  </template>
  
  <script setup>
  import { ref, onMounted, onUnmounted, watch } from 'vue'
  import { Button as AButton } from '@arco-design/web-vue'

  
  // 定义事件
  const emit = defineEmits([
    'photo-captured', 
    'camera-error', 
    'camera-status',
    'photo-confirmed'
  ])
  
  // 状态管理
  const videoEl = ref(null)
  const stream = ref(null)
  const isCameraActive = ref(false)
  const isLoading = ref(false)
  const previewImage = ref('')
  const errorMessage = ref('')
  const hasMultipleCameras = ref(false)
  const currentFacingMode = ref('environment') // 无设备列表时按前后摄像头兜底（移动端）
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  let timeoutTimer = null
  let mediaDevices = []
  // 上次正常使用的摄像头 + 用户标记为不可用的设备黑名单
  const CAMERA_DEVICE_KEY = 'sskCameraDeviceId'
  const CAMERA_BAD_KEY = 'sskCameraBadIds'
  // 获取/写入黑名单（数组）
  const getBadIds = () => {
    try {
      const raw = localStorage.getItem(CAMERA_BAD_KEY)
      return raw ? JSON.parse(raw) : []
    } catch {
      return []
    }
  }
  const addBadId = (id) => {
    if (!id) return
    const list = getBadIds()
    if (!list.includes(id)) {
      list.push(id)
      // 限制黑名单长度，避免无限增长
      if (list.length > 20) list.splice(0, list.length - 20)
      localStorage.setItem(CAMERA_BAD_KEY, JSON.stringify(list))
    }
  }
  const removeBadId = (id) => {
    const list = getBadIds().filter((x) => x !== id)
    localStorage.setItem(CAMERA_BAD_KEY, JSON.stringify(list))
  }

  // 选取最佳设备：优先已记住 > 白名单首个 > 列表第一个；排除黑名单
  const pickBestDevice = (videoDevices) => {
    const available = videoDevices.filter((d) => !getBadIds().includes(d.deviceId))
    if (available.length === 0) {
      // 全是黑名单设备，清掉黑名单兜底
      localStorage.removeItem(CAMERA_BAD_KEY)
      return videoDevices[0]
    }
    const saved = localStorage.getItem(CAMERA_DEVICE_KEY)
    const matched = available.find((d) => d.deviceId === saved)
    return matched || available[0]
  }

  // 枚举视频输入设备（需授权后 deviceId 才有效）
  const getVideoDevices = async () => {
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
        mediaDevices = await navigator.mediaDevices.enumerateDevices()
        const videoDevices = mediaDevices.filter(
          (device) => device.kind === 'videoinput' && device.deviceId
        )
        hasMultipleCameras.value = videoDevices.length > 1
        return videoDevices
      }
    } catch (error) {
      console.error('获取设备列表失败:', error)
    }
    return []
  }

  // 初始化：检测可用摄像头数量
  const initCameraDevices = async () => {
    await getVideoDevices()
  }

  // 切换摄像头状态
  const toggleCamera = async () => {
    if (isCameraActive.value) {
      stopCamera()
    } else {
      startCamera()
    }
  }

  // 启动摄像头
  const startCamera = async () => {
    if (isLoading.value) return

    // 重置状态
    errorMessage.value = ''
    isLoading.value = true

    // 清除之前的超时计时器
    if (timeoutTimer) clearTimeout(timeoutTimer)

    try {
      // 授权后可枚举真实设备列表：优先用上次选择的设备，其次第一个设备
      const videoDevices = await getVideoDevices()
      const target = pickBestDevice(videoDevices)

      let videoConstraints
      if (target) {
        // 按设备ID精确指定（PC多USB摄像头场景，facingMode 对USB设备无效）
        videoConstraints = {
          deviceId: { exact: target.deviceId },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      } else {
        // 无设备列表（未授权/非常规环境），按前后摄像头兜底
        videoConstraints = {
          facingMode: currentFacingMode.value,
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      }

      // 请求摄像头权限
      stream.value = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints
      })

      const activeId = stream.value.getVideoTracks()[0]?.getSettings?.().deviceId
      if (activeId) {
        // 注意：只有在用户后续"标记为不可用"时才加入黑名单，
        // 这里不主动加黑名单，避免误判
        localStorage.setItem(CAMERA_DEVICE_KEY, activeId)
      }

      // 检查视频轨道是否存在
      if (!stream.value.getVideoTracks().length) {
        throw new Error('未获取到有效的视频轨道')
      }

      // 设置视频源
      videoEl.value.srcObject = stream.value

      // 设置超时处理，增加到 15 秒
      timeoutTimer = setTimeout(() => {
        if (isLoading.value) {
          handleError(new Error('摄像头启动超时，请检查设备是否正常工作'))
        }
      }, 15000) // 15 秒超时

      // 监听视频播放事件
      const handlePlaying = () => {
        console.log('playing 事件触发')
        clearTimeout(timeoutTimer)
        isCameraActive.value = true
        isLoading.value = false
        emit('camera-status', true)
        // 播放开始后再做帧内容检测，确认不是黑屏
        checkBlackFrameAndFallback()
        videoEl.value.removeEventListener('playing', handlePlaying)
      }

      videoEl.value.addEventListener('playing', handlePlaying)

      // 监听视频元数据加载完成事件
      const handleLoadedMetadata = () => {
        console.log('视频元数据加载完成')
        // 尝试播放视频
        videoEl.value.play().catch((error) => {
          console.error('视频播放失败:', error)
          handleError(error)
        })
      }

      videoEl.value.addEventListener('loadedmetadata', handleLoadedMetadata)
    } catch (error) {
      clearTimeout(timeoutTimer)
      handleError(error)
    }
  }

  // 检测播放出来的帧是否为黑屏（采集卡空信号/接触不良常见表现）；连续 2 秒都是黑屏自动切换到下一个
  let blackFrameSamples = 0
  let blackFrameTimer = null
  const checkBlackFrameAndFallback = () => {
    const video = videoEl.value
    if (!video) return
    if (blackFrameTimer) clearInterval(blackFrameTimer)
    blackFrameSamples = 0
    blackFrameTimer = setInterval(() => {
      if (!video || !isCameraActive.value) {
        clearInterval(blackFrameTimer)
        blackFrameTimer = null
        return
      }
      try {
        const w = 64, h = 36
        const cv = canvas
        cv.width = w; cv.height = h
        const cx = cv.getContext('2d')
        cx.drawImage(video, 0, 0, w, h)
        const data = cx.getImageData(0, 0, w, h).data
        let sum = 0
        for (let i = 0; i < data.length; i += 4) {
          sum += data[i] + data[i + 1] + data[i + 2]
        }
        const avg = sum / (data.length / 4) / 3
        if (avg < 5) {
          blackFrameSamples++
          // 连续 6 次（≈3 秒）都几乎全黑，判定为坏摄像头
          if (blackFrameSamples >= 6) {
            clearInterval(blackFrameTimer)
            blackFrameTimer = null
            console.warn('当前摄像头画面为黑屏，自动标记为不可用并切换')
            const currentId =
              stream.value?.getVideoTracks?.()[0]?.getSettings?.().deviceId
            if (currentId) addBadId(currentId)
            // 自动切换到下一个
            switchCamera()
          }
        } else {
          blackFrameSamples = 0
        }
      } catch (e) {
        // 跨域截图异常等情况忽略
      }
    }, 500)
  }
  
  // 停止摄像头
  const stopCamera = () => {
    if (stream.value) {
      stream.value.getTracks().forEach(track => track.stop())
    }
    if (blackFrameTimer) {
      clearInterval(blackFrameTimer)
      blackFrameTimer = null
    }
    blackFrameSamples = 0
    isCameraActive.value = false
    stream.value = null
    isLoading.value = false
    emit('camera-status', false)
  }
  
  // 切换摄像头（按设备ID循环切换，兼容PC多个USB摄像头；facingMode 对USB设备无效；跳过黑名单设备）
  const switchCamera = async () => {
    if (!hasMultipleCameras.value || isLoading.value) return

    isLoading.value = true

    // 重新枚举设备，定位当前设备后切到下一个非黑名单设备
    const videoDevices = await getVideoDevices()
    if (videoDevices.length < 2) {
      isLoading.value = false
      return
    }
    const badIds = getBadIds()
    const available = videoDevices.filter((d) => !badIds.includes(d.deviceId))
    // 仅剩一个非黑名单设备 → 没有切换的意义；清掉黑名单重新走全部
    if (available.length <= 1) {
      localStorage.removeItem(CAMERA_BAD_KEY)
    }
    const pool = available.length > 1 ? available : videoDevices
    const currentId =
      stream.value?.getVideoTracks?.()[0]?.getSettings?.().deviceId ||
      localStorage.getItem(CAMERA_DEVICE_KEY)
    let index = pool.findIndex((d) => d.deviceId === currentId)
    index = (index + 1) % pool.length
    localStorage.setItem(CAMERA_DEVICE_KEY, pool[index].deviceId)

    // 清除黑屏检测定时器，避免上一个设备的检测干扰
    if (blackFrameTimer) {
      clearInterval(blackFrameTimer)
      blackFrameTimer = null
    }

    // 先停止当前流
    stopCamera()

    // 延迟启动以确保流已完全停止
    setTimeout(() => {
      startCamera()
    }, 500)
  }

  // 手动标记当前摄像头为不可用，自动切到下一个
  const markCurrentUnavailable = async () => {
    const currentId =
      stream.value?.getVideoTracks?.()[0]?.getSettings?.().deviceId
    if (!currentId) return
    addBadId(currentId)
    // 触发切换
    await switchCamera()
  }
  
  // 拍摄照片--仅预览，不触发上传接口
  const capturePhoto = () => {
    console.log('capturePhoto 方法被调用')
    if (!isCameraActive.value || isLoading.value || errorMessage.value) return
    
    try {
      const video = videoEl.value
      // 设置画布尺寸与视频一致
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      
      // 绘制当前视频帧到画布
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
      
      // 将画布内容转为图片URL
      const imageUrl = canvas.toDataURL('image/jpeg')
      previewImage.value = imageUrl
      
      // 触发照片拍摄成功事件
      emit('photo-captured', {
        url: imageUrl,
        width: canvas.width,
        height: canvas.height
      })
    } catch (error) {
      handleError(error)
    }
  }
  
  // 确认使用照片--触发上传接口
  const confirmPhoto = () => {
    if (previewImage.value) {
      emit('photo-confirmed', {
        url: previewImage.value,
        width: canvas.width,
        height: canvas.height
      })
    }
    // 添加关闭弹窗的逻辑
    resetPreview() // 重置预览状态
    emit('close-modal') // 通知父组件关闭弹窗
  }
  
  // 重置预览
  const resetPreview = () => {
    previewImage.value = ''
  }
  
  // 处理错误
  const handleError = (error) => {
    console.error('摄像头错误:', error)
    
    // 根据错误类型提供更具体的信息
    switch(error.name) {
      case 'NotAllowedError':
        errorMessage.value = '需要摄像头权限，请在浏览器设置中启用'
        break
      case 'NotFoundError':
        errorMessage.value = '未检测到可用摄像头'
        break
      case 'NotReadableError':
        errorMessage.value = '摄像头被占用，请关闭其他应用后重试'
        break
      case 'OverconstrainedError':
        errorMessage.value = '无法满足摄像头参数要求'
        break
      default:
        errorMessage.value = error.message || '摄像头启动失败，请重试'
    }
    
    // 更新状态
    isLoading.value = false
    isCameraActive.value = false
    emit('camera-error', error)
  }
  
  // 处理视频元素错误
  const handleVideoError = (e) => {
    console.error('视频播放错误:', e)
    handleError(new Error('视频流加载失败，请重试'))
  }
  
  // 重置错误并重试
  const resetErrorAndRetry = () => {
    errorMessage.value = ''
    startCamera()
  }
  
  // 组件挂载时初始化
  onMounted(() => {
    initCameraDevices()
    
    // 检查是否是HTTPS环境（localhost除外）
    if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost') {
      console.warn('摄像头访问在非HTTPS环境下可能受限，请考虑使用HTTPS部署')
    }
  })
  
  // 组件卸载时停止摄像头
  onUnmounted(() => {
    if (timeoutTimer) clearTimeout(timeoutTimer)
    if (isCameraActive.value) {
      stopCamera()
    }
  })
  
  // 暴露组件方法
  defineExpose({
    startCamera,
    stopCamera,
    capturePhoto,
    resetPreview,
    switchCamera
  })
  </script>
  
  <style lang="less" scoped>
  .camera-capture {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 400px;
    border-radius: 8px;
    overflow: hidden;
    box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
  }
  
  .video-container {
    flex: 1;
    position: relative;
    background: #000;
    overflow: hidden;
    
    video {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    
    .hidden {
      display: none;
    }
    
    .initial-state {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      color: #fff;
      padding: 20px;
      text-align: center;
    }
    
    .loading-state {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      color: #fff;
      
      .spinner {
        width: 40px;
        height: 40px;
        border: 4px solid rgba(255, 255, 255, 0.3);
        border-radius: 50%;
        border-top-color: #fff;
        animation: spin 1s ease-in-out infinite;
        margin-bottom: 16px;
      }
    }
    
    .error-state {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      color: #fff;
      padding: 20px;
      text-align: center;
      
      .error-icon {
        font-size: 48px;
        color: #ff4d4f;
        margin-bottom: 16px;
      }
      
      .error-message {
        margin-bottom: 20px;
        max-width: 80%;
        line-height: 1.5;
      }
    }
    
    .preview-overlay {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.9);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      
      .preview-image {
        max-width: 90%;
        max-height: 75%;
        object-fit: contain;
        border: 2px solid #fff;
        border-radius: 4px;
      }
      
      .preview-actions {
        margin-top: 20px;
        display: flex;
        gap: 16px;
      }
    }
  }
  
  .control-buttons {
    display: flex;
    align-items: center;
    justify-content: space-around;
    padding: 20px;
    background: #fff;
    
    .capture-btn {
      width: 70px;
      height: 70px;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
    }
  }
  
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
  </style>
  