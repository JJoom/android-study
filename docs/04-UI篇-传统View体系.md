# 第 04 章 UI 篇:传统 View 体系

> **学完本章你能**:熟练使用 ConstraintLayout 和常用控件,掌握 RecyclerView 列表开发,理解 View 的测量布局绘制与事件分发(面试高频),能编写简单的自定义 View 和动画。

新项目主推 Compose,但**存量项目(占企业项目大多数)、复杂控件、面试都绕不开 View 体系**,而且 Compose 的布局思想一脉相承——这章必须学扎实。

---

## 4.1 布局体系

一切 UI 从 `res/layout/*.xml` 开始,`setContentView()` 绑定。

**常用布局**:

| 布局 | 定位 | 建议 |
|---|---|---|
| `LinearLayout` | 线性排列(horizontal/vertical) | 简单一行/列;嵌套过深会伤性能 |
| `FrameLayout` | 层叠 | 常作容器/遮罩层 |
| `RelativeLayout` | 相对定位 | 被 ConstraintLayout 取代,能读懂即可 |
| `ConstraintLayout` | **约束布局,复杂页面首选** | 减少嵌套、性能好、配合 MotionLayout |

**ConstraintLayout 核心用法**(重点掌握):

```xml
<androidx.constraintlayout.widget.ConstraintLayout
    android:layout_width="match_parent" android:layout_height="match_parent">

    <!-- 头像:约束到父布局左上,margin 16dp -->
    <ImageView
        android:id="@+id/iv_avatar"
        android:layout_width="48dp" android:layout_height="48dp"
        android:layout_margin="16dp"
        app:layout_constraintStart_toStartOf="parent"
        app:layout_constraintTop_toTopOf="parent" />

    <!-- 标题:水平约束在头像右侧与父布局右侧之间;垂直方向顶对齐头像 -->
    <TextView
        android:id="@+id/tv_title"
        android:layout_width="0dp" android:layout_height="wrap_content"
        android:layout_marginStart="12dp" android:layout_marginEnd="16dp"
        app:layout_constraintStart_toEndOf="@id/iv_avatar"
        app:layout_constraintEnd_toEndOf="parent"
        app:layout_constraintTop_toTopOf="@id/iv_avatar"
        app:layout_constraintVertical_chainStyle="packed" />

    <!-- 一个 View 同时约束左右 → 水平居中;宽 0dp=match_constraint -->
</androidx.constraintlayout.widget.ConstraintLayout>
```

记住三个杀手锏:`0dp`(占满约束空间)、`guideline`(辅助线百分比定位)、`chain`(链式均分/包裹)。**原则:能用一层 ConstraintLayout 解决就不要嵌套第二层**。

**尺寸单位**:一律用 `dp`(与密度无关)和 `sp`(文字,跟随用户字体大小设置);不要用 `px`。

---

## 4.2 常用控件速览

```xml
<TextView  android:text="@string/title" android:textSize="16sp"
           android:textColor="?attr/colorPrimary" android:maxLines="1" android:ellipsize="end" />
<EditText  android:hint="请输入" android:inputType="textPassword" />
<ImageView android:src="@drawable/avatar" android:scaleType="centerCrop" />
<Button    android:text="提交" />
<CheckBox / SwitchCompat / RadioButton(RadioGroup) / SeekBar / ProgressBar />
```

**Material Components**(Google 官方组件库,直接获得 MD 风格):`MaterialButton`、`TextInputLayout + TextInputEditText`(带浮动标签的输入框)、`Chip`、`BottomSheetDialog`、`TabLayout + ViewPager2`、`NavigationRail`。表单输入一律用 `TextInputLayout`,自带错误提示:

```kotlin
tilEmail.error = "邮箱格式不正确"     // 一行完成错误态
```

---

## 4.3 RecyclerView:列表开发核心

所有"列表/流式页面"的基础(朋友圈、瀑布流、消息列表):

