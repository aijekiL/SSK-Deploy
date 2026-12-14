import axios from "axios";
import { Message } from '@arco-design/web-vue';
import useStore from '@/store'
const _Authorization = 'Authorization'
import router from '@/router'
function getToken () {
  const { userStore } = useStore()
  return userStore.getToken
}
axios.defaults.baseURL = window.config.projectUrl
axios.defaults.timeout = 50000
/*
  url
  params请求后台的参数,如：{name:123,values:['a','b','c']}
  loading是否显示遮罩层,可以传入true.false.及提示文本
  config配置信息,如{timeout:3000,headers:{token:123}}
*/
function post (url, params, config) {
  let token = getToken()
  if (token) {
    axios.defaults.headers[_Authorization] = token
  }
  console.log(axios.defaults.baseURL,url)
  return new Promise((resolve, reject) => {
    axios
      .post(url, params, config)
      .then((response) => {
        console.log(response)
        resolve(response)
      },
        (err) => {
          console.log(err)
          reject(err && err.data && err.data.message ? err.data.message : '服务器处理异常')
        }
      )
      .catch((error) => {
        reject(error)
      })
  })
}

//=true异步请求时会显示遮罩层,=字符串，异步请求时遮罩层显示当前字符串
function get (url, config) {
  let token = getToken()
  if (token) {
    axios.defaults.headers[_Authorization] = token
  }
  return new Promise((resolve, reject) => {
    axios
      .get(url, config)
      .then(
        (response) => {
          resolve(response)
        },
        (err) => {
          reject(err)
        }
      )
      .catch((error) => {
        reject(error)
      })
  })
}
// 设备请求
function deviceGet (url, config) {
  delete axios.defaults.headers.Authorization
  axios.defaults.headers[_Authorization] = 'X5k2B9n6P8m7Z1q4'

  return new Promise((resolve, reject) => {
    axios
      .get(url, config)
      .then(
        (response) => {
          resolve(response)
        },
        (err) => {
          reject(err)
        }
      )
      .catch((error) => {
        reject(error)
      })
  })
}


axios.interceptors.request.use(
  (config) => {
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)
// axios.interceptors.request.use(
//   config => {
//     let token = localStorage.getItem('token')
//     const whiteList = ['/login'];
//     if (!whiteList.includes(config.url)) {
//       config.headers.Authorization = token
//     }
//     return config;
//   },
//   error => {
//     Promise.reject(error);
//   }
// );


axios.interceptors.response.use(
  res => {
    return res.data;
  },
  error => {
    if (error && error.response) {
      const status = error.response.status
      const options = {
        400: '请求错误',
        401: '未授权，请重新登录',
        403: '拒绝访问',
        404: '请求错误，未找到相应的资源',
        408: '请求超时',
        500: '服务器内部错误',
        501: '网络未实现',
        502: '网络错误',
        503: '服务不可用',
        504: '网络超时',
        505: 'HTTP版本不支持该请求'
      }
      Message.warning({
        content: options[status] || '请求失败',
        duration: 5 * 1000
      })
      console.log(status)
      if (status == 401) {
        router.push('/login')
        const { userStore } = useStore()
        userStore.clearUserInfo();
      }
    } else {
      if (JSON.stringify(error).includes("timeout")) {
        Message.error("服务器响应超时，请刷新页面");
      }
    }
    return Promise.reject(error);
  }
);
// 4.导出 axios 实例
export default { post, get, deviceGet }

