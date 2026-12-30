# Android 从零到高级开发工程师学习路线

> 一套完整的 Android 开发自学课程:从小白入门,系统覆盖全部核心技术与主流第三方库,最终通过一个毕业项目把所有知识点串联落地。
>
> 主技术栈:**Kotlin + Jetpack Compose + Jetpack 全家桶 + 协程/Flow + Hilt + Retrofit/OkHttp + Room**,同时保留传统 View 体系与底层原理(面试和存量项目必备)。

---

## 1. 课程定位与前置要求

**适合人群**:零基础或有任意一门编程语言基础、想系统成为 Android 工程师的学习者。

**前置要求**:
- 会基本电脑操作,能安装软件(Windows / macOS 均可,本课程以 Windows 为例)
- **不需要**任何编程基础,课程从 Kotlin 语法讲起
- 有过其他语言(Java/Python/JS)经验的人可以从 [01 章](docs/01-Kotlin基础篇.md) 快速扫过

**诚实说明**:"高级工程师 = 知识体系 + 项目经验"。本课程负责帮你建立完整、正确的知识体系,并用毕业项目补上第一段完整项目经验。完成全部课程后,你具备中高级岗位面试的知识储备;真正的"高级"还需要在工作中持续积累架构设计与疑难问题处理经验。

---

## 2. 学习路线总览

按顺序学习,每个阶段都有明确产出。按每天 2~3 小时计算:

| 阶段 | 章节 | 目标 | 产出 | 建议时长 |
|---|---|---|---|---|
| 0 环境 | [00 环境搭建与开发工具](docs/00-环境搭建与开发工具.md) | 装好环境,跑通第一个 App,会用 ADB/Logcat | Hello World 运行在真机上 | 1 周 |
| 1 语言 | [01 Kotlin 基础篇](docs/01-Kotlin基础篇.md)<br>[02 Kotlin 进阶篇](docs/02-Kotlin进阶篇.md) | 掌握 Kotlin 语法、空安全、集合、类与对象、高阶函数、协程入门 | 命令行版联系人管理程序 | 4~6 周 |
| 2 核心 | [03 Android 核心组件与生命周期](docs/03-Android核心组件与生命周期.md) | 四大组件、生命周期、Intent、权限、进程与主线程模型 | 多页面生命周期 Demo | 3~4 周 |
| 3 UI | [04 UI 篇:传统 View 体系](docs/04-UI篇-传统View体系.md)<br>[05 UI 篇:Jetpack Compose](docs/05-UI篇-Jetpack-Compose.md) | 两套 UI 体系:ConstraintLayout/RecyclerView/自定义 View;Compose 声明式 UI | 天气 App 界面(View 版 + Compose 版) | 5~6 周 |
| 4 数据 | [06 数据存储篇](docs/06-数据存储篇.md)<br>[07 网络编程篇](docs/07-网络编程篇.md) | Room/DataStore/文件;HTTP、OkHttp、Retrofit、序列化、鉴权与缓存 | 本地笔记 App + 公开 API 客户端 | 3~4 周 |
| 5 架构 | [08 架构模式与 Jetpack](docs/08-架构模式与Jetpack.md)<br>[09 并发编程:协程与 Flow](docs/09-并发编程-协程与Flow.md)<br>[10 依赖注入与模块化](docs/10-依赖注入与模块化.md) | MVVM/MVI、AAC 全家桶、协程深入、Hilt、多模块工程 | 笔记 App 重构为 MVI + 多模块 | 4~5 周 |
| 6 进阶 | [11 性能优化](docs/11-性能优化.md)<br>[12 稳定性与测试](docs/12-稳定性与测试.md)<br>[13 高级组件篇](docs/13-高级组件篇-音视频相机地图推送.md)<br>[14 底层与安全篇](docs/14-底层与安全篇-IPC-NDK-安全.md)<br>[15 工程化与发布](docs/15-工程化与发布.md) | 性能/稳定性治理、音视频/相机/地图/推送、IPC/NDK/安全、CI/CD 与发布 | 各专题小练习 + 性能优化报告 | 6~8 周 |
| 7 毕业 | [16 毕业项目:设计篇](docs/16-毕业项目-设计篇.md)<br>[17 毕业项目:实现篇](docs/17-毕业项目-实现篇.md)<br>[18 毕业项目:验收清单](docs/18-毕业项目-验收清单.md) | 独立完成一个覆盖全部知识点的完整 App | 可写进简历的完整项目 | 8~12 周 |

**总计:约 6~10 个月**。参考物:官方文档 + 毕业项目需求,遇到不会的先回对应章节复习。

---

## 3. Android 技术全景图

学完本课程,你应当能看懂并使用下面这张图中的所有技术:

