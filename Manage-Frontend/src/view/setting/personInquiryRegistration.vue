<template>
  <div class="page-person-inquiry">
    <header>人员查询</header>
    <main>
      <div class="query-box">
        <span>查询内容</span>
        <a-select v-model="selectedQuery" placeholder="请选择">
          <a-option v-for="item in ['身份证', '手机号', '姓名']" :key="item">{{ item }}</a-option>
        </a-select>
        <a-input v-model="identity" allow-clear :placeholder="'请填写' + selectedQuery"></a-input>
        <div class="query-btn">查询</div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref } from 'vue'
const selectedQuery = ref('身份证')
const identity = ref('')
</script>


<style lang="less" scoped>
.page-person-inquiry {
  width: 100%;
  height: 100%;
  background: rgba(13, 30, 76, 0.3);
  border: 1px solid rgba(48, 106, 206, 0.5);
  border-radius: 12px;
  padding: 30px;
  display: flex;
  flex-direction: column;

  header {
    line-height: 32px;
    font-size: 22px;
    color: #fff;
    margin-bottom: 30px;
  }

  main {
    flex: 1;
    overflow: hidden;

    .query-box {
      display: flex;
      align-items: center;
      gap: 16px;
      font-size: 14px;
      line-height: 20px;
      color: #fff;

      .query-btn {
        padding: 6px 36px;
        background: #1A52EB;
        border-radius: 4px;
        cursor: pointer;

        &:hover {
          background: #2E7DFF;
        }
      }

      :deep(.arco-select) {
        width: 110px;
        color: #fff;
        background-color: transparent;
        border: 1px solid rgba(255, 255, 255, 0.2);
      }

      :deep(.arco-input-wrapper) {
        width: 220px;
        color: #fff;
        background-color: transparent;
        border: 1px solid rgba(255, 255, 255, 0.2);
        margin-right: 4px;
      }
    }
  }
}
</style>