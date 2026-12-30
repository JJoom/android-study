# 第 03 章 Android 核心组件与生命周期

> **学完本章你能**:理解 Android 应用的运行模型(进程、主线程、消息机制),掌握四大组件的职责与生命周期,会用 Intent 跳转页面、用运行时权限 API 申请权限。这是整个 Android 框架的地基。

---

## 3.1 Android 系统与运行模型

**分层架构**(自下而上):Linux 内核 → HAL → **ART 虚拟机** + Native 库 → **Java Framework(API)** → 应用。你的 App 运行在**自己的 Linux 进程**里,进程内跑着一个 ART 虚拟机执行字节码。

**进程模型**:

- 每个 App 默认一个进程、一个主线程;进程**随时可能被系统杀掉**回收内存(按优先级:前台 > 可见 > 服务 > 缓存进程)。
- 推论:**任何内存里的数据都不是绝对可靠的**——进程被杀后重开,内存清空。所以重要状态要持久化(第 06 章),页面状态要用 `onSaveInstanceState`/`SavedStateHandle` 兜底。

**主线程模型(UI 线程)**:

- 所有 UI 操作必须在主线程;主线程 5 秒无响应 → **ANR**。
- 主线程靠 **Handler 消息机制**运转:所有生命周期回调、点击事件都是主线程消息队列里的一个个 Message。
- 耗时操作(网络、DB、大文件)必须放子线程/协程——现代写法统一用协程(第 09 章)。

---

## 3.2 Activity:页面

Activity 是**一个用户交互页面**。它是四大组件之首,生命周期是面试必考。

### 生命周期

```text
onCreate → onStart → onResume → [运行中,用户可交互]
                ↓ 用户离开(Home/跳转)
            onPause → onStop → [后台]
                ↓ 用户返回
            onRestart → onStart → onResume
                ↓ 页面销毁
            onDestroy
```

```kotlin
class DetailActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_detail)   // View 体系:绑定布局
        Log.d("Life", "onCreate: 只执行一次,做初始化")
    }
    override fun onStart() { super.onStart(); Log.d("Life", "可见但未交互") }
    override fun onResume() { super.onResume(); Log.d("Life", "前台可交互") }
    override fun onPause() { super.onPause(); Log.d("Life", "失去焦点:停动画/暂停播放") }
    override fun onStop() { super.onStop(); Log.d("Life", "不可见:释放重资源") }
    override fun onDestroy() { super.onDestroy(); Log.d("Life", "销毁:清理资源") }
}
```

### 配置变更与状态保存

**旋转屏幕默认会销毁重建 Activity**(语言切换、深色模式同理)。两种应对:

```kotlin
// 方式一(推荐):在 onSaveInstanceState 存临时状态
override fun onSaveInstanceState(outState: Bundle) {
    outState.putString("draft", inputEditText.text.toString())
    super.onSaveInstanceState(outState)
}
override fun onCreate(savedInstanceState: Bundle?) {
    // ...
    val draft = savedInstanceState?.getString("draft")   // 首次启动为 null
}

// 方式二:声明"我自己处理,别重建"(限制列表内可行,谨慎使用)
// <activity android:configChanges="orientation|screenSize" .../>
```

注意:临时状态还有第三种方案——`ViewModel`( survives 配置变更)+ `SavedStateHandle`(survives 进程被杀),第 08 章统一讲清三者分工。

### 任务栈与启动模式

返回键回退的依据是**任务栈(task)**。`launchMode` 决定 Activity 如何入栈:

| launchMode | 行为 | 典型场景 |
|---|---|---|
| `standard`(默认) | 每次新建实例入栈 | 普通页面 |
| `singleTop` | 栈顶已存在则复用(`onNewIntent`) | 通知栏点击打开的页面 |
| `singleTask` | 全栈唯一,复用时清掉其上面的页面 | App 主页 |
| `singleInstance` | 独占一个任务栈 | 极少用 |

```kotlin
// 也可以在代码里加 flag 达到类似效果
startActivity(Intent(this, MainActivity::class.java).apply {
    flags = Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
})
```

---

## 3.3 Intent:组件间通信

