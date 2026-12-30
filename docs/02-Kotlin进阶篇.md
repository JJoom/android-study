# 第 02 章 Kotlin 进阶篇

> **学完本章你能**:掌握泛型、委托、密封类建模、inline 函数这些"读得懂成熟开源库代码"的语言特性;理解协程与 Flow 的基本用法,为 Android 异步开发打好地基。

---

## 2.1 高阶函数深入

```kotlin
// 函数类型作为参数和返回值
fun retry(times: Int, block: () -> Boolean) {
    for (i in 1..times) {
        if (block()) return
        Thread.sleep(1000)
    }
}
retry(3) { fetchData() }         // 尾随 lambda

// 函数引用 ::
val strings = listOf("b", "a", "c")
strings.sortedBy(String::length)          // 成员引用代替 lambda
::fetchData                              // 顶层函数引用

// 返回函数:闭包捕获外部变量
fun makeCounter(): () -> Int {
    var count = 0
    return { ++count }
}
val next = makeCounter()
next(); next()      // 1, 2 —— count 被闭包捕获存活
```

**inline(内联)函数**:Kotlin 标准库的高阶函数(`let/apply/map/forEach`…)都是 inline 的——编译时把 lambda 代码直接嵌入调用处,没有对象创建开销,且 lambda 里可以用 `return` 直接返回外层函数:

```kotlin
fun findUser(id: Int): User? {
    users.forEach {                     // forEach 是 inline
        if (it.id == id) return it      // 直接返回 findUser,不只是退出循环
    }
    return null
}
```

自定义高阶函数时,若 lambda 会在非当前栈帧调用(如存起来异步调用),**不能** inline。`reified` 修饰 inline 函数的类型参数后,泛型在运行时可用:

```kotlin
inline fun <reified T : Activity> Context.startActivity() {
    startActivity(Intent(this, T::class.java))
}
context.startActivity<DetailActivity>()     // 不用再传 Class
```

---

## 2.2 泛型

```kotlin
// 泛型类
class Box<T>(val item: T)

// 泛型函数
fun <T> firstOrNull(list: List<T>): T? = list.firstOrNull()

// 上界约束:T 必须是 Number 或其子类
fun <T : Number> sum(list: List<T>): Double = list.sumOf { it.toDouble() }
```

**型变**(读懂集合 API 的关键):

- `List<out T>`:**协变**——`List<Dog>` 可以当 `List<Animal>` 用(只出不进,只读安全);
- `MutableList<in T>`:**逆变**——`in` 表示"只进不出"。

日常业务代码少写型变,重点是**能看懂**标准库为什么 `List` 只读、`Array<out T>` 的签名。

---

## 2.3 委托

**属性委托**:属性的读写逻辑委托给另一个对象,Kotlin 标准库给了三个最常用的:

```kotlin
// 1. lazy:首次访问时初始化(默认线程安全)
val config: Config by lazy {
    Log.d("TAG", "只加载一次")
    loadConfig()
}

// 2. observable:值变化监听
var name: String by Delegates.observable("初始值") { _, old, new ->
    Log.d("TAG", "name: $old -> $new")
}

// 3. 自定义委托:Map 做属性存储(解析配置用)
class Person(map: Map<String, Any?>) {
    val name: String by map
    val age: Int by map
}
```

**类委托**:`by` 把接口实现转给内部对象 —— 装饰器模式一行搞定:

```kotlin
class LoggingList<T>(private val inner: MutableList<T>) : MutableList<T> by inner {
    override fun add(element: T): Boolean {
        Log.d("TAG", "add: $element")
        return inner.add(element)
    }
}
```

> Android 里的应用:`by viewModels()`、`by lazy`、DataStore 的 `by preferencesDataStore`、Compose 的 `by mutableStateOf`——全是属性委托,学完协程和 Compose 后会反复遇到。

---

## 2.4 异常与 Result

```kotlin
// try 是表达式
val n = "123".toIntOrNull() ?: 0          // 安全转换,不抛异常

try {
    risky()
} catch (e: IOException) {
    Log.e("TAG", "IO 失败", e)
} finally {
    cleanup()
}

// Kotlin 没有受检异常(不用 throws 声明);
// 表达"成功或失败"推荐用 Result 或自定义密封类:
sealed interface ApiResult<out T> {
    data class Success<T>(val data: T) : ApiResult<T>
    data class Failure(val code: Int, val message: String) : ApiResult<Nothing>
}

// 标准库 Result<T>(协程与 Flow 内部大量使用)
runCatching { risky() }
    .onSuccess { println(it) }
    .onFailure { println(it.message) }
```