```kotlin
// 1. 数据模型 + DiffUtil 条目(自动算差量,高效刷新)
data class Feed(val id: Long, val title: String, val cover: String)

// 2. ListAdapter:比裸 RecyclerView.Adapter 更省心
class FeedAdapter : ListAdapter<Feed, FeedAdapter.VH>(DIFF) {

    companion object {
        val DIFF = object : DiffUtil.ItemCallback<Feed>() {
            override fun areItemsTheSame(a: Feed, b: Feed) = a.id == b.id
            override fun areContentsTheSame(a: Feed, b: Feed) = a == b   // data class 直接 ==
        }
    }

    class VH(val binding: ItemFeedBinding) : RecyclerView.ViewHolder(binding.root)

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int) =
        VH(ItemFeedBinding.inflate(LayoutInflater.from(parent.context), parent, false))

    override fun onBindViewHolder(holder: VH, position: Int) {
        val item = getItem(position)
        holder.binding.tvTitle.text = item.title
        holder.binding.root.setOnClickListener {
            onItemClickListener?.invoke(item)          // 回调给外部,Adapter 不做业务
        }
    }

    var onItemClickListener: ((Feed) -> Unit)? = null
}

// 3. 装配
binding.recycler.apply {
    layoutManager = LinearLayoutManager(context)                 // GridLayoutManager / StaggeredGridLayoutManager(瀑布流)
    adapter = feedAdapter
}
feedAdapter.submitList(listOf(...))                              // DiffUtil 自动动画刷新
```

要点:

- **ViewBinding**:每个布局自动生成 `XxxBinding` 类,替代 `findViewById`(`buildFeatures { viewBinding = true }`);
- 多类型列表:override `getItemViewType()`,或直接上多类型适配库(附录:BRVAH / MultiType);
- **不要在 Adapter 里做网络请求/写数据库**,回调出去,业务放 ViewModel;
- `notifyDataSetChanged()` 能不用就不用,交给 `submitList`。

---

## 4.4 View 绘制三部曲(原理级,面试必考)

每个 View 显示到屏幕要经历三步,**Activity 从 `setContentView` 到首帧,就是根节点递归执行这套流程**:

1. **`onMeasure(widthMeasureSpec, heightMeasureSpec)`** —— 量:根据父容器给的 MeasureSpec(模式 + 大小)决定自己的宽高;
2. **`onLayout(changed, l, t, r, b)`** —— 摆:确定子 View 的位置(ViewGroup 负责);
3. **`onDraw(canvas)`** —— 画:Canvas + Paint 真正绘制像素。

MeasureSpec 模式:`EXACTLY`(match_parent/精确 dp)、`AT_MOST`(wrap_content 的上限)、`UNSPECIFIED`。

**为什么自定义 View 要重写 `onMeasure`**:不重写时 `wrap_content` 表现得和 `match_parent` 一样——这是经典考题,原因是不重写就忽略 AT_MOST 的上限。

---

## 4.5 事件分发(原理级,面试必考)

一次触摸事件沿 **Activity → ViewGroup → View** 传递,三个关键方法:

```text
dispatchTouchEvent()   分发:每一层都会调用,事件的总入口
onInterceptTouchEvent() 拦截:仅 ViewGroup 有,返回 true 则自己消费
onTouchEvent()          消费:真正处理事件,返回 true 表示"我处理了"
```

规则速记:

- 事件是"隧道式下行、冒泡式上行":父先问要不要拦,不拦给子;子不处理(`onTouchEvent` 返回 false)则回传给父处理;
- **某 View 消费了 DOWN 事件,后续 MOVE/UP 才会继续给它**;DOWN 没人消费,整串事件交给 Activity 兜底;
- 子 View 想要后续事件但已被父拦截 → 调 `parent.requestDisallowInterceptTouchEvent(true)`(下拉刷新/轮播嵌套的经典处理);
- **滑动冲突**(列表嵌列表、横滑卡片里包纵滑图表):在外层 `onInterceptTouchEvent` 里按滑动方向判断是否拦截——方向由两次 MOVE 的 dx/dy 比较。

---

## 4.6 属性动画

```kotlin
// ViewPropertyAnimator:View 快捷动画(推荐)
ivAvatar.animate().translationX(100f).alpha(1f).scaleX(1.2f)
    .setDuration(300).setInterpolator(FastOutSlowInInterpolator()).start()

// ObjectAnimator:对任意对象任意属性
ObjectAnimator.ofFloat(view, "translationY", 0f, -50f, 0f).apply {
    duration = 600; repeatCount = 2; start()
}

// ValueAnimator:只产出数值,自己监听后设置属性(最灵活)
ValueAnimator.ofInt(0, 100).apply {
    duration = 1000
    addUpdateListener { anim -> progressBar.progress = anim.animatedValue as Int }
    start()
}
```