```kotlin
// 显式 Intent:明确指定目标(同 App 内跳转)
val intent = Intent(this, DetailActivity::class.java).apply {
    putExtra("id", 100L)                       // 传基本类型
    putExtra("user", user)                     // 传 Parcelable 对象(data class 加 @Parcelize)
}
startActivity(intent)

// 接收方
class DetailActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        val id = intent.getLongExtra("id", -1L)
        val user = intent.getParcelableExtraCompat<User>("user")
    }
}

// @Parcelize:一行实现 Parcelable(推荐,比 Serializable 快)
@Parcelize
data class User(val id: Long, val name: String) : Parcelable
// build.gradle.kts 需要:插件 org.jetbrains.kotlin.plugin.parcelize

// 隐式 Intent:声明"我要做什么",系统找能干的组件(跨 App 能力)
Intent(Intent.ACTION_VIEW, Uri.parse("https://developer.android.com"))
    .let { startActivity(it) }
Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:someone@example.com"))
    .let { startActivity(it) }
```

**接收隐式 Intent**(如浏览器打开你的页面,深度链接):

```xml
<activity android:name=".DetailActivity" android:exported="true">
    <intent-filter>
        <action android:name="android.intent.action.VIEW" />
        <category android:name="android.intent.category.DEFAULT" />
        <category android:name="android.intent.category.BROWSABLE" />
        <data android:scheme="shiguang" android:host="post" />
    </intent-filter>
</activity>
```

> **返回结果**:新版统一用 Activity Result API,`registerForActivityResult` + `ActivityResultContracts`,见 3.7 权限与选图示例。

---

## 3.4 Fragment:可复用的页面片段

Fragment 必须依附于 Activity(FragmentActivity),有自己的生命周期。现代用法:**单 Activity + 多 Fragment**(配合 Navigation),或多 Fragment 组成大屏布局。

```kotlin
class FeedFragment : Fragment(R.layout.fragment_feed) {   // 构造器传布局,免写 onCreateView
    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        val button = view.findViewById<Button>(R.id.btn_next)
        button.setOnClickListener {
            findNavController().navigate(R.id.action_feed_to_detail)  // Navigation 导航
        }
    }
}
```

**Fragment 生命周期陷阱**(高频面试题):Fragment 有**两套**生命周期——自身和它的 View(`onCreateView` 创建 / `onDestroyView` 销毁)。滑动 Tab 时 View 会反复创建销毁而 Fragment 不销毁。**纪律**:

- View 相关引用在 `onDestroyView` 里置空,否则内存泄漏;
- 协程用 `viewLifecycleOwner.lifecycleScope` 而不是 `lifecycleScope`(绑定 View 生命周期)。

**与 Activity 通信**:不持有对方引用,通过共享 `ViewModel` 或回调接口/Flow 完成(第 08 章)。

---

## 3.5 Service:后台服务

Service 用于**没有界面的长时间任务**,但它并不自动等于"子线程"——`onStartCommand` 默认也跑在主线程!

```kotlin
class MusicService : Service() {
    override fun onBind(intent: Intent?): IBinder? = null    // 绑定式才需要

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // started 方式:startService() 触发
        CoroutineScope(Dispatchers.Default).launch { playMusic() }
        return START_STICKY      // 被杀后尝试重建
    }
}

// 启动:Android 8.0+ 后台启动受限,长时间任务必须用【前台服务】(带常驻通知)
ContextCompat.startForegroundService(context, intent)

class MusicService : Service() {
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val notification = buildNotification()     // NotificationChannel + Notification
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(1, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
        } else {
            startForeground(1, notification)
        }
        return START_STICKY
    }
}
// 前台服务需要权限:FOREGROUND_SERVICE + 对应类型权限(如 FOREGROUND_SERVICE_MEDIA_PLAYBACK)
// Android 13+ 通知需要 POST_NOTIFICATIONS 运行时权限
```

**started vs bound**:`startService` 独立运行;`bindService` 与调用方绑定通信(Binder/AIDL,第 14 章)。音乐播放这类场景现代方案是 **MediaSessionService**(Media3 库,第 13 章)。

> **重要观念转变**:Android 8.0 之后系统对后台限制越来越严,Service 已不是做后台任务的推荐方式。**定时/延迟的后台任务 → WorkManager;播放媒体 → Media3**;Service 本体留给需要常驻通知的场景。

---

## 3.6 BroadcastReceiver:系统广播

监听全局事件(开机、网络变化、电量低等):

```kotlin
// 动态注册(跟随组件生命周期)
class NetWatcher(private val onLost: () -> Unit) : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) { onLost() }
}

val receiver = NetWatcher { showToast("断网了") }
val filter = IntentFilter(ConnectivityManager.CONNECTIVITY_ACTION)
context.registerReceiver(receiver, filter)
// 用完必须注销,否则泄漏:
context.unregisterReceiver(receiver)
```

要点:

