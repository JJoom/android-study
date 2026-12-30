# 第 05 章 UI 篇:Jetpack Compose

> **学完本章你能**:用 Compose 构建完整页面——声明式 UI、状态驱动重组、导航、动画、Material 3 主题;理解"状态 → UI"的单向数据流,这是现代 Android UI 的核心思想。

Compose 是 Google 官方新一代 UI 框架:**用 Kotlin 函数描述界面,数据变化时自动刷新**。没有 XML、没有 findViewById、没有手动 notify,一切围绕"**状态驱动**"。

---

## 5.1 第一个 Compose 界面

```kotlin
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {                       // 进入 Compose 世界
            ShiguangTheme {                // 主题(见 5.5)
                CounterScreen()
            }
        }
    }
}

@Composable
fun CounterScreen() {
    var count by remember { mutableStateOf(0) }        // ① 状态
    Column(
        modifier = Modifier.fillMaxSize(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Text("点击了 $count 次")                        // ② UI 是状态的函数
        Button(onClick = { count++ }) {                // ③ 事件改状态
            Text("点我")
        }
    }
}
```

心法:**UI = f(state)**。你永远不"改 UI",你只改状态,Compose 自动重新执行受影响的函数(**重组 recomposition**)刷新界面。

---

## 5.2 状态管理:remember / 状态提升

```kotlin
// remember:重组时保持值;mutableStateOf:让 Compose 感知变化
var name by remember { mutableStateOf("") }
// rememberSaveable:连配置变更/进程重建都能保住(等价 onSaveInstanceState)
var draft by rememberSaveable { mutableStateOf("") }

// 状态提升(State Hoisting):组件不持有状态,由调用方传入 —— Compose 的核心设计模式
@Composable
fun LoginInput(
    value: String,                       // 状态下行
    onValueChange: (String) -> Unit,     // 事件上行
    modifier: Modifier = Modifier,       // modifier 永远是第一个可选参数
) {
    TextField(value = value, onValueChange = onValueChange, modifier = modifier)
}

// 页面层集中持有状态
@Composable
fun LoginScreen(viewModel: LoginViewModel = hiltViewModel()) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()   // 来自 ViewModel 的状态
    LoginInput(value = state.email, onValueChange = viewModel::onEmailChange)
}
```

**状态放哪**:局部交互状态(如输入框聚焦)放组件内;跨组件/需要持久/来自业务层的状态放 ViewModel(第 08 章)。

---

## 5.3 布局与 Modifier

```kotlin
Column(verticalArrangement = Arrangement.spacedBy(8.dp)) { }   // 纵向
Row(horizontalArrangement = Arrangement.SpaceBetween) { }      // 横向
Box(contentAlignment = Alignment.Center) { }                   // 层叠
// LazyColumn / LazyRow:等价 RecyclerView,按需组合,列表必用
LazyColumn {
    items(posts, key = { it.id }) { post -> PostCard(post) }
    item { Footer() }
}
// LazyVerticalStaggeredGrid:瀑布流(毕业项目首页)
LazyVerticalStaggeredGrid(
    columns = StaggeredGridCells.Fixed(2),
    modifier = Modifier.fillMaxSize(),
) {
    items(posts, key = { it.id }) { PostCard(it) }
}
```

**Modifier 是声明"外观与行为"的链式配置,顺序有意义**(越靠后越内层):

```kotlin
Text(
    "标题",
    modifier = Modifier
        .fillMaxWidth()              // 占满宽度
        .padding(horizontal = 16.dp) // 内边距(写在不同位置效果不同!)
        .clickable { /* 整行可点 */ }
        .background(MaterialTheme.colorScheme.surface)
)
```

常用:`padding / fillMaxWidth / size / width / heightIn / weight(1f) / clip(RoundedCornerShape) / border / shadow / background / align`。图片加载用 **Coil**:`AsyncImage(model = url, contentDescription = null, contentScale = ContentScale.Crop)`。

---

## 5.4 重组(Recomposition)与性能要点

重组是**智能的**:只有读取了变化状态的代码块会重新执行。但有纪律:

```kotlin
// 1. 稳定性:参数是 stable(不可变/可比较)类型,Compose 才能跳过无谓重组
data class Post(val id: Long, val title: String)     // data class 全 val → stable ✔
// List 是接口,编译器视为"可能不稳定" → 用 ImmutableList(kotlinx.collections.immutable)
// 或参数全部传基本类型/String

// 2. 列表必须给 key,插入删除时才不会错位重组
items(posts, key = { it.id }) { ... }

// 3. 避免在组合期间做副作用/重计算,用 remember 缓存
val filtered by remember(posts) { derivedStateOf { posts.filter { it.liked } } }

// 4. 高频读取下沉(读到最小范围)
Box {                                     // 不要在整个 Box lambda 里读状态
    val progress by animState
    ProgressBar(progress)                 // 只让 ProgressBar 重组
}
```

调试工具:Layout Inspector 的重组计数;编译器指标(compose compiler metrics)看稳定性——高级内容,性能章节会回顾。

---

## 5.5 主题与 Material 3

模板生成的 `Theme.kt / Color.kt / Type.kt` 就是主题系统:

```kotlin
MaterialTheme(
    colorScheme = if (isDark) DarkColors else LightColors,   // 深色模式一键切换
    typography = AppTypography,
) {
    // 内部所有组件自动继承:
    Text("hi", color = MaterialTheme.colorScheme.primary)    // 永远别写死颜色
}
```

- 支持动态取色(Android 12+ Material You,`dynamicLightColorScheme`);
- 颜色/字号全部走主题,深色模式免费获得;
- Scaffold 标准页面骨架:`topBar / bottomBar / snackbarHost / floatingActionButton`。

