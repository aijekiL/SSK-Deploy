import { createRouter, createWebHashHistory } from 'vue-router'
import { useUserStore } from '@/store/user'
const routes = [
  {
    path: '/',
    redirect: '/board'
  },
  {
    path: '/board',
    component: () => import('@/view/board.vue')
  },
  {
    path: '/ipadBoard',
    component: () => import('@/view/board-ipad.vue')
  },
  {
    path: '/ledgerWindow',
    meta: {
      title: '作业台账'
    },
    component: () => import('@/view/ledgerWindow.vue')
  },
  {
    path: '/login',
    component: () => import('@/view/login.vue')
  },
  {
    path: '/sso/callback',
    meta: {
      public: true
    },
    component: () => import('@/view/sso-callback.vue')
  },
  {
    path: '/setting',
    component: () => import('@/view/setting/index.vue'),
    redirect: '/peopleInfoManage',
    children: [
      {
        path: '/peopleInfoManage',
        meta: {
          title: '人员信息台账'
        },
        component: () => import('@/view/setting/peopleInfoManage.vue')
      },
      {
        path: '/deviceManage',
        meta: {
          title: '设备信息台账'
        },
        component: () => import('@/view/setting/deviceManage.vue')
      },
      {
        path: '/videoPlayback',
        meta: {
          title: '视频回放'
        },
        component: () => import('@/view/setting/videoPlayback.vue')
      },
    ]
  }
]
const router = createRouter({
  history: createWebHashHistory(),
  routes
})
router.beforeEach((to, from, next) => {
  const userStore = useUserStore()

  // 设置标题
  if (to.meta.title) {
    document.title = '有限空间安全监测系统-' + to.meta.title
  }
  // 检查认证状态
  if (to.meta.public === true) {
    next()
  } else if (to.path !== '/login' && !userStore.isLogin && !to.query.token) {
    // 未认证且目标不是登录页时重定向到登录页
    console.log('无登录信息', from, to)
    next({
      path: '/login',
      query: { redirect: to.fullPath }
    })
  } else if (to.path === '/login' && userStore.isLogin) {
    console.log('有登录信息', from, to)
    // 已认证却访问登录页时重定向到首页
    next({
      path: from.fullPath
    })
  } else {
    // 正常放行
    next()
  }
})

// 导出路由
export default router
