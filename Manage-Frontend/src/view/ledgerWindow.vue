<template>
  <div class="ledger-window">
    <header>
      <span class="title">
        <img src="@/assets/img/logo.png" alt="" width="25" />
        有限空间安全监测系统 · 作业台账{{ typeLabel ? ' · ' + typeLabel : '' }}
      </span>
    </header>
    <main class="ledger-body">
      <workLedger :projectId="projectId" :type="ledgerType"></workLedger>
    </main>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRoute } from 'vue-router'
import workLedger from '@/components/workLedger.vue'

const route = useRoute()
const projectId = ref(String(route.query.projectId || ''))
const ledgerType = ref(String(route.query.type || 'all'))
const typeLabel = computed(() => ({
  entry: '进出登记表',
  gas: '气体监测记录表',
  alarm: '告警记录表',
  all: ''
})[ledgerType.value] || '')
</script>

<style lang="less" scoped>
.ledger-window {
  width: 100%;
  height: 100vh;
  background-image: url(@/assets/img/board/background.png);
  background-size: 100% 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  header {
    flex: none;
    width: 100%;
    height: 108px;
    background-image: url(@/assets/img/setting/header.png);
    background-size: 100% 100%;
    padding: 20px 0 0 50px;

    .title {
      font-family: Alibaba;
      font-size: 30px;
      font-weight: bold;
      line-height: 42px;
      color: #e5f5ff;
      text-shadow: 0px 4px 10px #1168ff;
      letter-spacing: 2px;
      display: flex;
      align-items: center;
      gap: 10px;
    }
  }

  .ledger-body {
    flex: 1;
    overflow: auto;
    padding: 20px;
  }
}
</style>
