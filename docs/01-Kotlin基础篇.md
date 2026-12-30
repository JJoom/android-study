# 第 01 章 Kotlin 基础篇

> **学完本章你能**:熟练使用 Kotlin 的语法核心——变量、函数、控制流、空安全、集合、类与对象、扩展函数、Lambda,能独立写出几百行的业务逻辑代码。

Kotlin 是 Google 官方首选的 Android 开发语言。相比 Java 的三大核心优势:**空安全**(编译期消灭 NPE)、**简洁**(少 40% 代码)、**协程**(优雅的异步,第 09 章深入)。

---

## 1.1 变量与基本类型

```kotlin
val name = "Android"        // val = 只读(相当于 final),优先使用
var count = 0               // var = 可变变量
count = 1

val age: Int = 18           // 类型写在冒号后;类型可推断时可省略
val pi = 3.14159            // Double
val flag = true             // Boolean
val c: Char = 'A'

val big: Long = 10_000_000L // Long,下划线提高可读性
val f = 1.5f                // Float

// Kotlin 没有基本类型与包装类型之分,统一是对象;
// 编译器会在性能关键处自动使用 Java 基本类型,无需关心。
```

**字符串模板**——比字符串拼接好用得多:

```kotlin
val user = "Tom"
println("你好, $user")                    // 直接嵌变量
println("1 + 1 = ${1 + 1}")               // 表达式加大括号
```

**数字类型转换必须显式**(不像 Java 可隐式):`val l: Long = i.toLong()`,`"123".toInt()`。

---

## 1.2 函数

```kotlin
// 标准写法:fun 函数名(参数: 类型): 返回类型
fun add(a: Int, b: Int): Int {
    return a + b
}

// 单表达式函数:函数体只有一句时可省略大括号和 return
fun add2(a: Int, b: Int): Int = a + b

// 默认参数:调用方可省略
fun greet(name: String, greeting: String = "Hello") = "$greeting, $name"
greet("Tom")                    // Hello, Tom
greet("Tom", "Hi")              // Hi, Tom

// 命名参数:跳过中间参数,可读性大增
greet(name = "Jerry", greeting = "早上好")

// Unit = 无返回值(可省略)
fun log(msg: String) { println(msg) }
```

> 对比 Java:没有默认参数和命名参数,只能靠方法重载堆代码。Kotlin 里重载需求大幅减少。

---

## 1.3 控制流

**if 是表达式**(有返回值):

```kotlin
val max = if (a > b) a else b
```

**when 是增强版 switch,也是表达式**——Kotlin 里用得极多:

```kotlin
fun describe(x: Any): String = when (x) {
    1 -> "一"
    in 2..9 -> "个位数"             // 范围判断
    is String -> "字符串,长度 ${x.length}"  // 类型判断 + 智能转换
    else -> "其他"
}

// 无 subject 的 when:替代 if-else if 链
val msg = when {
    age < 18 -> "未成年"
    age < 60 -> "成年人"
    else -> "老年"
}
```

**循环与范围**:

```kotlin
for (i in 1..10) { }        // 1 到 10(含)
for (i in 0 until 10) { }   // 0 到 9(不含 10)
for (i in 10 downTo 1 step 2) { }   // 倒序步进
for ((index, value) in list.withIndex()) { }   // 带下标
while (condition) { }
list.forEach { item -> println(item) }
```

---

## 1.4 空安全(Kotlin 最重要的特性)

每个类型分为**可空**(`String?`)和**非空**(`String`)两种,编译器强制你处理 null:

```kotlin
var a: String = "abc"
// a = null                // 编译错误:非空类型不能为 null

var b: String? = "abc"
b = null                  // OK

// val len: Int = b.length     // 编译错误:可能为 null,必须处理
```

处理 null 的工具箱:

```kotlin
b?.length                  // 安全调用:b 为 null 时整个表达式为 null,不崩溃
b?.length ?: 0             // Elvis 运算符:为 null 时给默认值
b!!.length                 // 断言非空:为 null 时抛 NPE —— 尽量不要用!
b?.let { it.length }       // 非 null 时才执行 let 代码块

// 提前返回模式(业务代码高频):
fun process(user: User?): String {
    val u = user ?: return "unknown"     // 为 null 就直接返回
    return u.name                        // 之后 u 是非空的
}

// lateinit:推迟初始化的非空 var(仅用于 var,不能是基本类型)
private lateinit var adapter: MyAdapter
```

> **为什么重要**:Android 开发里大量对象有生命周期(Activity 销毁、View 未创建),空安全让"空指针崩溃"在**编译期**就被抓住,这是 Kotlin 相比 Java 最实在的收益。接口/JSON 解析得来的数据字段,默认声明为可空更安全。

