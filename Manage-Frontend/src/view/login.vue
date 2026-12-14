<template>
  <div class="login-container">
    <header>有限空间安全监测系统</header>
    <img class="visual" src="@/assets/img/login/visual.png" alt="" srcset="">
    <div class="login-box">
      <img v-for="i in 4" :class="['badge-icon', 'badge' + i]" :key="i" src="@/assets/img/login/badge.png" alt="">
      <div class="login-title">登录系统</div>
      <a-form ref='formRef' :model="form" :rules="rules">
        <a-form-item field="loginName" :hide-label="true">
          <a-input v-model="form.loginName" size="large" placeholder="请输入用户名">
            <template #prefix>
              <img src="@/assets/img/login/user.png" alt="" srcset="">
            </template>
          </a-input>
        </a-form-item>
        <a-form-item field="passWord" :hide-label="true">
          <a-input-password v-model="form.passWord" size="large" placeholder="请输入密码" :allow-clear="true">
            <template #prefix>
              <img src="@/assets/img/login/unlock.png" alt="" srcset="">
            </template>
          </a-input-password>
        </a-form-item>
        <a-form-item :hide-label="true">
          <a-checkbox v-model="form.remember">记住账号</a-checkbox>
        </a-form-item>
      </a-form>
      <a-button class="login-btn" @click="handleSubmit">登录</a-button>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref, onMounted } from 'vue';
import { Message } from '@arco-design/web-vue';
import { login } from '@/api/user'
import { useUserStore } from '@/store/user'
import { useRouter, useRoute } from 'vue-router'
const userStore = useUserStore()
const router = useRouter()
const route = useRoute()
const formRef = ref();
const form = reactive({
  loginName: '',
  passWord: '',
  remember: false
});
const loading = ref(false);
const rules = {
  loginName: [{ required: true, message: '用户名不能为空' }],
  passWord: [{ required: true, message: '密码不能为空' }]
};
const handleSubmit = () => {
  formRef.value.validate((errors) => {
    if (errors) return;
    try {
      loading.value = true;
      const params = { loginName: form.loginName, passWord: form.passWord };
      login(params).then(res => {
        console.log(res)
        if (res.status) {
          userStore.setUserInfo(res.data)
          Message.success('登录成功');
          const redirectPath = route.query.redirect || '/'
          router.push(redirectPath)
        } else {
          Message.error(res.message || '登录失败');
        }
      })

      if (form.remember) {
        localStorage.rememberedLoginName = form.loginName;
        localStorage.rememberedPassword = form.passWord;
        localStorage.rememberedStatus = 'true';
      } else {
        localStorage.removeItem('rememberedLoginName');
        localStorage.removeItem('rememberedPassword');
        localStorage.removeItem('rememberedStatus');
      }
    } catch (error) {
      Message.error(error.message || '登录失败');
    } finally {
      loading.value = false;
    }
  })
}

onMounted(() => {
  if (route.query.ssoError) {
    Message.warning('统一身份认证未完成，请联系管理员确认账号授权。')
  }
  if (localStorage.rememberedStatus === 'true') {
    form.loginName = localStorage.rememberedLoginName || '';
    form.passWord = localStorage.rememberedPassword || '';
    form.remember = true;
    // 已记住账号密码则自动登录，直接进入主页
    if (form.loginName && form.passWord) {
      setTimeout(() => handleSubmit(), 300);
    }
  }
})
</script>

<style lang="less" scoped>
.login-container {
  width: 100%;
  height: 100%;
  background-image: url(@/assets/img/login/bg.png);
  background-size: 100% 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 15% 0 5%;
  position: relative;

  header {
    width: 100%;
    height: 100px;
    background-image: url(@/assets/img/board/header.png);
    background-size: 100% 100%;
    display: flex;
    justify-content: center;
    align-items: center;
    font-family: Alibaba;
    font-size: 34px;
    font-weight: bold;
    line-height: 48px;
    color: #E5F5FF;
    text-shadow: 0px 4px 10px #1168FF;
    letter-spacing: 2px;
    position: absolute;
    top: 0;
    left: 0;
  }

  .visual {
    width: 60%;
    height: 75%;
  }

  .login-box {
    width: 32%;
    height: 58%;
    background-image: url(@/assets/img/login/login-bg.png);
    background-size: 100% 100%;
    padding: 50px 60px 60px 60px;
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: center;

    .login-title {
      font-size: 30px;
      line-height: 43px;
      font-weight: bold;
      color: #fff;
    }

    .login-btn {
      width: 100%;
      height: 56px;
      background-image: url(@/assets/img/login/login-btn.png);
      background-size: 100% 100%;
      font-size: 20px;
      line-height: 29px;
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0;
      border-radius: 0;
      border: none;
      background-color: transparent;
    }

    .badge-icon {
      position: absolute;
      width: 15px;
      height: 15px;

      &.badge1 {
        top: 0;
        left: 0;
      }

      &.badge2 {
        top: 0;
        right: 0;
        transform: rotate(90deg);
      }

      &.badge3 {
        bottom: 0;
        left: 0;
        transform: rotate(270deg);
      }

      &.badge4 {
        bottom: 0;
        right: 0;
        transform: rotate(180deg);
      }
    }
  }
}

// ipad适配
@media (max-width: 1024px) {
  .login-container {
    padding: 0 5%;
  }

  .visual {
    width: 90% !important;
    height: auto !important;
    position: absolute;
    top: 50%;
    /* 垂直居中 */
    left: 50%;
    /* 水平居中 */
    transform: translate(-50%, -50%);
    opacity: 0.5;
  }

  .login-box {
    width: 100% !important;
    z-index: 2;
  }
}

:deep(.arco-input-wrapper) {
  padding: 13px 16px;
  border-radius: 4px;
  background: rgba(0, 102, 255, 0.09);
  border: 1px solid rgba(15, 155, 255, 0.5);

  .arco-input-prefix {
    padding-right: 14px;
    border-right: 1px solid rgba(216, 216, 216, 0.1);

    img {
      width: 20px;
      height: 20px;
    }
  }

  .arco-input {
    padding: 0 0 0 12px;
  }
}

:deep(.arco-checkbox) {
  .arco-checkbox-label {
    color: #fff;
    font-size: 16px;
    line-height: 22px;
  }

  .arco-checkbox-icon {
    width: 16px;
    height: 16px;
    background: rgba(72, 145, 255, 0.1);
    border: 1px solid rgba(15, 155, 255, 0.4);
  }
}
</style>
