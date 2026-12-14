import { computed, ref } from 'vue'
import { Message } from '@arco-design/web-vue'
import { bindLocationTag, getLocationTags, unbindLocationTag } from '@/api/device'

export function useLocationTags() {
  const tags = ref([])
  const loading = ref(false)
  const failed = ref(false)
  const saving = ref(false)
  const visible = ref(false)
  const device = ref(null)
  const selection = ref('')
  const available = computed(() => tags.value.filter(tag => !tag.deviceGuid))
  const byDevice = computed(() => new Map(tags.value.filter(tag => tag.deviceGuid)
    .map(tag => [tag.deviceGuid, tag.tagId])))
  const current = computed(() => byDevice.value.get(device.value?.deviceId))
  let version = 0

  async function refresh() {
    const token = ++version
    loading.value = true
    selection.value = ''
    try {
      const res = await getLocationTags()
      if (token !== version) return
      if (!res.status) throw new Error(res.message)
      tags.value = res.data || []
      failed.value = false
    } catch (error) {
      if (token !== version) return
      failed.value = true
      Message.error(error.message || '定位标签加载失败')
    } finally {
      if (token === version) loading.value = false
    }
  }

  function open(record) {
    device.value = record
    visible.value = true
    refresh()
  }

  async function submit() {
    const tagId = current.value || selection.value
    if (loading.value || failed.value || saving.value || !tagId || !device.value?.deviceId) return
    const action = current.value ? unbindLocationTag : bindLocationTag
    saving.value = true
    try {
      const res = await action({ tagId, deviceGuid: device.value.deviceId })
      if (!res.status) throw new Error(res.message)
      Message.success(res.message)
      visible.value = false
    } catch (error) {
      Message.error(error.message || '标签操作失败，请重试')
    } finally {
      await refresh()
      saving.value = false
    }
  }

  return { loading, failed, saving, visible, device, selection, available, byDevice, current, refresh, open, submit }
}