```kotlin
Scaffold(
    topBar = { TopAppBar(title = { Text("拾光") }) },
    bottomBar = { NavigationBar { /* Tab */ } },
    snackbarHost = { SnackbarHost(state) },
) { innerPadding ->                                       // 注意用 innerPadding 避免重叠
    MainContent(Modifier.padding(innerPadding))
}
```

---

## 5.6 导航 Navigation Compose

```kotlin
@Composable
fun AppNavHost(navController: NavHostController = rememberNavController()) {
    NavHost(navController, startDestination = Route.Feed) {
        composable(Route.Feed) {
            FeedScreen(onOpenPost = { id ->
                navController.navigate(Route.postDetail(id))
            })
        }
        composable(Route.PostDetail, arguments = listOf(navArgument("id") { type = NavType.LongType })) { entry ->
            val id = entry.arguments?.getLong("id") ?: return@composable
            PostDetailScreen(id)
        }
        composable(Route.Publish) { PublishScreen() }
        composable(Route.Profile) { ProfileScreen() }
    }
}

object Route {
    const val Feed = "feed"
    const val Publish = "publish"
    const val Profile = "profile"
    fun postDetail(id: Long) = "post/$id"
}
```

- 返回:`navController.popBackStack()`;跳过再返回:`popUpTo` + `launchSingleTop`(登录完成后清栈,防止按返回回到登录页);
- Tab 与二级页共用一个 NavHost,底部 Tab 切换用 `saveState/restoreState` 保住各 Tab 状态。

---

## 5.7 动画

```kotlin
// 状态驱动动画:值变了自动过渡
val expanded by remember { mutableStateOf(false) }
val height by animateDpAsState(if (expanded) 200.dp else 80.dp, label = "h")
Box(Modifier.height(height))

// 出入场
AnimatedVisibility(visible = show) {
    Text("出现/消失自带动画")
}

// 跨布局动画(元素在两个页面/位置间飞行):Modifier.sharedBounds / SharedTransitionLayout
// (Compose 1.7+ 的共享元素转场,毕业项目详情页封面飞入效果用它)

// 无限循环:rememberInfiniteTransition;复杂手势驱动:Animatable + animateTo
```

原则:**优先用状态驱动动画**,而不是命令式 start/stop——这正是声明式 UI 的优势。

---

## 5.8 副作用(Side Effect)——最容易出错的点

组合函数可能被反复执行,**"读状态就会重组"**,所以不能在组合里随便写逻辑:

```kotlin
@Composable
fun PostDetailScreen(id: Long, viewModel: DetailViewModel = hiltViewModel()) {
    // 1. LaunchedEffect:key 变化时重启协程 —— 发起一次性异步任务
    LaunchedEffect(id) { viewModel.load(id) }

    // 2. 一次性事件(toast/导航)不要放进状态,用 Channel/SharedFlow 收集
    val context = LocalContext.current
    LaunchedEffect(Unit) {
        viewModel.events.collect { event ->
            when (event) {
                is UiEvent.ShowToast -> Toast.makeText(context, event.msg, Toast.LENGTH_SHORT).show()
                UiEvent.NavigateBack -> navController.popBackStack()
            }
        }
    }

    // 3. DisposableEffect:需要清理的资源(监听器、广播)
    DisposableEffect(Unit) {
        val receiver = registerSomething()
        onDispose { unregister(receiver) }
    }

    // 4. rememberCoroutineScope:在回调(非组合期)里启动协程
    val scope = rememberCoroutineScope()
    Button(onClick = { scope.launch { listState.animateScrollToItem(0) } }) { Text("回顶部") }
}
```

**禁忌**:在 `@Composable` 函数体里直接 `launch {}`、直接改别的状态、写文件、发请求——这些都必须装进上述副作用 API。

---

## 5.9 与 View 体系互操作

```kotlin
// Compose 里嵌旧 View(地图 SDK、WebView、旧自定义 View)
AndroidView(factory = { context -> MapView(context) }, update = { it.onResume() })

// 旧 View 里嵌 Compose
<androidx.compose.ui.platform.ComposeView android:id="@+id/compose_view" ... />
composeView.setContent { MyComposable() }
```

存量项目可以逐页迁移,互操作让迁移成本低——这也是企业敢引入 Compose 的原因。

---

## 5.10 本章练习

1. 实现登录页:邮箱/密码两个 TextField + 登录按钮;按钮在"邮箱合法且密码 ≥ 8 位"时才可点(用 `derivedStateOf`)。
2. 实现"待办清单"页面:LazyColumn 展示、复选框勾选划线、底部输入框新增、侧滑删除(找 `SwipeToDismissBox` 用法)、数据 `rememberSaveable`。
3. 把第 4 章练习 1 的"问题页头部"用 Compose 重写一遍,体会两套体系的差异。
4. 导航练习:三个页面 + 底部 NavigationBar,Tab 间切换保留滚动位置,从列表页进入详情页带参数。
5. 动画练习:卡片点击展开(高度 + 透明度过渡),列表项新增时自带入场动画(`animateItem()`)。

---

## 5.11 自测清单

- [ ] UI = f(state) 是什么意思,重组什么时候发生
- [ ] `remember` 与 `rememberSaveable` 区别
- [ ] 状态提升是什么,为什么要提升
- [ ] 什么时候必须用 LaunchedEffect / DisposableEffect / rememberCoroutineScope
- [ ] 列表为什么要传 key;不稳定参数对重组的影响
- [ ] Scaffold 的 innerPadding 是干什么的

→ 下一章:[06 数据存储篇](06-数据存储篇.md)