---

## 1.5 集合与常用操作

```kotlin
// 三大集合,各分"只读"与"可变"两套接口
val list: List<String> = listOf("a", "b", "c")       // 只读 List
val mList: MutableList<String> = mutableListOf()     // 可变
mList.add("x")

val set = setOf(1, 2, 3)
val map = mapOf("name" to "Tom", "age" to 18)        // to 创建 Pair
val mMap = mutableMapOf<String, Int>()
mMap["count"] = 1                                    // 下标语法读写

// 遍历 map
for ((key, value) in map) { }
```

**集合操作符**(函数式风格,Android 里天天用):

```kotlin
data class Person(val name: String, val age: Int)

val people = listOf(
    Person("Tom", 18), Person("Jerry", 25), Person("Amy", 25)
)

people.filter { it.age >= 20 }          // 过滤 → [Jerry, Amy]
people.map { it.name }                  // 转换 → [Tom, Jerry, Amy]
people.first { it.age == 25 }           // 第一个匹配(没有则抛异常)
people.firstOrNull { it.age == 99 }     // 找不到返回 null(更安全)
people.any { it.age > 20 }              // 是否存在 → true
people.groupBy { it.age }               // 按年龄分组 → Map<Int, List<Person>>
people.sortedByDescending { it.age }    // 排序
people.sumOf { it.age }                 // 求和
people.associateBy { it.name }          // 转 Map<name, Person>
people.count { it.age == 25 }           // 计数
```

> **性能提示**:连续链式调用会产生中间集合;数据量大且追求性能时用 `asSequence()` 转序列化惰性求值,或用 for 循环。日常列表(<几百条)直接链式调用,可读性优先。

---

## 1.6 类与对象

```kotlin
// 主构造器直接写在类名后,属性直接在构造器里声明 —— 最常用写法
class User(val id: Long, val name: String, var age: Int) {
    init {
        // 初始化代码块,主构造器逻辑放这
        require(age >= 0) { "年龄不能为负" }
    }

    fun adult(): Boolean = age >= 18
}

// 继承:类默认 final,可继承必须标 open;构造器用 : 调用父类
open class Animal(val name: String)
class Dog(name: String) : Animal(name)

// 接口与实现
interface Clickable {
    fun onClick()
    fun showLog() = println("clicked")     // 接口可以有默认实现
}
class Button : Clickable {
    override fun onClick() { println("按钮被点击") }
}

// 抽象类
abstract class BaseService {
    abstract fun execute()
    fun common() { println("公共逻辑") }
}
```

**可见性修饰符**:`public`(默认)/ `private` / `protected` / `internal`(模块内可见,工程化常用)。

### data class:数据载体(使用率极高)

```kotlin
data class User(val id: Long, val name: String)

val u1 = User(1, "Tom")
u1.copy(name = "Jerry")     // 浅拷贝并改字段 —— 不可变数据更新的标准手法
u1 == User(1, "Tom")        // 自动生成 equals(按值比较)
println(u1)                 // 自动生成 toString: User(id=1, name=Tom)
val (id, name) = u1         // 解构
```

网络接口返回的 JSON → 一律建成 data class。

### object:单例一步到位

```kotlin
object AppConfig {              // 线程安全的饿汉单例
    var theme: String = "light"
    fun log() { println("theme=$theme") }
}
AppConfig.log()
```

### companion object:类级别的成员(相当于 Java static)

```kotlin
class User private constructor(val id: Long) {
    companion object {
        fun create(id: Long) = User(id)   // 工厂方法
        const val MAX = 100                // 编译期常量
    }
}
User.create(1)
```

### sealed class:受限的类层次(UI 状态建模神器)

```kotlin
sealed interface UiState {
    data object Loading : UiState
    data class Success(val data: List<String>) : UiState
    data class Error(val message: String) : UiState
}

// when 处理 sealed 类型:编译器知道所有子类,不用写 else
fun render(state: UiState): String = when (state) {
    UiState.Loading -> "加载中"
    is UiState.Success -> "成功: ${state.data.size} 条"   // is 后可访问子类属性
    is UiState.Error -> "失败: ${state.message}"
}
```

### 枚举

```kotlin
enum class Status { LOADING, SUCCESS, ERROR }
```

---

## 1.7 扩展函数:不继承也能加方法

Kotlin 的招牌特性,给任何已有类添加新函数/属性(编译成静态方法,无性能损耗):

