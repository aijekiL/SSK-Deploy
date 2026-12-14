export default class Socket {
  constructor(url, options = {}) {
    // 配置参数
    this.url = url
    this.reconnectLimit = options.reconnectLimit || 5  // 重连次数限制
    this.reconnectInterval = options.reconnectInterval || 5000  // 重连间隔
    this.heartbeatInterval = options.heartbeatInterval || 30000  // 心跳间隔
    this.initialMessage = options.initialMessage
    // 内部状态
    this.socket = null
    this.reconnectCount = 0
    this.heartbeatTimer = null
    this.reconnectTimer = null
    this.isManualClose = false  // 是否主动关闭

    // 事件回调
    this.onMessage = options.onMessage || (() => { })
    this.onOpen = options.onOpen || (() => { })
    this.onClose = options.onClose || (() => { })
    this.onError = options.onError || (() => { })
    this.headers = options.headers || {}
    this.connect()
  }

  // 建立连接
  connect () {
    // 创建带headers的URL
    const urlWithParams = new URL(this.url);
    Object.entries(this.headers).forEach(([key, value]) => {
      urlWithParams.searchParams.append(key, value);
    });

    // 使用带参数的URL建立连接
    this.socket = new WebSocket(urlWithParams.toString());

    // 绑定事件
    this.socket.onopen = (e) => {
      this.reconnectCount = 0  // 重置重连计数器
      this.startHeartbeat()
      if (this.initialMessage) {
        this.send(this.initialMessage)
      }
      this.onOpen(e)
    }

    this.socket.onmessage = (e) => {
      this.onMessage(e)
      this.resetHeartbeat()
    }

    this.socket.onclose = (e) => {
      this.clearHeartbeat()
      if (!this.isManualClose) this.reconnect()
      this.onClose(e)
    }

    this.socket.onerror = (e) => {
      this.socket.close()
      this.onError(e)
    }
  }

  // 发送消息
  send (data) {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(data))
    }
  }

  // 心跳机制
  startHeartbeat () {
    this.heartbeatTimer = setInterval(() => {
      this.send({ type: 'ping' })
    }, this.heartbeatInterval)
  }

  resetHeartbeat () {
    this.clearHeartbeat()
    this.startHeartbeat()
  }

  clearHeartbeat () {
    clearInterval(this.heartbeatTimer)
    this.heartbeatTimer = null
  }

  // 重连机制
  reconnect () {
    if (this.reconnectCount >= this.reconnectLimit) {
      console.warn(`Reconnect failed after ${this.reconnectLimit} attempts`)
      return
    }

    this.reconnectTimer = setTimeout(() => {
      this.reconnectCount++
      console.log(`Reconnecting... Attempt ${this.reconnectCount}`)
      this.connect()
    }, this.reconnectInterval)
  }

  // 关闭连接
  close () {
    this.isManualClose = true
    this.clearHeartbeat()
    clearTimeout(this.reconnectTimer)
    if (this.socket) {
      this.socket.close()
    }
  }
}

// 使用示例
// const ws = new Socket('ws://your-websocket-url', {
//   onMessage: (e) => {
//     console.log('Received:', JSON.parse(e.data))
//   },
//   onOpen: () => console.log('Connected'),
//   onClose: () => console.log('Disconnected')
// })