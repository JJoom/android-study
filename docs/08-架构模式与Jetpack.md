# 第 08 章 架构模式与 Jetpack

> **学完本章你能**:理解 Android 架构从 MVC 到 MVI 的演进逻辑,掌握 AAC 核心组件(Lifecycle / ViewModel / LiveData / SavedStateHandle),能实现一套标准的 MVI + Repository 分层架构。

---

## 8.1 为什么需要架构

Activity 一把梭(网络、数据库、UI 全写里面)的问题:**生命周期短暂**(旋转就重建)、**不可测试**、**不可维护**。架构的本质只有一个:**把"会死的东西"和"稳定的东西"分开**——UI 层随生命周期重建,数据层长期存活。

**官方推荐分层**(Google 官方架构指南):

```text
UI 层(Activity/Fragment/Compose)  —— 展示状态、转发用户事件
    ↓ 状态(state)下行 / 事件(event)上行
ViewModel(状态持有者,配置变更后存活)
    ↓ 调用
Data 层(Repository —— 数据的唯一入口)
    ↓ 分发
DataSource(远程:Retrofit / 本地:Room、DataStore)
(Domain 层可选:复杂业务时放 UseCase/业务对象,简单项目可省)
```

铁律:**事件只能向上,状态只能向下(单向数据流 UDF)**;每层只依赖它的下一层。

---

## 8.2 模式演进:MVC → MVP → MVVM → MVI

| 模式 | 结构 | 问题 | 现状 |
|---|---|---|---|
| MVC | Activity 兼当 C/V | 耦合、不可测 | 已淘汰 |
| MVP | Presenter 接口回调持有 View | 接口爆炸、内存泄漏风险 | 存量遗留 |
| MVVM | ViewModel + 观察者(LiveData)双向观察 | 多个 LiveData 来源不清晰、易竞态 | 主流之一 |
| **MVI** | 单一 UiState + Intent 意图 + 纯函数 reduce | 样板代码略多 | **Compose 时代主流** |

MVI 与 Compose 天然契合:Compose 就是"UI = f(state)",单一状态对象正好喂给 Compose。**本课程主推 MVI,MVVM 能看懂即可**(两者本质都是 UDF,MVI 更严格)。

---

## 8.3 AAC 核心组件

### Lifecycle:生命周期感知

```kotlin
// 观察"UI 可见可交互"再开始收集 Flow —— 协程安全版
lifecycleScope.launch {
    repeatOnLifecycle(Lifecycle.State.STARTED) {
        viewModel.uiState.collect { render(it) }
    }
}
// Compose 版:collectAsStateWithLifecycle() 内部就是这个逻辑
```

### ViewModel:状态持有者

```kotlin
class PostViewModel(private val repo: PostRepository) : ViewModel() {

    // 旋转屏幕不丢的配置:SavedStateHandle
    // (进程被杀重建后也能恢复临时状态)
    private val savedState: SavedStateHandle,
    // 实际写在主构造器里:
    // class PostViewModel(repo: PostRepository, savedState: SavedStateHandle) : ViewModel()
}
```

关键性质:

- **配置变更(旋转、深色模式切换)存活**——UI 重建后拿回同一个 ViewModel,数据不重加载;
- **作用域**:属于它的 `ViewModelStoreOwner`(Activity/Fragment/导航目的地)。`by viewModels()` / Compose 的 `hiltViewModel()`;
- **进程被杀不存活**——临时 UI 状态配合 `SavedStateHandle` 兜底(第 03 章的状态保存三兄弟:Bundle / ViewModel / SavedStateHandle);
- 不要持有 Context(View)、不要启动无限期协程(用 `viewModelScope`,页面销毁自动取消)。

### LiveData vs StateFlow

| | LiveData | StateFlow |
|---|---|---|
| 生态 | 旧、仅 Android | Kotlin 通用、协程原生 |
| 空值/初值 | 可空 | 必须有初值 |
| 粘性 | 是 | 是 |
| **结论** | 读懂存量代码 | **新项目一律 StateFlow + `collectAsStateWithLifecycle`** |

---

## 8.4 MVI 完整实现模板(背下来,毕业项目直接用)

四件套:**UiState(唯一状态)+ UiIntent(用户意图)+ UiEvent(一次性事件)+ ViewModel(reducer)**:

