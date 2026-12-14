// Keep location expiry independent of uploads from other data groups.
function validTime (value) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
}

function validateLocationSnapshot (result) {
  const data = result?.data
  if (result?.status !== true || !data || !Array.isArray(data.list) ||
      typeof data.enabled !== 'boolean' || !Number.isInteger(data.ttlSeconds) ||
      data.ttlSeconds < 1 || data.ttlSeconds > 86400 || !validTime(data.snapshotAt)) {
    throw new Error('LocationLatest 快照格式无效')
  }
  const tags = new Set()
  for (const item of data.list) {
    if (!item || typeof item.tagId !== 'string' || !/^\d{8}$/.test(item.tagId) || tags.has(item.tagId) ||
        !['UWB', 'GNSS', 'BLE'].includes(item.type) || item.unit !== 'cm' ||
        !Number.isInteger(item.floor) || item.floor < 0 || item.floor > 65535 ||
        ![item.x, item.y, item.z].every(Number.isFinite) ||
        !validTime(item.receivedAt) || !validTime(item.expiresAt) ||
        Math.abs(Date.parse(item.expiresAt) - Date.parse(item.receivedAt) - data.ttlSeconds * 1000) > 1) {
      throw new Error('LocationLatest 标签坐标或有效期无效')
    }
    tags.add(item.tagId)
  }
}

function cloudLocationSnapshot (result, now = Date.now()) {
  validateLocationSnapshot(result)
  const data = result.data
  return {
    ...result,
    data: {
      ...data,
      isStale: now >= Date.parse(data.snapshotAt) + data.ttlSeconds * 1000,
      list: data.list.map(item => ({ ...item, isExpired: !data.enabled || now >= Date.parse(item.expiresAt) }))
    }
  }
}

module.exports = { validateLocationSnapshot, cloudLocationSnapshot }
