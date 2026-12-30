# 第 09 章 并发编程:协程与 Flow(深入)

> **学完本章你能**:理解协程的挂起原理与结构化并发,掌握异常传播、取消、超时的正确姿势;熟练使用 Flow 操作符组合数据流,写出防抖搜索、并发聚合、轮询这些生产级模式。

第 02 章是"会用",这一章是"用对"——协程用错的代价是**泄漏、崩溃、不可复现的竞态**,这是初中级与高级工程师的真正分水岭之一。

---

## 9.1 从线程到协程:心智模型

```kotlin
// Java 时代的痛点
Thread {                          // 创建昂贵、无生命周期管理
    val data = fetch()            // 抛异常直接崩
    runOnUiThread { show(data) }  // 手动切回主线程
}.start()

// 协程:轻量(一个对象)、结构化(随作用域取消)、异常有归属
lifecycleScope.launch {
    val data = withContext(Dispatchers.IO) { fetch() }   // 挂起,不阻塞主线程
    show(data)                                           // 自动回主线程
}
```

**挂起的本质**:编译器把 suspend 函数改写成**状态机(CPS)**——"挂起"= 保存现场、把线程还回去;"恢复"= 拿到结果后从断点继续,可能已在另一个线程。所以一个线程可以跑成千上万个协程。

**调度器**:

| 调度器 | 线程 | 用途 |
|---|---|---|
| `Dispatchers.Main` / `.immediate` | 主线程 | UI;immediate 省一次切换 |
| `Dispatchers.IO` | 弹性池(64) | 网络函数内部已处理,一般无需显式切 |
| `Dispatchers.Default` | CPU 核数 | 重计算、JSON 解析、排序 |
| `Dispatchers.Unconfined` | 不确定 | 不要用 |

> Room 的 suspend DAO、Retrofit 的 suspend 接口内部都自己切了调度器——**你只需要在"自己写的阻塞 IO/重计算"处用 `withContext(Dispatchers.IO/Default)`**。

---

## 9.2 作用域:结构化并发的纪律

**规则 1:协程永远在作用域里,作用域决定它的生命周期。**

```kotlin
// Android 内置作用域
lifecycleScope          // Activity/Fragment 生命周期,destroy 时取消
viewModelScope          // ViewModel,onCleared 时取消
lifecycleScope.launchWhenStarted { }   // ⚠ 旧写法:协程"挂起等待"而非取消,仍持有资源;用 repeatOnLifecycle 替代

// 自定义:全局但可控的单例作用域(如 WebSocket 消息泵)
val appScope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
```

**规则 2:异常在"普通父子"间会取消整棵树;想隔离失败,用 SupervisorJob。**

```kotlin
// 默认:一个子协程异常 → 父取消 → 兄弟全部取消(适合"整体失败"的任务)
coroutineScope {
    launch { taskA() }
    launch { taskB() }        // A 挂了 B 也死
}

// supervisorScope:A 挂了 B 活着(适合"各自独立"的任务,如同时拉多个不相关模块)
supervisorScope {
    launch { taskA() }
    launch { taskB() }
}
```

**规则 3:不要 `GlobalScope.launch`** ——它活得和进程一样长,没有取消时机,是泄漏温床。

---

## 9.3 异常处理

```kotlin
viewModelScope.launch {
    try {
        repo.refresh()
    } catch (e: CancellationException) {
        throw e                    // ★ 铁律:取消异常必须重新抛出,吞掉它协程无法取消!
    } catch (e: Exception) {
        _uiState.update { it.copy(error = e.message) }
    }
}

// 想让所有子协程异常统一上报(配合 Crash 上报):
val appScope = CoroutineScope(SupervisorJob() + Dispatchers.Default +
    CoroutineExceptionHandler { ctx, e -> crashReporter.log(e) })
```

---

## 9.4 取消、超时与并发原语

```kotlin
// 取消是"协作式":挂起点处检查取消标志。CPU 密集循环要手动检查
while (isActive) { computeChunk() }

withTimeout(3_000) { loadAll() }               // 超时抛 TimeoutCancellationException
withTimeoutOrNull(3_000) { loadAll() } ?: fallback()   // 超时返回 null,更常用

// 清理逻辑要在取消时也能执行:用 try/finally + NonCancellable
try {
    stream.copyTo(file)
} finally {
    withContext(NonCancellable) { file.delete() }   // 取消后仍需执行的清理
}

// 串行 vs 并发
launch { a(); b() }          // 串行
val aa = async { a() } ; val bb = async { b() }; aa.await(); bb.await()   // 并发

// 竞争取最快:racing
val winner = coroutineScope {
    select<String> {
        async { server1() }.onAwait { it }
        async { server2() }.onAwait { it }
    }
}
```

---

## 9.5 Flow 深入

### 冷流与热流

- **冷流**(`flow {}`、`asFlow()`、Retrofit/Room 返回的):**每个收集者独立执行一遍**——像点外卖,一人一份;
- **热流**(`StateFlow/SharedFlow`):**一份直播**,所有收集者看同一条流,来晚了看不到历史(replay 配置除外)。

### 必会操作符

```kotlin
searchInput
    .debounce(300)                  // 防抖:静默 300ms 才发最新值(搜索框必配)
    .distinctUntilChanged()         // 相同值不重复下发
    .filter { it.length >= 2 }
    .mapLatest { q -> api.search(q) }        // 新值到来取消旧任务(输入场景)
    .flowOn(Dispatchers.Default)             // ★ 影响的是"上游"的执行线程
    .collect { render(it) }                  // collect 在声明它的调度器(通常是 Main)

combine(flowA, flowB) { a, b -> merge(a, b) }     // 任一方更新就重算(多源聚合)
zip(flowA, flowB) { a, b -> Pair(a, b) }          // 严格配对
onEach { log(it) }                                // 副作用探针
catch { emit(fallback) }                          // 上游异常捕获(下游不受影响)
retryWhen { cause, attempt -> delay(2f.pow(attempt) * 1000); cause is IOException }   // 指数退避重试
```

