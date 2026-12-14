<template>
  <div class="people-detail-gas" v-if="peopleData.isExitGas && (peopleData.device1 && peopleData.device1 !== '未绑定')">
    <div class="people-detail-gas-title">气体监测信息</div>
    <div class="gas-list" v-if="peopleData.videoStatus == '在线'">
      <div class="gas-item" v-for="(e, i) in peopleData.gasList" :key="i">
        <span>{{ e.name }}</span>
        <span :style="{ color: e.status == '正常' ? '#12FF1E' : '#ff4d4f' }">{{ e.value }}{{ e.unit || 'ppm' }}</span>
      </div>
    </div>
    <a-empty description="设备未上线" style="margin: auto;" v-else />
  </div>
</template>

<script setup>
const props = defineProps({
  peopleData: {
    type: Object,
    default: () => { }
  },
})
</script>

<style lang="less" scoped>
.people-detail-gas {
  width: 100%;
  background: #082B66;
  border-radius: 8px;
  padding: 20px 30px;
  margin-top: 20px;

  .people-detail-gas-title {
    font-size: 18px;
    line-height: 26px;
    color: #fff;
    margin-bottom: 20px;
  }

  .gas-list {
    width: 100%;
    display: flex;
    justify-content: space-between;

    .gas-item {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 16px;
      line-height: 23px;
      color: #fff;
    }
  }
}
</style>