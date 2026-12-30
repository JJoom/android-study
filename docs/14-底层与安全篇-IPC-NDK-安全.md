# 第 14 章 底层与安全篇:IPC、NDK、安全

> **学完本章你能**:理解 Android 的跨进程通信(IPC)机制并能写 AIDL,知道 NDK/JNI 什么时候用、怎么用,掌握 HTTPS 证书校验、Keystore 加密、R8 混淆等安全实践。

本章定位:**高级面试的高频区 + 疑难问题的原理根据地**。目标是"理解原理 + 会基本实战",不必成为 Binder/NDK 专家。

---

## 14.1 进程与 IPC

**为什么有 IPC**:Android 给每个 App 一个独立进程(沙箱,崩溃互不影响、权限隔离)。跨进程不能共享内存 → 需要进程间通信。

**多进程**:

```xml
<service android:name=".PushService" android:process=":push" />  <!-- 冒号 = 私有子进程 -->
```

坑:多进程下 `Application.onCreate` 每个进程都会执行一次——初始化必须按进程名分流,否则重复初始化浪费甚至崩溃(启动优化也受益:单进程更轻)。

**IPC 方式对比**:

| 方式 | 场景 | 特点 |
|---|---|---|
| **Binder/AIDL** | 跨进程调用方法 | 底层机制,功能最全 |
| Messenger | 简单消息传递 | 基于 Binder 的简化封装 |
| **ContentProvider** | 跨进程共享数据 | 系统数据标准方式 |
| 文件 / SharedPreferences | 无并发要求 | MODE_WORLD_READABLE 已禁 |
| Socket | 跨设备/跨进程 | IM 服务器连接就是这个 |
| Bundle(Intent) | 组件间传参 | 只能一次传递 |

**Binder 一句话原理**(面试口径):每个进程有自己的虚拟地址空间,内核空间共享;Binder 驱动在内核里做数据中转,客户端拿到服务端 Binder 对象的"代理(Proxy)",调用代理方法 = 内核拷贝数据到服务端执行。系统服务(WMS/AMS)都是 Binder 服务,`getSystemService` 拿到的就是代理。

### AIDL 实战模板

```java
// 1. IRemoteService.aidl(main/aidl 目录)
interface IRemoteService {
    int getPid();
    void registerCallback(ICallback cb);
}
interface ICallback { void onEvent(int type); }
```

```kotlin
// 2. 服务端实现
class RemoteService : Service() {
    private val binder = object : IRemoteService.Stub() {     // Stub = 服务端本地实现
        override fun getPid(): Int = Process.myPid()
        override fun registerCallback(cb: ICallback?) {
            cb?.onEvent(1)
        }
    }
    override fun onBind(intent: Intent?): IBinder = binder
}

// 3. 客户端绑定(bindService + ServiceConnection)
val connection = object : ServiceConnection {
    override fun onServiceConnected(name: ComponentName, service: IBinder) {
        val remote = IRemoteService.Stub.asInterface(service)   // asInterface 判断同进程直接用/跨进程拿代理
        Log.d("IPC", "远端 pid=${remote.pid}")
    }
    override fun onServiceDisconnected(name: ComponentName) {}
}
bindService(Intent(context, RemoteService::class.java), connection, Context.BIND_AUTO_CREATE)
```

要点:数据对象要实现 `Parcelable`;方法跑在 **Binder 线程池**(不是主线程!);实际业务直接写 AIDL 的场景少,但"读得懂"是读源码/接 SDK 的基本功。系统提供的 `Messenger` 适合简单场景。

---

## 14.2 Handler 消息机制(必考原理)

主线程的运行骨架,一句话:**每个线程可有一个 `Looper`(循环取消息),`MessageQueue` 存消息,`Handler` 负责发和处理**。

```text
Handler.sendMessage(msg) → MessageQueue.enqueueMessage
Looper.loop() 死循环取消息 → msg.target(Handler).dispatchMessage → handleMessage
```

关键问答:

- **主线程为什么不会被 loop() 卡死**:loop 取不到消息时阻塞在 `nativePollOnce`(epoll 等待),不占 CPU;有新消息(含跨进程的)被唤醒——"阻塞"和"ANR"是两回事,ANR 是消息处理太慢;
- `postDelay` 怎么实现:队列按 `when` 排序,取不到到期消息就 poll 到期时间;
- `Message.obtain()` 复用消息对象,避免 GC 压力;
- 常见泄漏:非静态 Handler 持有 Activity → 静态 + `removeCallbacksAndMessages(null)`。

---

## 14.3 NDK 与 JNI

**什么时候用 NDK**:复用 C/C++ 现有库(FFmpeg/OpenCV/加解密)、CPU 密集计算(音视频编解码、图像处理)、跨平台核心算法、代码保护(逆向难度更高)。**UI 业务代码永远不要下 NDK**。

```kotlin
// Kotlin 侧:声明 native 方法
external fun md5(input: String): String

companion object {
    init { System.loadLibrary("native-lib") }   // libnative-lib.so
}
```

```cpp
// C++ 侧(app/src/main/cpp/native-lib.cpp)
#include <jni.h>
#include <string>

extern "C" JNIEXPORT jstring JNICALL
Java_com_example_shiguang_utils_CryptoKt_md5(JNIEnv* env, jobject /*thiz*/, jstring input) {
    const char* in = env->GetStringUTFChars(input, nullptr);
    std::string digest = md5_impl(in);          // 你的 C++ 实现
    env->ReleaseStringUTFChars(input, in);
    return env->NewStringUTF(digest.c_str());
}
```

