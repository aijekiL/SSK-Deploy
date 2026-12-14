<template>
  <div class="page-person-registration">
    <div class='step-box'>
      <div class="step-item" v-for="(item, index) in stepList" :key="item" @click="handleChangeStep(index)">
        <div :class="current == index ? 'active' : ''" class="step-index">{{ index + 1 }}</div>
        <div class="step-text">{{ item }}</div>
        <div class="step-line" v-show="index < 3"></div>
      </div>
    </div>
    <main>
      <div class="title">
        <span>{{ stepList[current] }}</span>
        <div v-show="current == 0">人脸识别</div>
        <div v-show="current == 0">
          <img src="@/assets/img/setting/scan.png" alt="">
          智能安全帽绑定
        </div>
      </div>
      <div class="main-body">

      </div>

    </main>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { Message } from '@arco-design/web-vue';
const stepList = ['人员信息', '工器具', '交底情况', '入场']
const current = ref(0)
const realStep = ref(0)
const handleChangeStep = (index) => {
  console.log(realStep.value)
  if (realStep.value < index || !realStep.value) {
    return Message.warning('还未到达该步骤')
  }
  current.value = index
}
</script>


<style lang="less" scoped>
.page-person-registration {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 20px;

  .step-box {
    width: 100%;
    padding: 30px 50px;
    border-radius: 12px;
    background: #0D1E4C;
    display: flex;
    align-items: center;
    gap: 30px;

    .step-item {
      display: flex;
      align-items: center;
      color: #fff;
      gap: 20px;

      .step-index {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(168, 168, 168, 0.5);

        &.active {
          background: #0B44E1;
          cursor: pointer;
        }
      }

      .step-text {
        font-size: 16px;
        line-height: 24px;
      }

      .step-line {
        width: 184px;
        height: 1px;
        background: rgba(255, 255, 255, 0.3);
      }
    }
  }

  main {
    flex: 1;
    overflow: hidden;
    background: rgba(13, 30, 76, 0.3);
    border: 1px solid rgba(48, 106, 206, 0.5);
    border-radius: 12px;
    padding: 30px;
    display: flex;
    flex-direction: column;
    gap: 30px;

    .title {
      display: flex;
      align-items: center;

      span {
        font-size: 22px;
        line-height: 32px;
        color: #fff;
        margin-right: 18px;
      }

      div {
        padding: 6px 16px;
        border-radius: 4px;
        background: #103999;
        display: flex;
        align-items: center;
        gap: 8px;
        color: #33FFF1;
        margin-right: 15px;
        cursor: pointer;

        img {
          width: 16px;
          height: 16px;
        }
      }
    }
  }
}
</style>