> 业务里二选一:简单场景 `runCatching`/`Result`;需要携带业务错误码时用自定义 `sealed interface`(第 07 章网络层会实际用到)。

---

## 2.5 协程入门:换一种方式写异步

**问题**:Android 主线程不能做耗时操作(网络、数据库),否则 ANR。Java 时代的方案是回调地狱或 RxJava 学习曲线陡峭。协程用**同步写法**表达异步:

```kotlin
suspend fun getUser(id: Long): User {       // suspend = 可挂起函数
    delay(1000)                             // 挂起 1 秒(不阻塞线程!)
    return User(id, "Tom")
}

suspend fun loadPage(): Page {
    val user = getUser(1)                   // 看起来是顺序执行
    val posts = getPosts(user)              // 实际等待期间线程被释放去干别的
    return Page(user, posts)
}
```

**launch / async 与作用域**:

```kotlin
// 协程必须在 CoroutineScope 里启动
scope.launch {                    // launch:启动协程,不关心返回值(类比为"开个任务")
    doWork()
}

scope.launch {
    val a = async { fetchA() }    // async:并发执行并返回结果
    val b = async { fetchB() }    // 两个请求并发进行!
    show(a.await() + b.await())   // await 等待结果
}
```

**调度器**:指定协程跑在哪个线程:

```kotlin
scope.launch(Dispatchers.Main) {          // 主线程:更新 UI
    val data = withContext(Dispatchers.IO) {   // 切到 IO 线程池做耗时操作
        readBigFile()
    }                                          // withContext 返回后自动切回 Main
    showData(data)
}
```

**结构化并发**(协程的灵魂):协程有父子关系,父协程取消时子协程全部取消,异常向上传播,不会泄漏——类比:Activity 里启动的协程随 Activity 销毁自动取消,不会在页面销毁后还去更新 UI。

> 本节是"会用"级别。原理、异常传播、冷热流等深入内容见 [09 并发编程](09-并发编程-协程与Flow.md)。

---

## 2.6 Flow 入门:异步数据流

Flow 是协程版的"Observable"——**一段可以按顺序发出多个值的异步代码**:

```kotlin
fun countdown(): Flow<Int> = flow {
    for (i in 10 downTo 1) {
        emit(i)               // 发出一个值
        delay(1000)
    }
}

// 收集(必须在协程里)
scope.launch {
    countdown().collect { value -> render(value) }
}

// 操作符:链式处理
scope.launch {
    searchFlow
        .debounce(300)                  // 防抖:停止输入 300ms 才处理
        .filter { it.isNotBlank() }
        .distinctUntilChanged()         // 值没变就不重复处理
        .map { query -> api.search(query) }
        .collect { result -> render(result) }
}
```

记住三个角色,第 08/09 章会大量使用:

- **普通 `flow {}`**:冷流,有订阅者才开始执行;
- **`StateFlow`**:热流,永远持有"当前值",UI 状态首选;
- **`SharedFlow`**:热流,事件广播(如"弹一次 toast")。

---

## 2.7 本章练习

1. 写一个高阶函数 `fun <T> measure(name: String, block: () -> T): T`,打印 block 执行耗时并返回结果。
2. 用 `reified` 写扩展 `fun Bundle.put(key: String, value: Any)`,内部按 value 类型选择 `putInt/putString/putLong`。
3. 用 `lazy` + `Delegates.observable` 实现一个简易配置中心:首次访问加载配置,任何字段变化时打印 diff。
4. 协程练习:`suspend fun loadDashboard()` 并发请求"用户信息、未读消息数、推荐列表"三个接口(用 `async`),全部完成后组装成一个 data class 返回;再用 `withTimeout(3000)` 包一层,超时抛异常要能捕获。
5. Flow 练习:实现 `fun ticker(intervalMs: Long): Flow<Int>`(每隔 intervalMs 发出递增数字),然后写 `combine` 把两个 ticker 合并输出。

---

## 2.8 自测清单

- [ ] inline 函数解决什么问题?lambda 里 `return` 的行为差异
- [ ] `out`/`in` 型变是什么意思,`List` 为什么是协变的
- [ ] `by lazy` 的线程安全与使用场景
- [ ] suspend 函数"挂起而不阻塞"是什么意思
- [ ] `launch` 和 `async` 的区别
- [ ] 冷流和热流的区别;StateFlow 和 SharedFlow 各适合什么

→ 下一章:[03 Android 核心组件与生命周期](03-Android核心组件与生命周期.md)