- Android 8.0 起大部分**静态注册被禁用**(仅保留系统白名单,如开机 `BOOT_COMPLETED`);
- 自定义应用内广播不再走全局广播,**用 SharedFlow 在 App 内分发即可**(更轻更可控);
- `LocalBroadcastManager` 已废弃,不要再用。

---

## 3.7 运行时权限

Android 6.0 起,危险权限(定位、相机、存储、麦克风、通知等)**不仅要在 Manifest 声明,还要在运行时请求**:

```kotlin
class CameraFragment : Fragment() {
    // Activity Result API:统一处理"请求授权 / 选图 / 拍照 / 返回结果"
    private val permissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            if (granted) openCamera() else showRationale()
        }

    fun requestCamera() {
        if (ContextCompat.checkSelfPermission(requireContext(), Manifest.permission.CAMERA)
            == PackageManager.PERMISSION_GRANTED
        ) {
            openCamera()
        } else {
            permissionLauncher.launch(Manifest.permission.CAMERA)
        }
    }
}
```

要点:

- 权限要**就地请求**(用到才要),启动时一次性要一堆权限是差体验;
- 用户选了"不再询问" → `shouldShowRequestPermissionRationale()` 返回 false,此时引导去系统设置页;
- Manifest 里 `android:permission` 声明别忘;Android 13+ 通知权限 `POST_NOTIFICATIONS`、14+ 部分照片权限变化都要留意。

---

## 3.8 ContentProvider:跨应用数据共享

Provider 把数据以**表格 URI** 形式暴露给其他 App,系统应用数据都靠它:

- 读取媒体库:`MediaStore` / `PhotoPicker`(Android 13+ 推荐的无权限选图);
- 读取联系人:`ContactsContract`;
- **App 内安全分享文件**:`FileProvider`(把 `content://` URI 给相机/分享面板用,避免暴露真实路径)。

```xml
<!-- FileProvider 配置:发布功能里把拍的照片分享出去必用 -->
<provider
    android:name="androidx.core.content.FileProvider"
    android:authorities="${applicationId}.fileprovider"
    android:exported="false"
    android:grantUriPermissions="true">
    <meta-data android:name="android.support.FILE_PROVIDER_PATHS"
        android:resource="@xml/file_paths" />
</provider>
```

```kotlin
val uri = FileProvider.getUriForFile(
    context, "${context.packageName}.fileprovider", photoFile
)
// 把这个 uri 交给 Intent / 上传库使用
```

> 自己写 Provider 的场景很少(多为 SDK/跨进程数据需求),重点是**会用**系统的 Provider 和 FileProvider。跨进程原理见第 14 章。

---

## 3.9 Application:全局入口

```kotlin
class ShiguangApp : Application() {
    override fun onCreate() {
        super.onCreate()
        // 全局只初始化一次:注意保持轻量!(启动优化见第 11 章)
        // DI 容器(Hilt)、崩溃收集、日志初始化放这里
    }
}
// Manifest: <application android:name=".ShiguangApp" ...>
```

---

## 3.10 本章练习

1. 写两个 Activity,跳转并传递一个 `@Parcelize` data class;返回时用 `registerForActivityResult(ActivityResultContracts.StartActivityForResult())` 接收结果回填。
2. 在每个生命周期回调里打日志:跳转、Home 键、旋转屏幕、返回,把日志时序记下来;旋转前后用 `onSaveInstanceState` 保住一个 EditText 的内容。
3. 实现一个三页流程:登录页(输入校验)→ 主页(底部三个 Fragment,用 Navigation 库)→ 详情页;主页 launchMode 设为 singleTask,验证"重复点桌面图标不重建"。
4. 写一个前台服务(计时器场景):常驻通知显示已计时分钟数,点击通知回到页面;退出服务时取消通知。
5. 动态注册一个广播接收器监听充电状态变化,`onDestroy` 注销;再尝试用 SharedFlow 实现同样的 App 内事件分发,对比两种写法。

---

## 3.11 自测清单

- [ ] 画出 Activity 完整生命周期,说出 `onPause/onStop` 各自该做什么
- [ ] 旋转屏幕发生什么?三种保存状态的方式(`onSaveInstanceState` / `ViewModel` / `SavedStateHandle`)区别
- [ ] 四种 launchMode 的行为与使用场景
- [ ] Service 的 started 和 bound 区别;为什么后台任务推荐 WorkManager
- [ ] 运行时权限的完整流程,用户拒绝两次后怎么办
- [ ] 为什么 Fragment 要区分 `lifecycleScope` 和 `viewLifecycleOwner.lifecycleScope`

→ 下一章:[04 UI 篇:传统 View 体系](04-UI篇-传统View体系.md)
