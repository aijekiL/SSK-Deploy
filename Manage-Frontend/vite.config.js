import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'path'
import { createSvgIconsPlugin } from "vite-plugin-svg-icons"
function resolve (dir) {
  return path.join(__dirname, '.', dir)
}
export default defineConfig({
  build: {
    outDir: 'wwwroot',
    sourcemapIgnoreList: (relativeSourcePath) => {
      // 忽略 ZLMRTCClient.js 的 source map 错误
      return relativeSourcePath.includes('ZLMRTCClient.js');
    }
  },
  plugins: [
    vue(),
    createSvgIconsPlugin({
      // 指定需要缓存的图标文件夹
      iconDirs: [path.resolve(process.cwd(), "src/assets/svg/")],
      // 指定symbolId格式
      symbolId: "icon-svg-[name]"
    })
  ],
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:9991',
        changeOrigin: true,
        ws: true,
        rewrite: (path) => path.replace(/^\/api/, '/api')
      },
      '/caps': {
        target: 'http://localhost:5010',
        changeOrigin: true,
        ws: true
      },
      '/system': {
        target: 'http://localhost:5010',
        changeOrigin: true,
        ws: true
      },
      '/websocket': {
        target: 'http://localhost:5010',
        changeOrigin: true,
        ws: true
      },
      '/zlm': {
        target: 'http://localhost:8081',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/zlm/, '')
      }
    },
    // https: {
    //   key: 'keys/localhost+1-key.pem',
    //   cert: 'keys/localhost+1.pem',
    // }
  },
  resolve: {
    alias: {
      '@': resolve('src'),
      'static': resolve('public/static'),
    },
    // 忽略后缀名的配置选项, 添加 .vue 选项时要记得原本默认的选项也要手动写入
    extensions: ['.mjs', '.js', '.ts', '.jsx', '.tsx', '.json', '.vue'],
  },

})
