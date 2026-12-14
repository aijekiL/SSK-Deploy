
import userStore from './user'

// 统一导出useStore方法
export default function useStore() {
  return {
    userStore: userStore()
  }
}