```kotlin
// 1. 状态:唯一数据源,UI 的完整快照
data class PostListUiState(
    val isLoading: Boolean = false,
    val posts: List<Post> = emptyList(),
    val error: String? = null,
    val endReached: Boolean = false,
)

// 2. 意图:用户能做的所有事
sealed interface PostListIntent {
    data object Refresh : PostListIntent
    data object LoadMore : PostListIntent
    data class ToggleLike(val postId: Long) : PostListIntent
}

// 3. 一次性事件:toast、导航(不能放进 state,否则状态重复时 toast 弹两次)
sealed interface PostListEvent {
    data class ShowToast(val message: String) : PostListEvent
}

// 4. ViewModel
@HiltViewModel
class PostListViewModel @Inject constructor(
    private val repo: PostRepository,
) : ViewModel() {

    private val _uiState = MutableStateFlow(PostListUiState())
    val uiState: StateFlow<PostListUiState> = _uiState.asStateFlow()   // 只读暴露

    private val _events = Channel<PostListEvent>(Channel.BUFFERED)
    val events = _events.receiveAsFlow()

    fun dispatch(intent: PostListIntent) {
        when (intent) {                       // reduce:状态纯函数收敛
            PostListIntent.Refresh -> refresh()
            PostListIntent.LoadMore -> loadMore()
            is PostListIntent.ToggleLike -> toggleLike(intent.postId)
        }
    }

    private fun refresh() = viewModelScope.launch {
        _uiState.update { it.copy(isLoading = true, error = null) }
        when (val r = repo.refresh()) {
            is ApiResult.Success -> _uiState.update {
                it.copy(isLoading = false, posts = r.data)
            }
            is ApiResult.Failure -> {
                _uiState.update { it.copy(isLoading = false, error = r.message) }
                _events.send(PostListEvent.ShowToast(r.message))
            }
        }
    }
}
```

UI 层(Compose)绑定:

```kotlin
@Composable
fun PostListScreen(viewModel: PostListViewModel = hiltViewModel()) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()

    LaunchedEffect(Unit) {                          // 收集一次性事件
        viewModel.events.collect { event ->
            when (event) {
                is PostListEvent.ShowToast -> /* snackbar */ Unit
            }
        }
    }

    if (state.isLoading) LoadingIndicator()
    state.error?.let { ErrorBanner(it) }
    LazyColumn {
        items(state.posts, key = { it.id }) { PostCard(it) }
    }
}
```

---

## 8.5 数据流整合:数据库 → Flow → StateFlow

最常见的一条数据链路(离线优先):

```kotlin
// Repository:DAO Flow 自动驱动,刷新只负责"同步数据进库"
class PostRepository(private val dao: PostDao, private val api: PostApi) {
    val posts: Flow<List<Post>> = dao.observeAll().map { list -> list.map(PostEntity::toPost) }

    suspend fun refresh(): ApiResult<Unit> = try {
        dao.upsertAll(api.fetchPosts().data.orEmpty().map(PostDto::toEntity))
        ApiResult.Success(Unit)
    } catch (e: IOException) { ApiResult.Failure(-1, "网络不可用") }
}

// ViewModel:把 Flow 转成 StateFlow —— stateIn 三参数是标准写法
val uiState: StateFlow<PostListUiState> =
    repo.posts
        .map { PostListUiState(posts = it) }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5_000),   // 无人订阅 5 秒后停止上游
            initialValue = PostListUiState(isLoading = true),
        )
```

`WhileSubscribed(5000)` 的含义要能讲清楚:界面 onStop 停止收集(省电、断开数据库监听),5 秒内的旋转重建直接复用热数据不重新加载。

---

## 8.6 本章练习

1. 把第 06 章的笔记 App 重构为 MVI:`NoteListUiState + NoteListIntent`,列表页零业务逻辑,只 collect 状态、dispatch 意图。
2. 给笔记 App 增加"搜索"意图:输入防抖 300ms(Flow `debounce`)后查询 Room,注意用 `flatMapLatest` 切换查询流。
3. 实现"事件队列"体验验证:连续两次点击"删除"失败时 toast 只弹该弹的次数(用 Channel,不放入 UiState)。
4. 在详情页里使用 `SavedStateHandle`:保存"滚动位置 + 展开状态",旋转屏幕后恢复(模拟进程被杀可开"不保留活动"测试)。
5. 画图题:画出你的笔记 App 的完整数据流(Compose → ViewModel → Repository → DAO/Network 的往返箭头),检查是否每条都遵守"事件上行、状态下行"。

---

## 8.7 自测清单

- [ ] 为什么 ViewModel 能在旋转后存活,而 Activity 不能;进程被杀后呢
- [ ] UiState 里为什么不能放 toast/导航这类事件
- [ ] `stateIn` 三个参数的含义;`WhileSubscribed(5000)` 解决什么问题
- [ ] Repository 的"单一数据源"是什么,好处是什么
- [ ] MVVM 和 MVI 的核心差异;为什么 Compose 时代偏爱 MVI
- [ ] Domain 层什么时候才值得引入

→ 下一章:[09 并发编程:协程与 Flow](09-并发编程-协程与Flow.md)