> 复杂动效(带骨骼/路径)用 **Lottie**:设计师 AE 导出 JSON,一行代码加载。别手写复杂动画。

---

## 4.7 自定义 View 实战模板

以"圆环进度条"为例,覆盖自定义 View 的标准四步:

```kotlin
class RingView @JvmOverloads constructor(
    context: Context, attrs: AttributeSet? = null, defStyleAttr: Int = 0
) : View(context, attrs, defStyleAttr) {

    // 1. 读自定义属性(res/values/attrs.xml 里声明 declare-styleable)
    private val ringColor: Int
    private var progress = 0f

    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 12f
        strokeCap = Paint.Cap.ROUND
    }

    init {
        context.obtainStyledAttributes(attrs, R.styleable.RingView).apply {
            ringColor = getColor(R.styleable.RingView_ringColor, Color.BLUE)
            recycle()
        }
    }

    // 2. 重写 onMeasure:让 wrap_content 生效
    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        val size = measureSpecOrDefault(widthMeasureSpec, 200.dp)
        setMeasuredDimension(size, size)
    }

    // 3. onDraw 画内容
    override fun onDraw(canvas: Canvas) {
        val cx = width / 2f; val cy = height / 2f
        val radius = (min(width, height) / 2f) - 12f
        paint.color = Color.LTGRAY
        canvas.drawCircle(cx, cy, radius, paint)                 // 背景环
        paint.color = ringColor
        canvas.drawArc(cx - radius, cy - radius, cx + radius, cy + radius,
            -90f, 360f * progress, false, paint)                 // 进度弧
    }

    // 4. 对外方法:改值并触发重绘
    fun setProgress(p: Float) { progress = p.coerceIn(0f, 1f); invalidate() }

    private fun measureSpecOrDefault(spec: Int, default: Int): Int =
        when (MeasureSpec.getMode(spec)) {
            MeasureSpec.EXACTLY -> MeasureSpec.getSize(spec)
            MeasureSpec.AT_MOST -> min(MeasureSpec.getSize(spec), default)
            else -> default
        }
}
```

---

## 4.8 常见性能与坑

- **过度绘制**:同一像素被画多次。开发者选项 → 调试 GPU 过度绘制,大面积红色就要精简背景;
- **布局层级过深**:嵌套 LinearLayout 三层以上考虑 ConstraintLayout;用 Layout Inspector 看真实层级;
- `Context` 泄漏:自定义 View/Adapter/单例里不要持有 Activity 的 Context,要用 `applicationContext`(详见第 11 章);
- 列表图片不裁剪就上原图 → 内存飙升;图片加载交给 Coil/Glide(自动按 View 尺寸解码、缓存);
- 主线程做任何 IO(读 SP 的 `apply` 例外但也要注意、SharedPreferences 大量写入换 DataStore)。

---

## 4.9 本章练习

1. 用 ConstraintLayout 一层实现"知乎问题页头部":头像 + 昵称 + 关注按钮(右侧)、标题两行、赞同/评论/收藏三栏均分底部。
2. 实现一个聊天消息列表 RecyclerView:左右气泡两种 viewType,支持点击头像回调、长按复制;数据刷新用 ListAdapter + DiffUtil。
3. 自定义 View:带刻度的水平进度尺(可拖动选择数值),要求处理 `wrap_content` 和惯性滑动。
4. 解决滑动冲突:垂直 RecyclerView 的 item 里放水平 RecyclerView,横向滑动时保证不触发父级竖向滚动(动手加 `requestDisallowInterceptTouchEvent`)。
5. 用 Lottie 加载一个官方示例动画,做成"点赞"按钮点击播放。

---

## 4.10 自测清单

- [ ] ConstraintLayout 里 `0dp`、guideline、chain 的作用
- [ ] RecyclerView 四件套(Adapter/ViewHolder/LayoutManager/DiffUtil)职责
- [ ] 绘制三部曲顺序与职责;为什么自定义 View 要重写 onMeasure
- [ ] 事件分发的完整流程,三个方法分别在哪一层
- [ ] 滑动冲突的通用解决思路
- [ ] 列表为什么要用 DiffUtil 而不是 notifyDataSetChanged

→ 下一章:[05 UI 篇:Jetpack Compose](05-UI篇-Jetpack-Compose.md)
