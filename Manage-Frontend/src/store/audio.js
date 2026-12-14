import { reactive } from 'vue'

export const audioStore = reactive({
  activeDeviceId: null,
  activeCallDeviceId: null,
  eventBus: new EventTarget(),

  setActiveDevice (deviceId) {
    this.activeDeviceId = deviceId
    this.activeCallDeviceId = deviceId
    return true
  }
})
