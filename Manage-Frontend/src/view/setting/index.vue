<template>
  <div class="page-setting">
    <header>
      <span class="title" @click="handleBack">
        <img src="@/assets/img/logo.png" alt="" width="25" >
        有限空间安全监测系统
        </span>
    </header>
    <main class="page-setting-body">
      <div class="menu-box">
        <a-menu v-model:selected-keys="selectedKeys" v-model:open-keys="openKeys" auto-open auto-open-selected
          @menuItemClick="onClickMenuItem">
          <template #expand-icon-down>
            <img src="@/assets/img/setting/up.png" width="16" height="16" alt="" srcset="">
          </template>
          <a-sub-menu key="0">
            <template #icon>
              <img src="@/assets/img/setting/user-group.png" width="24" height="24" alt="" srcset="">
            </template>
            <template #title>人员登记</template>
            <a-menu-item key="/peopleInfoManage">人员信息台账</a-menu-item>
            <a-menu-item key="/deviceManage">设备信息台账</a-menu-item>
            <!-- <a-menu-item key="/personInformationRegistration">人员信息登记</a-menu-item> -->
          </a-sub-menu>
          <a-sub-menu key="1">
            <template #icon>
              <img src="@/assets/img/setting/user.png" width="24" height="24" alt="" srcset="">
            </template>
            <template #title>视频回放</template>
            <a-menu-item key="/videoPlayback">录像查询</a-menu-item>
          </a-sub-menu>
        </a-menu>
      </div>
      <div class="content-box">
        <router-view></router-view>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, watch, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
const router = useRouter()
const route = useRoute()
const openKeys = ref(['0'])
const selectedKeys = ref([])
const updateSelectedKeys = () => {
  const currentPath = route.path
  selectedKeys.value = [currentPath]
}

onMounted(() => {
  // 页面加载时根据当前路由设置选中状态
  updateSelectedKeys()
})

// 监听路由变化
watch(() => route.path, (newPath) => {
  updateSelectedKeys()
})
const onClickMenuItem = (key) => {
  selectedKeys.value = [key]
  router.push(key)
}
const handleBack = () => {
  router.push('/')
}
</script>

<style lang="less" scoped>
.page-setting {
  width: 100%;
  height: 100%;
  background-image: url(@/assets/img/board/background.png);
  background-size: 100% 100%;
  display: flex;
  flex-direction: column;

  header {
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
      color: #E5F5FF;
      text-shadow: 0px 4px 10px #1168FF;
      letter-spacing: 2px;
      cursor: pointer;
      display: flex;  // 将元素设置为弹性布局
      align-items: center;  // 使子元素垂直居中
      gap: 10px;  // 设置图片和文字之间的间距
    }
  }

  .page-setting-body {
    flex: 1;
    overflow: hidden;
    display: flex;
    gap: 20px;
    padding: 20px;

    .menu-box {
      width: 295px;
      height: 100%;
      background-image: url(@/assets/img/setting/menu-bg.png);
      background-size: 100% 100%;
    }

    .content-box {
      flex: 1;
      overflow: hidden;
    }
  }
}

:deep(.arco-menu) {
  background-color: transparent;

  .arco-menu-inner {
    padding: 60px 20px 0 20px;
  }

  .arco-menu-title {
    color: #fff;
    font-size: 16px;
    line-height: 30px;
    padding-left: 26px;
  }



  .arco-menu-inline-header {
    background-color: transparent;
    margin-bottom: 12px;

    &:hover {
      background-color: transparent;
    }

    .arco-menu-icon {
      margin-right: 0;
    }
  }

  .arco-menu-item {
    background-color: transparent;
    font-size: 16px;
    line-height: 30px;
    padding: 12px 0;
    padding-left: 50px;

    &.arco-menu-selected {
      width: 100%;
      color: #fff;
      background-image: url(@/assets/img/setting/selected.png);
      background-size: 100% 100%;

      &:hover {
        background-color: transparent;
      }
    }
  }

  .arco-menu-item-inner {
    color: rgba(255, 255, 255, 0.8);
  }
}
</style>