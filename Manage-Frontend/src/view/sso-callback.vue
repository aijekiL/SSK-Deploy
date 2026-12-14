<template>
  <div class="sso-callback">正在完成统一身份认证...</div>
</template>

<script setup>
import { onMounted } from 'vue'
import { Message } from '@arco-design/web-vue'
import { useRoute, useRouter } from 'vue-router'
import { exchangeSsoCode } from '@/api/user'
import { useUserStore } from '@/store/user'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

onMounted(async () => {
  const code = typeof route.query.code === 'string' ? route.query.code : ''
  if (!code) {
    await router.replace({ path: '/login', query: { ssoError: 'missing_code' } })
    return
  }

  try {
    const response = await exchangeSsoCode(code)
    if (!response.status || !response.data?.token) {
      throw new Error(response.message || '统一身份认证未完成')
    }

    userStore.setUserInfo(response.data)
    await router.replace(response.data.redirect || '/board')
  } catch (error) {
    userStore.clearUserInfo()
    Message.error(error?.message || '统一身份认证失败')
    await router.replace({ path: '/login', query: { ssoError: 'exchange_failed' } })
  }
})
</script>

<style scoped>
.sso-callback {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #4e5d78;
  font-size: 16px;
}
</style>
