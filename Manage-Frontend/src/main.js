import { createApp } from 'vue'
import '@/assets/style/common.less'
import App from './App.vue'
import router from './router/index.js'
import ArcoVue from '@arco-design/web-vue';
import '@arco-design/web-vue/dist/arco.css';
import ArcoVueIcon from '@arco-design/web-vue/es/icon';
import "virtual:svg-icons-register"
import pinia from '@/store/pinia.js'
const app = createApp(App)

app.use(router)
  .use(ArcoVue)
  .use(ArcoVueIcon)
  .use(pinia)
app.mount('#app')