```text
Android 工程师技能树
│
├── 语言基础
│   ├── Kotlin(主力):空安全 / 协程 / Flow / 扩展 / 委托 / 泛型
│   └── Java(能读懂):存量代码、JNI 交互
│
├── Android 框架
│   ├── 四大组件:Activity / Service / BroadcastReceiver / ContentProvider
│   ├── 生命周期与进程模型、主线程 Handler 消息机制
│   ├── 权限体系(安装时 / 运行时)、Intent 与任务栈
│   └── IPC:Binder / AIDL / Messenger
│
├── UI
│   ├── 传统 View 体系:ConstraintLayout / RecyclerView / 自定义 View / 事件分发 / 动画
│   ├── Jetpack Compose(主流):声明式 UI / 状态 / 重组 / Navigation / 动画 / Material 3
│   └── 图片与效果:Coil / Glide / Lottie
│
├── 数据与网络
│   ├── 存储:Room(SQLite)/ DataStore / 文件 / FileProvider
│   ├── 网络:HTTP / OkHttp / Retrofit / kotlinx.serialization / WebSocket
│   └── 分页与后台:Paging 3 / WorkManager
│
├── 架构与工程
│   ├── 架构模式:MVVM / MVI(单向数据流)/ Repository / 分层
│   ├── Jetpack:Lifecycle / ViewModel / Navigation / Hilt(DI)/ App Startup
│   ├── 并发:协程结构化并发 / Flow 冷热流 / 线程与调度器
│   ├── 模块化:多模块 / 版本目录 / 组件化思想
│   └── 质量:单元测试 / UI 测试 / Lint / Detekt / CI(CD)
│
├── 高级专题
│   ├── 性能:启动 / 内存 / 卡顿 / 包体积 / Baseline Profile / Perfetto
│   ├── 稳定性:Crash 治理 / ANR / LeakCanary / 监控上报
│   ├── 多媒体:CameraX / Media3(ExoPlayer)/ 音视频基础
│   ├── 设备能力:定位地图 / 蓝牙 BLE / 传感器 / 推送(FCM 与厂商通道)
│   ├── 底层:NDK / JNI / CMake / ART / 类加载(了解)
│   └── 安全:HTTPS 证书校验 / Keystore 加密 / R8 混淆 / 加固意识
│
├── 常用第三方库(详见附录)
│   ├── UI:Coil、Lottie、Vico(图表)
│   ├── 网络:OkHttp、Retrofit、Chucker(抓包调试)
│   ├── 存储:Room、DataStore、MMKV
│   ├── DI:Hilt(首选)、Koin
│   ├── 调试:LeakCanary、Chucker、Timber
│   ├── 监控:Firebase Crashlytics / 腾讯 Bugly / Sentry
│   └── 国内生态:高德地图、微信 SDK、极光/厂商推送
│
└── 发布与运营
    ├── 签名、AAB、多渠道、混淆 mapping
    ├── 应用商店上架(国内合规/隐私政策)
    └── 灰度发布、崩溃监控、远端配置
```

---

## 4. 如何使用本课程(学习方法)

1. **每一章都动手**:所有代码必须亲手敲一遍并跑起来,复制粘贴=没学。
2. **三遍法**:第一遍照着写懂;第二遍不看文档自己实现;第三遍能给别人讲清楚(面试的本质就是第三遍)。
3. **每章末尾**:完成【本章练习】和【自测清单】,不达标不进入下一章。
4. **毕业项目贯穿**:从第 06 章开始,每章的练习都尽量往毕业项目方向靠,最后水到渠成。
5. **善用官方文档**:本课程给你地图和路线,细节以 [developer.android.com](https://developer.android.com) 为准(国内可访问 [谷歌开发者中文站点](https://developer.android.google.cn))。库的版本号以官方最新稳定版为准,本文示例中的版本号仅作参考。

---

## 5. 目录

- [00 环境搭建与开发工具](docs/00-环境搭建与开发工具.md)
- [01 Kotlin 基础篇](docs/01-Kotlin基础篇.md)
- [02 Kotlin 进阶篇](docs/02-Kotlin进阶篇.md)
- [03 Android 核心组件与生命周期](docs/03-Android核心组件与生命周期.md)
- [04 UI 篇:传统 View 体系](docs/04-UI篇-传统View体系.md)
- [05 UI 篇:Jetpack Compose](docs/05-UI篇-Jetpack-Compose.md)
- [06 数据存储篇](docs/06-数据存储篇.md)
- [07 网络编程篇](docs/07-网络编程篇.md)
- [08 架构模式与 Jetpack](docs/08-架构模式与Jetpack.md)
- [09 并发编程:协程与 Flow](docs/09-并发编程-协程与Flow.md)
- [10 依赖注入与模块化](docs/10-依赖注入与模块化.md)
- [11 性能优化](docs/11-性能优化.md)
- [12 稳定性与测试](docs/12-稳定性与测试.md)
- [13 高级组件篇:音视频、相机、地图、推送](docs/13-高级组件篇-音视频相机地图推送.md)
- [14 底层与安全篇:IPC、NDK、安全](docs/14-底层与安全篇-IPC-NDK-安全.md)
- [15 工程化与发布](docs/15-工程化与发布.md)
- [16 毕业项目:设计篇](docs/16-毕业项目-设计篇.md)
- [17 毕业项目:实现篇](docs/17-毕业项目-实现篇.md)
- [18 毕业项目:验收清单](docs/18-毕业项目-验收清单.md)
- [附录:第三方库全景图](docs/附录-第三方库全景图.md)

---

## 6. 毕业项目一览

课程终点是一个完整、可上架的社区类 App「**拾光 Shiguang**」(仿小红书精简版),覆盖上面技能树的全部内容:

瀑布流图文社区 + 图文发布(相机/相册)+ 即时聊天 + 短视频流 + 附近的人(地图)+ 推送 + 主题/深色模式 + 多模块架构 + 性能优化 + 单元测试 + CI/CD 与混淆发布。

详见 [16 毕业项目:设计篇](docs/16-毕业项目-设计篇.md)。
