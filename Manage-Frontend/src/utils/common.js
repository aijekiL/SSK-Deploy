import * as XLSX from "xlsx"
import { Message } from '@arco-design/web-vue';
import { h } from 'vue'


// 表格dom转excel
export function downloadExcel (tableDom, fileName) {
  const tableElement = tableDom
  const ws = XLSX.utils.table_to_sheet(tableElement)
  // 创建工作簿并添加工作表
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1')
  // 生成Excel文件并导出
  XLSX.writeFile(wb, fileName + '.xlsx')
}

// 常规数据转excel
export function downloadExcelByData (data, fileName) {
  if (data.length === 0) {
    Message.warning('暂无数据导出')
    return
  }
  const Header = [Object.keys(data[0])]
  // 将JS数据数组转换为工作表。
  const headerWs = XLSX.utils.aoa_to_sheet(Header)
  const ws = XLSX.utils.sheet_add_json(headerWs, data, { skipHeader: true, origin: "A2" })
  /* 新建空的工作表 */
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, "Sheet1")

  /* 生成xlsx文件 */
  XLSX.writeFile(wb, fileName + '.xlsx')
}

// 纯数组转excel
export function downloadExcelByArray (data, fileName) {
  // 创建工作簿
  const workbook = XLSX.utils.book_new();
  // 将数组数据转换为工作表
  console.log(data.map(item => [item]))
  const worksheet = XLSX.utils.aoa_to_sheet(data.map(item => [item]));
  // 将工作表添加到工作簿
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');

  // 写文件
  XLSX.writeFile(workbook, fileName + '.xlsx');
}

// 分页
export function paginate (array, page_size, page_number) {
  // 计算分页开始的索引
  const start = (page_number - 1) * page_size;
  // 计算分页结束的索引
  const end = page_number * page_size;
  // 返回当前页的数据
  return array.slice(start, end);
}

// 获取Img标签中url
export function extractImgTags (str) {
  const regex = /<img[^>]*>(.*?)<\/img>/g;
  let match;
  const imageTags = [];
  while ((match = regex.exec(str))) {
    imageTags.push(match[1]);
  }
  return imageTags;
}
// 移除Img标签
export function removeImgTags (str) {
  return str.replace(/<img[^>]*>[\s\S]*?<\/img>/g, '')
}

// 获取Image标签中url
export function extractImageTags (str) {
  const regex = /<image[^>]*>(.*?)<\/image>/g;
  let match;
  const imageTags = [];
  while ((match = regex.exec(str))) {
    imageTags.push(match[1]);
  }
  return imageTags;
}
// 移除标签
export function removeTags (str) {
  return str.replace(/<image[^>]*>[\s\S]*?<\/image>/g, '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, '')
    .replace(/<box[^>]*>[\s\S]*?<\/box>/g, '')
}

// 文本格式化 false全文格式化，true分段格式化
export function textFormat (text, checked = true) {
  console.log(checked);
  if (!text) {
    return '暂无回答'
  }
  if (checked) {
    // return text.replace(/\n/g, '<br>').replace(/\..*?\：/g,function(item){
    //       if(item.indexOf('**') > 0){
    //           return item.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    //       }
    //     return item
    //    }).replaceAll('**','')
    let str = text.replace(/\n/g, '<br>')
    let length = str.split("**").length - 1;
    if (length == 0) {
      return str
    }
    if (length == 1) {
      let arr = str.split('**')
      //* *之后的加粗
      if (!str.includes('：')) {
        if (str.includes('<br>')) {
          return arr[0] + '<strong>' + arr[1] + '</strong>'
        }
        return '<strong>' + arr[0] + '</strong>' + arr[1]
      } else {
        //* *之前的加粗
        if (arr[0].includes('：')) {
          return arr[0] + '<strong>' + arr[1] + '</strong>'
        }
        return '<strong>' + arr[0] + '</strong>' + arr[1]
      }
    }
    if (length == 2) {
      return str.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    }
  }
  return text.replace(/\n/g, '<br>').replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
}

//文件转链接
export function getImage (file) {
  return window.URL.createObjectURL(file)
}

// blob文件转base64
export function blobTobase (blob, callback) {
  console.log(blob)
  let reader = new FileReader();
  reader.readAsDataURL(blob);
  console.log(reader);
  reader.onload = function (e) {
    callback(reader.result)
  }
}

// 检测字符串中标点符号的位置并返回在字符串中的下标
export function checkPunctuation (text) {
  const punctuation = [',', '.', '!', '?', ';', ':', '。', '？', '！', '；', '：', '，'];
  for (let i = 0; i < punctuation.length; i++) {
    const tempIdx = text.indexOf(punctuation[i]);
    if (tempIdx != -1) {
      return tempIdx;
    }
  }
  return -1;
}

// 处理其他数据(表格和图片等)
export function handleOtherData (str) {
  const startIndex = str.indexOf('\n\n') + 1;
  const endIndex = str.indexOf('\n\n', startIndex);
  let data = str.substring(startIndex, endIndex);
  let html = data.replace(/\n/g, '<br>')
  const regexImg = /<img[^>]*src="([^"]*)"[^>]*>/g;
  const regexTable = /<table(?!.*class=)[^>]*>/gi;
  html = html.replace(regexImg, (match, capture) => {
    return `<img src="${process.env.VUE_APP_TEMP_FILE_URL + "/" + capture.replace(/\s/g, "")}"><br>`;
  }).replace(regexTable, "<table class='table-border'>");
  console.log(html);
  return html
}
// 获取文件后缀名
export function getSuffixName (fileName) {
  return fileName.substring(fileName.lastIndexOf(".") + 1)
}
// 获取文件名
export function getFileName (fileName) {
  return fileName.substring(0, fileName.lastIndexOf("."))
}

