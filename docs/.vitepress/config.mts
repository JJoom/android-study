import { defineConfig } from 'vitepress'

// 按学习阶段分组的侧边栏(与 README 中的阶段表一致)
const sidebar = [
  {
    text: '开始',
    collapsed: true,
    items: [{ text: '00 环境搭建与开发工具', link: '/00-环境搭建与开发工具' }]
  },
  {
    text: '阶段 1 · 语言基础(Kotlin)',
    collapsed: true,
    items: [
      { text: '01 Kotlin 基础篇', link: '/01-Kotlin基础篇' },
      { text: '02 Kotlin 进阶篇', link: '/02-Kotlin进阶篇' }
    ]
  },
  {
    text: '阶段 2 · Android 核心',
    collapsed: true,
    items: [{ text: '03 核心组件与生命周期', link: '/03-Android核心组件与生命周期' }]
  },
  {
    text: '阶段 3 · UI 开发',
    collapsed: true,
    items: [
      { text: '04 UI 篇:传统 View 体系', link: '/04-UI篇-传统View体系' },
      { text: '05 UI 篇:Jetpack Compose', link: '/05-UI篇-Jetpack-Compose' }
    ]
  },
  {
    text: '阶段 4 · 数据与网络',
    collapsed: true,
    items: [
      { text: '06 数据存储篇', link: '/06-数据存储篇' },
      { text: '07 网络编程篇', link: '/07-网络编程篇' }
    ]
  },
  {
    text: '阶段 5 · 架构与并发',
    collapsed: true,
    items: [
      { text: '08 架构模式与 Jetpack', link: '/08-架构模式与Jetpack' },
      { text: '09 并发编程:协程与 Flow', link: '/09-并发编程-协程与Flow' },
      { text: '10 依赖注入与模块化', link: '/10-依赖注入与模块化' }
    ]
  },
  {
    text: '阶段 6 · 进阶专题',
    collapsed: true,
    items: [
      { text: '11 性能优化', link: '/11-性能优化' },
      { text: '12 稳定性与测试', link: '/12-稳定性与测试' },
      { text: '13 高级组件篇', link: '/13-高级组件篇-音视频相机地图推送' },
      { text: '14 底层与安全篇', link: '/14-底层与安全篇-IPC-NDK-安全' },
      { text: '15 工程化与发布', link: '/15-工程化与发布' }
    ]
  },
  {
    text: '阶段 7 · 毕业项目「拾光」',
    collapsed: true,
    items: [
      { text: '16 毕业项目:设计篇', link: '/16-毕业项目-设计篇' },
      { text: '17 毕业项目:实现篇', link: '/17-毕业项目-实现篇' },
      { text: '18 毕业项目:验收清单', link: '/18-毕业项目-验收清单' }
    ]
  },
  {
    text: '附录',
    collapsed: true,
    items: [{ text: '第三方库全景图', link: '/附录-第三方库全景图' }]
  }
]

export default defineConfig({
  lang: 'zh-CN',
  title: 'Android 学习路线',
  titleTemplate: ':title - Android 从零到高级开发工程师学习路线',
  description:
    '一套完整的 Android 开发自学课程:Kotlin + Jetpack Compose + 协程/Flow + Hilt + Retrofit/OkHttp + Room,从零基础到独立完成毕业项目「拾光」',

  themeConfig: {
    nav: [
      { text: '课程首页', link: '/' },
      { text: '附录 · 第三方库全景图', link: '/附录-第三方库全景图' }
    ],

    sidebar,

    outline: { level: [2, 3], label: '本页目录' },
    docFooter: { prev: '上一篇', next: '下一篇' },
    returnToTopLabel: '回到顶部',
    sidebarMenuLabel: '目录',
    darkModeSwitchLabel: '外观',
    lightModeSwitchTitle: '切换到浅色模式',
    darkModeSwitchTitle: '切换到深色模式',

    search: {
      provider: 'local',
      options: {
        locales: {
          root: {
            translations: {
              button: { buttonText: '搜索文档', buttonAriaLabel: '搜索文档' },
              modal: {
                noResultsText: '没有找到相关结果',
                resetButtonTitle: '清空关键词',
                footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' }
              }
            }
          }
        }
      }
    },

    footer: {
      message: 'Android 从零到高级开发工程师学习路线',
      copyright: '仅供个人学习使用'
    }
  }
})
