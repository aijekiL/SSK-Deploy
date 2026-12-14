import { defineStore } from 'pinia'
const keys = { USER: 'user' }

export const useUserStore = defineStore('user', {
  state: () => {
    return {
      userInfo: null,
    }
  },
  getters: {
    getUserInfo (state) {
      if (state.userInfo) return state.userInfo
      let userInfo = localStorage.getItem(keys.USER)
      if (userInfo) {
        state.userInfo = JSON.parse(userInfo)
        return state.userInfo
      }
      return undefined
    },
    getUserName (state) {
      if (state.userInfo) {
        return state.userInfo.userName
      }
      return undefined
    },
    getToken (state) {
      if (state.userInfo) {
        return 'Bearer ' + state.userInfo.token
      }
      return ''
    },
    isLogin () {
      console.log('isLogin', this.getUserInfo)
      return !!this.getUserInfo
    }
  },
  actions: {
    setUserInfo (userInfo) {
      console.log(userInfo)
      this.userInfo = userInfo
      localStorage.setItem(keys.USER, JSON.stringify(userInfo))
    },
    clearUserInfo () {
      this.userInfo = null
      localStorage.removeItem(keys.USER)
    },
  }
})

export default useUserStore