```kotlin
// app/build.gradle.kts
android {
    externalNativeBuild { cmake { path = file("src/main/cpp/CMakeLists.txt") } }
    defaultConfig { externalNativeBuild { cmake { arguments += listOf("-DANDROID_STL=c++_shared") } } }
}
```

要点:

- 函数名规则 `Java_包名_类名_方法名`(下划线转义注意);`extern "C"` 防 C++ 名字改编;
- 数据跨层传递要复制(字符串/数组),大数组用 DirectByteBuffer/`GetDirectBufferAddress` 减拷贝;
- JNI 引用(局部/全局)要管理好,否则 native 内存泄漏;
- 调试:LLDB;崩溃:符号表(`.so` 的 `unstripped` 版本 + addr2line / 崩溃平台符号化);
- Kotlin 版本:C++ 文件路径与 `System.loadLibrary` 名字对应即可,注意包名变化时同步改 C++ 函数名。

---

## 14.4 安全实践

### HTTPS 证书校验与防中间人

```kotlin
// 1. 基本盘:OkHttp 默认校验系统证书链;绝不能关闭校验(trustAllCerts = 等于裸奔)
// 2. 证书锁定(Certificate Pinning):只信任自家证书,防被装根证书抓包
val certificatePinner = CertificatePinner.Builder()
    .add("api.shiguang.app", "sha256/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")
    .build()
OkHttpClient.Builder().certificatePinner(certificatePinner)

// 3. networkSecurityConfig(res/xml):debug 才允许用户证书(方便抓包),release 只信系统
// <network-security-config>
//   <base-config cleartextTrafficPermitted="false">
//     <trust-anchors><certificates src="system" /></trust-anchors>
//   </base-config>
//   <domain-config cleartextTrafficPermitted="false"> ... </domain-config>
// </network-security-config>
```

### 数据加密:Android Keystore

密钥存进系统安全硬件(TEE),App 代码也读不出密钥本体,只能"用":

```kotlin
object KeystoreCipher {
    private const val ALIAS = "shiguang_master_key"

    fun ensureKey() {
        val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        if (!ks.containsAlias(ALIAS)) {
            KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply {
                init(
                    KeyGenParameterSpec.Builder(ALIAS,
                        KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                        .setKeyValidityForConsumptionOnly(true)
                        .build()
                )
                generateKey()
            }
        }
    }

    fun encrypt(plain: ByteArray): ByteArray {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, getKey())
        val iv = cipher.iv                        // IV 随密文一起存(不保密,但要存)
        return iv + cipher.doFinal(plain)
    }

    fun decrypt(data: ByteArray): ByteArray {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, getKey(), GCMParameterSpec(128, data, 0, 12))
        return cipher.doFinal(data, 12, data.size - 12)
    }
}
```

应用:本地敏感数据(token、聊天记录摘要)加密后存 DataStore/Room;密钥在 Keystore 里,即使用户手机被 root 拖库也难解。Jetpack 的 security-crypto 长期 alpha,生产建议自封装(如上)或用 MMKV+自带加密。

### 逆向防护(建立意识)

- **R8 混淆**(第 15 章):类名方法名变 abc,加大逆向成本——必开;
- `jadx` 打开自己的 APK 看看:哪些字符串/逻辑裸露(接口地址、密钥常量),敏感逻辑挪到 native 或服务端;
- 第三方**加固**(梆梆/360/腾讯乐固):加壳+反调试,国内上架常见;
- 原则:**客户端是不可信的**,鉴权/计费等安全逻辑放服务端,客户端只做体验优化。

### 隐私合规(国内上架硬要求)

- 首次启动**隐私政策弹窗**(同意前不初始化任何 SDK、不收集任何信息);
- 权限最小化:要什么权限干什么,清单与实际行为一致(审核会查);
- 自查工具:工信部检测报告要求;应用商店的隐私政策链接必须真实可访问。

---

## 14.5 本章练习

1. 写一个双进程 Demo:`:push` 进程的 Service 通过 AIDL 向主进程上报"心跳计数",主进程显示;验证 Application 被创建了两次(打日志带 pid)。
2. 用 Handler 实现"倒计时器"(View 体系版本),用 `postDelayed` 链式调度,页面销毁时清理消息;再写协程版本对比。
3. NDK 入门:写一个 native `hash(password)`(MD5),Kotlin 调用对比 Java 实现;再用 `objdump`/AS 的 APK Analyzer 看 `.so` 产物。
4. 安全改造:给你的 OkHttp 加证书锁定 + networkSecurityConfig;把 DataStore 里的 token 字段换成 Keystore 加密存储。
5. 用 jadx 反编译自己的 debug 包 vs release(混淆后)包,记录可见信息差异,写 3 条防护改进点。

---

## 14.6 自测清单

- [ ] Android 为什么需要 IPC;五种 IPC 方式与选择
- [ ] Binder 的一句话原理;AIDL 方法跑在哪个线程
- [ ] 多进程为什么 Application 会多次 onCreate,怎么处理
- [ ] Handler 机制四个角色的职责;主线程 loop 为什么不卡死
- [ ] NDK 的适用与不适用场景;JNI 数据传递的注意点
- [ ] 证书锁定的作用与代价(证书轮换要发版)
- [ ] Keystore 与普通 AES 加密的区别;为什么客户端安全逻辑不可信

→ 下一章:[15 工程化与发布](15-工程化与发布.md)
