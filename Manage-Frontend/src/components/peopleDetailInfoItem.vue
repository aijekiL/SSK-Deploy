<template>
  <div class="people-detail-info-item">
    <span>{{ label }}：</span>
    <div>
      <template v-if="label === '网络信号强度'">
        <!-- 网络信号强度指示条 -->
        <div class="signal-box">
          <span class="signal-bars">
            <span v-for="n in 5" :key="n" class="signal-bar" :class="{
              'active': n <= value,
              'weak': value <= 2,
              'medium': value === 3,
              'strong': value >= 4
            }"></span>
          </span>
        </div>
      </template>
      <template v-else-if="label === '设备状态'">
        <a-tag :color="value.includes('在线') ? '#00b42a' : '#f53f3f'">
          {{ value }}
        </a-tag>
      </template>
      <template v-else>
        {{ value }}
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
const props = defineProps({
  label: {
    type: String,
    default: ''
  },
  value: {
    type: [String, Number],
    default: ''
  }
})
</script>

<style lang="less" scoped>
.people-detail-info-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 16px;
  line-height: 23px;
  color: #fff;
}
</style>