```kotlin
// 给 String 加一个"手机号脱敏"方法
fun String.maskPhone(): String =
    if (length == 11) "${substring(0, 3)}****${substring(7)}" else this

"13812345678".maskPhone()    // "138****5678"

// 给 View 加防重复点击(真实项目必备扩展)
fun View.onSingleClick(interval: Long = 500, action: (View) -> Unit) {
    var lastTime = 0L
    setOnClickListener { v ->
        val now = System.currentTimeMillis()
        if (now - lastTime >= interval) { lastTime = now; action(v) }
    }
}

// 给 Long(毫秒)格式化时间
fun Long.toDateString(): String =
    SimpleDateFormat("yyyy-MM-dd", Locale.getDefault()).format(Date(this))
```

> 阅读第三方库源码时会看到大量扩展,理解:扩展函数**不能**访问类的 private 成员,本质上编译后是"第一个参数为该类型的静态函数"。

---

## 1.8 Lambda 与函数类型

函数在 Kotlin 里是**一等公民**,可以存进变量、当参数传递:

```kotlin
// 函数类型:(参数类型) -> 返回类型
val sum: (Int, Int) -> Int = { a, b -> a + b }
sum(1, 2)                            // 3

// 无参数用 () -> Unit,单参数可用 it
val double: (Int) -> Int = { it * 2 }

// 函数作为参数 —— 高阶函数
fun onClick(listener: (Int) -> Unit) { listener(100) }
onClick { code -> println("点击了 $code") }     // 尾随 lambda:最后一个参数是函数时可写在括号外
```

**作用域函数**:五个高频内置扩展,统一记住使用场景:

| 函数 | 引用方式 | 返回值 | 典型场景 |
|---|---|---|---|
| `let` | `it` | lambda 结果 | 非空时执行、转换值 |
| `run` | `this` | lambda 结果 | 对象计算 |
| `with` | `this` | lambda 结果 | 对同一对象连续操作 |
| `apply` | `this` | **对象本身** | **构建/配置对象** |
| `also` | `it` | **对象本身** | 附加副作用(打日志) |

```kotlin
// apply:链式构建对象,Android 里最常见的用法
val intent = Intent(context, DetailActivity::class.java).apply {
    putExtra("id", 100L)
    putExtra("title", "详情")
}
startActivity(intent)

// let:判空后使用
user?.let { updateUI(it) }

// also:调试打印不影响链路
listOf(1, 2, 3).filter { it > 1 }.also { Log.d("TAG", "$it") }.map { it * 2 }
```

---

## 1.9 常见坑

1. **`==` 与 `===`**:`==` 比较值(等于 Java 的 `equals`),`===` 比较引用。日常用 `==` 即可。
2. **平台类型**:调用 Java API 时返回值可空性未知,IDE 不提示时自己警惕 null。
3. **可变集合当参数**:函数参数如果接收 `MutableList`,调用方数据可能被改;优先接收只读 `List`。
4. **data class 与协程/缓存**:data class 的 `copy` 是浅拷贝,嵌套对象仍是同一引用。
5. **`!!` 滥用**:出现 `!!` 基本意味着设计有问题,改用 `?.` / `?:` / `lateinit`。

---

## 1.10 本章练习

1. 写一个 `Employee`(姓名、部门、薪资)data class;创建 10 条数据,用集合操作符完成:找出薪资前 3 名、按部门分组并统计各组平均薪资、把所有人姓名格式化为"张三(研发部)"。
2. 写扩展函数:`String.isValidEmail()`(正则)、`Double.toMoney()`(保留两位小数,四舍五入)、`List<Int>.second()`(返回第二个元素,越界返回 null)。
3. 用 sealed class 建模"下载状态"(未开始/进行中(进度)/暂停/失败(原因)/完成(文件路径)),写一个 `when` 函数输出每个状态的中文描述。
4. 用 `object` 实现一个简单计数器单例;用 `companion object` 实现工厂方法 `User.from(name: String)`。
5. 综合:**命令行联系人管理程序**——支持添加、按姓名模糊搜索、删除、列出全部(按拼音或姓名排序)、数据用 `MutableMap` 保存在内存。入口用 `while(true)` 循环读命令(`readLine()`)。

---

## 1.11 自测清单

- [ ] `val` 和 `var`、`List` 和 `MutableList` 的区别
- [ ] `?.`、`?:`、`!!`、`lateinit` 分别什么场景用
- [ ] data class 自动生成了哪些东西
- [ ] sealed class 解决什么问题,和 enum 区别(enum 每个值是单例、不能携带不同字段;sealed 子类可以)
- [ ] `apply` 和 `let` 返回值的区别
- [ ] 扩展函数的原理(编译成什么)

→ 下一章:[02 Kotlin 进阶篇](02-Kotlin进阶篇.md)