// 创建下载链接并移除
export function createATagRemove (url, fileName) {
  // 创建隐藏的可下载链接
  var eleLink = document.createElement('a');
  eleLink.download = fileName;
  eleLink.style.display = 'none';
  // 下载内容转变成blob地址
  eleLink.href = url;
  // 触发点击
  document.body.appendChild(eleLink);
  eleLink.click();
  // 然后移除
  document.body.removeChild(eleLink);
}

// 新增图片压缩方法
export const compressImage = async (file) => {
  return new Promise((resolve) => {
    // 如果文件已经小于200KB，直接返回原文件
    if (file.size <= 200 * 1024) {
      resolve(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.src = e.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        // 设置最大尺寸
        const MAX_WIDTH = 800;
        const MAX_HEIGHT = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        ctx.drawImage(img, 0, 0, width, height);

        // 新增质量调整逻辑
        const compressWithQuality = (quality) => {
          return new Promise((resolveBlob) => {
            canvas.toBlob((blob) => {
              // 检查压缩后大小
              if (blob.size <= 200 * 1024 || quality <= 0.1) {
                resolveBlob(blob);
              } else {
                // 递归降低质量继续压缩
                compressWithQuality(quality - 0.1)
                  .then(resolveBlob);
              }
            }, 'image/jpeg', quality);
          });
        };

        // 从0.7质量开始压缩
        compressWithQuality(0.7)
          .then((blob) => {
            resolve(new File([blob], file.name, {
              type: 'image/jpeg',
              lastModified: Date.now()
            }));
          });
      };
    };
    reader.readAsDataURL(file);
  });
};

// 弹框或通知内容
export const createNotificationContent = (user) => h('div', { class: 'clean-notification' }, [
  h('div', { class: 'notification-row' }, [
    h('span', { class: 'label' }, '姓　名：'),
    h('span', { class: 'value' }, user.name || user.Name || '无')
  ]),
  h('div', { class: 'notification-row' }, [
    h('span', { class: 'label' }, '部　门：'),
    h('span', { class: 'value' }, user.gzbm || user.department || user.Department || '无')
  ]),
  h('div', { class: 'notification-row' }, [
    h('span', { class: 'label' }, '电　话：'),
    h('span', { class: 'value' }, user.lxdh || user.phone || user.Phone || '无')
  ])
])