**背压与速度差**:

```kotlin
flow.buffer(64)            // 生产快消费慢:用缓冲吸收波动
flow.conflate()            // 只保留最新,来不及就丢(进度条场景)
collectLatest { data ->    // 新数据到来取消上一个还没处理完的 collect 块(列表刷新动画)
    renderSlow(data)
}
```

### StateFlow / SharedFlow 用法细则

```kotlin
// StateFlow:永远有值,新订阅者立即拿到当前值,conflate 语义(只关心最新)
val state = MutableStateFlow(UiState())
state.value = newState
state.update { it.copy(isLoading = false) }      // ★ 原子更新,避免竞态

// SharedFlow:事件广播;replay=0 不补发历史 —— 一次性事件的正确选择
val events = MutableSharedFlow<UiEvent>(extraBufferCapacity = 16)   // 不挂起 tryEmit
events.tryEmit(UiEvent.ShowToast("已删除"))
```

> **高频错误**:把 toast 放进 StateFlow → 旋转后 UI 重收集,state 还在 → toast 再弹一次。记住:**"发生一次"的事用 SharedFlow/Channel,"当前是什么"用 StateFlow**。

---

## 9.6 生产级模式实战

**① 防抖搜索(Compose 完整版)**:

```kotlin
class SearchViewModel(private val api: SearchApi) : ViewModel() {
    private val query = MutableStateFlow("")

    val results: StateFlow<UiState<List<Item>>> = query
        .debounce(300)
        .distinctUntilChanged()
        .filter { it.isNotBlank() }
        .flatMapLatest { q ->                        // 新查询取消旧查询,天然防乱序
            flow { emit(api.search(q)) }
                .map { UiState(data = it) as UiState<List<Item>> }
                .catch { emit(UiState(error = it.message)) }
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), UiState(isLoading = true))

    fun onQueryChange(q: String) { query.value = q }
}
```

**② 轮询(每 30 秒刷新,页面不可见时暂停)**:

```kotlin
val ticker = flow {
    while (true) { emit(Unit); delay(30_000) }
}
// UI 侧:repeatOnLifecycle 保证不可见即停
lifecycleScope.launch {
    repeatOnLifecycle(Lifecycle.State.STARTED) {
        ticker.collect { viewModel.refreshSilently() }
    }
}
// 或 combine(ticker, repo.updates) 组合出"定时+数据变化"双驱动
```

**③ 并发聚合 + 局部失败容忍**:

```kotlin
suspend fun loadDashboard(): Dashboard = coroutineScope {
    val user = async { userApi.me() }
    val unread = async { runCatching { msgApi.unreadCount() }.getOrDefault(0) }   // 失败不影响整体
    val feed = async { feedApi.latest() }
    Dashboard(user.await(), unread.await(), feed.await())
}
```

**④ 一次性事件在 Compose 的接收(避免旋转重复弹)**:

```kotlin
// ViewModel:Channel(BUFFERED) + receiveAsFlow —— 每个事件只被消费一次
private val _events = Channel<UiEvent>(Channel.BUFFERED)
val events = _events.receiveAsFlow()
```

---

## 9.7 线程安全的最后一块拼图

协程解决了"异步不回调地狱",但**共享可变状态**依然是竞态源头:

```kotlin
var count = 0                      // 多协程并发 ++ 会丢计数
// 方案一:限制到单线程调度器(把状态的所有读写收敛到一个线程)
val singleThread = Dispatchers.IO.limitedParallelism(1)
// 方案二:MutableStateFlow.update {} 内部 CAS 循环,原子
val count = MutableStateFlow(0)
count.update { it + 1 }
// 方案三:Mutex(协程版锁)
val mutex = Mutex()
mutex.withLock { shared.modify() }
```

---

## 9.8 本章练习

1. 复现并修复竞态:写两个协程并发对一个 `var` 自增 10 万次,观察结果;分别用 `update{}` 和 `Mutex` 修复。
2. 实现带"取消"的下载:进度条 + 取消按钮,取消后协程停止且临时文件被清理(`NonCancellable`),再点开始能重新下载。
3. 用 `retryWhen` 给网络请求加指数退避重试(最多 3 次),模拟失败前两次观察重试节奏。
4. 把 9.6 的防抖搜索完整实现出来;再体验去掉 `debounce`/`flatMapLatest` 的效果差异,写 3 句话总结为什么两个都不能省。
5. 实现"双驱动"刷新:Combine 一个 30 秒 ticker 和数据库的 changes,任一触发就重新计算首页聚合数据;页面不可见时两者都不跑。

---

## 9.9 自测清单

- [ ] 挂起和阻塞的区别;为什么协程比线程便宜
- [ ] 结构化并发的含义;`coroutineScope` 与 `supervisorScope` 的选择
- [ ] 为什么 catch 里必须重新抛 `CancellationException`
- [ ] `flowOn` 影响上游还是下游
- [ ] StateFlow 和 SharedFlow 的区别,toast 用哪个
- [ ] `debounce` + `flatMapLatest` 为什么是搜索框标配
- [ ] `GlobalScope` 为什么禁用

→ 下一章:[10 依赖注入与模块化](10-依赖注入与模块化.md)
