<template>
  <div class="login-container">
    <a-form :model="form" :rules="rules" @submit="handleSubmit">
      <a-form-item field="loginName" :hide-label="true">
        <a-input v-model="form.loginName" size="large" placeholder="请输入用户名">
          <template #prefix>
            <icon-user />
          </template>
        </a-input>
      </a-form-item>

      <a-form-item field="passWord" :hide-label="true">
        <a-input-password v-model="form.passWord" size="large" placeholder="请输入密码" :allow-clear="true">
          <template #prefix>
            <icon-lock />
          </template>
        </a-input-password>
      </a-form-item>

      <a-form-item :hide-label="true">
        <a-checkbox v-model="form.remember">记住密码</a-checkbox>
      </a-form-item>

      <a-form-item :hide-label="true">
        <a-button type="primary" html-type="submit" size="large" long :loading="loading" class="login-btn">
          登录
        </a-button>
      </a-form-item>
    </a-form>
  </div>
</template>

<script setup>
import { reactive, ref, onMounted } from 'vue';
import { Message } from '@arco-design/web-vue';
import { IconUser, IconLock } from '@arco-design/web-vue/es/icon';
import { login } from '@/api/user'
import { useUserStore } from '@/store/user'
const userStore = useUserStore()
const emit = defineEmits(['loginSubmit'])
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

const handleSubmit = async ({ values, errors }) => {
  if (errors) return;
  console.log('values:', values, '\nerrors:', errors);

  try {
    loading.value = true;
    const params = { loginName: values.loginName, passWord: values.passWord };
    login(params).then(res => {
      console.log(res)
      if (res.status) {
        userStore.setUserInfo(res.data)
        Message.success('登录成功');
        emit('loginSubmit')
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
};
onMounted(() => {
  if (localStorage.rememberedStatus === 'true') {
    form.loginName = localStorage.rememberedLoginName || '';
    form.passWord = localStorage.rememberedPassword || '';
    form.remember = true;
  }
})
</script>

<style lang="less" scoped>
.login-container {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100%;
}

.login-form {
  width: 400px;
  padding: 30px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.08);
}


:deep(.arco-input-prefix) {
  color: rgba(255, 255, 255, 0.6);
  margin-right: 10px;
}

:deep(.arco-checkbox) {
  color: rgba(255, 255, 255, 0.8);

  &-checked {
    .arco-checkbox-icon {
      background-color: #0256FF;
      border-color: #0256FF;
    }
  }
}

.login-btn {
  background: #0256FF;
  border: none;
  font-weight: 500;
  letter-spacing: 1px;
  transition: all 0.3s;

  &:hover {
    background: #0046d4;
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(2, 86, 255, 0.4);
  }
}
</style>