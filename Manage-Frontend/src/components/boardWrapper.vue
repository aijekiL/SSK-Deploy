<template>
  <div class="board-wrapper" :style="{ height: height }">
    <div class="board-wrapper-header" :style="{ backgroundImage: `url(${headerBg})` }">{{ title }}
      <slot name="title"></slot>
    </div>
    <div class="board-wrapper-content" :style="{ backgroundImage: `url(${contentBg})` }">
      <slot></slot>
    </div>
  </div>
</template>

<script setup>
import smallHeaderBg from '@/assets/img/board/small-header-bg.png'
import smallContentBg from '@/assets/img/board/small-content-bg.png'
const props = defineProps({
  title: {
    type: String,
    default: ''
  },
  height: {
    type: String,
    default: ''
  },
  headerBg: {
    type: String,
    default: smallHeaderBg
  },
  contentBg: {
    type: String,
    default: smallContentBg
  },

})

</script>

<style lang="less" scoped>
.board-wrapper {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 6px;

  .board-wrapper-header {
    width: 100%;
    height: 45px;
    background-size: 100% 100%;
    font-family: Source Han Sans;
    font-size: 22px;
    font-weight: bold;
    line-height: 32px;
    padding-left: 36px;
    color: #fff;
    display: flex;
    align-items: center;
  }

  .board-wrapper-content {
    flex: 1;
    overflow: hidden;
    width: 100%;
    background-size: 100% 100%;
    display: flex;
    flex-direction: column;
  }
}
</style>