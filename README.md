# DSH-Ghost-Performance

适用于 Ghost DSH Station 的 Host 性能诊断插件。支持 DSH 0.4.0-alpha.1 和 0.4.1-alpha.1，无第三方运行时依赖。

## 安装与更新

通过 [GitHub Releases](https://github.com/Ghost233/DSH-Ghost-Performance/releases) 分发，不发布到 npm。在 Station 插件管理中使用以下固定版本地址。

```text
https://github.com/Ghost233/DSH-Ghost-Performance/releases/download/v1.0.7/dsh-ghost-performance-1.0.7.tgz
```

GitHub 自动更新绑定使用 `Ghost233/DSH-Ghost-Performance`，标签前缀填 `v`。也可以下载版本包后离线安装。

## 怎么用

1. 在 Station 的插件管理页面选择对应版本的本地安装包，确认已启用。若管理器提示重启，请在方便时重启 Host。
2. 在会话输入框旁点击「性能」。也可以输入 `/ghost-perf` 查看当前监测摘要。
3. 在复现卡顿之前选择 10、30 或 60 秒，点击「开始采样」。正常操作会话，等待自动结束，也可以提前停止。关闭面板不会取消已启动的采样。
4. 对比「全部热点」和「停顿期间」。优先检查重复出现的函数、所属包及调用方，结合发生时间复核。点击「导出 JSON」保存当前指标及最近两次完成的采样摘要。
5. 「暂停监测」关闭指标定时器和 GC 观察器，采样时请先结束采样。「清空记录」移除内存中的指标和报告。Host 重启后重新开始监测。

## 1.0.7 · 内存持有分析

打开「性能 → 会话占用 → 分析当前持有」。按估算文本量查看前 12 项，标题下方显示短 ID 与来源。展开查看完整 ID、引用位置及分类占比。旧 Host 可能只提供短 ID 或临时编号，未提供扫描接口时不显示该页。实时概览、长期趋势与限时诊断分别展示。

- 只检查已加载的 Session.log、查询服务已缓存的 events 和 sessionData 中已存在的状态。没有打开历史、创建状态、调用属性 getter 取正文或改写会话。未识别的类型和状态名合并到「其他」。仅在所有者面板请求时返回会话 ID 和已扫描的 session/title 标题，不从正文生成标题。导出仅含汇总、类别和短 ID 或编号，分享前请检查。
- 逐个累计可遍历字符串值的 UTF-16 等效字节，忽略键、对象结构、二进制和原生内存。相同数组按引用去重，批内共享对象计入首次遇到的位置。跨批共享、相同文本和 V8 的实际编码都可能造成偏差。不能用此值计算可释放空间或推断泄漏。
- 约每 5 ms 尝试让出执行权，时间预算 5 秒。对象去重表达到 8192 项后在事件之间清空。超大集合、过深或过大的事件可能跳过部分值。扫描期间仍可有新事件，结果来自扫描开始时的事件范围。
- 在「限时诊断」选择「新增未回收对象」，再复现操作。按约 128 KiB 采样间隔估算新对象的分配位置，过滤采样期间已被 V8 回收的对象。尚未发生 GC 时包含待回收对象。不能追溯早先分配，也不代表分配函数仍然持有它。
- 两项均手动触发，和其他采样互斥，不抓堆快照、不强制 GC。各保留最新一次摘要，随 JSON 导出，清空记录时一并移除。

## 1.0.6 · 兼容 DSH 0.4.1-alpha.1

保留原有采样、诊断和导出行为。

## 1.0.5 · 长期驻留诊断

- 长期分析只读、被动收集，不调整 V8 参数、缓存或任何优化开关。复用现有约每秒一次的内存采样，不增加每秒系统调用；原本的 1 秒 `history`（120 点、约 2 分钟）、停顿、CPU 与按需采样保持不变。
- `retention.trend` 是独立的有界长期分区趋势：每 2 分钟一个桶，最多 240 个桶，覆盖约 8 小时（覆盖通常 6 小时运行后的卡顿复现窗口）。桶满后丢弃最早桶；`reset`、停用或卸载时清理，`disable` 暂停收集并保留已有数据。每个桶记录首个和最后一个采样时刻 `from`/`at`、`samples`、`gcCount`、`gcMs`（桶内观察到的 GC 次数与时长之和），以及 `first`、`last`、`peak` 三组读数。`peak` 是桶内各字段各自的最大值，不是某一时刻的快照。字段均以 MiB 表示：`rssMiB`、`heapMiB`、`spacesMiB.{young,old,large,other}`、`externalMiB`、`arrayBuffersMiB`。
- `retention.gcBaselines` 只保存自然主回收（major GC）后的近似基线，最多 64 条；没有观察到自然主回收时为空，不会强制 GC。在 GC 观察回调中读取 `process.memoryUsage()`、V8 分区和 `getHeapStatistics()`，记录 `gcCount`/`gcMs`、`rssMiB`、`heapMiB`、`spacesMiB`、`externalMiB`、`arrayBuffersMiB`、`mallocedMiB`、`peakMallocedMiB`、`contexts`、`detachedContexts`、`globalHandlesMiB`。该读数发生在回调中，晚于主回收结束，可能包含此后的新分配，因此是近似基线；它不同于限时诊断 `collections` 里 GCProfiler 在回收前后同步读取的精确值，也不是堆快照（`baselineApproximate: true`、`baselineSource: "gc-observer-callback"`）。
- `retention.clues` 按可安全观测的分区或内存类别给出持有线索：`old`（老生代）、`large`（大对象空间）、`other`（代码、元数据等其他分区）、`external`（外部内存，包含 ArrayBuffers）、`arrayBuffers`、`malloced`（原生 malloc）、`contexts`（原生上下文数）、`detachedContexts`（已分离上下文数）、`rss`。堆类别优先比较最早与最新主回收后基线（`basis: "gcBaseline"`），不足两次时回退到趋势首末读数（`basis: "trend"`）；原生 malloc 与上下文只在基线中读取；`rss` 优先用趋势。每条线索给出 `from`、`to`、`delta`、`spanMs`、`estimatedPerMinute`（跨度不足 1 分钟不估算）、`status`（`rising`/`falling`/`stable`/`insufficient`）与 `estimated: true`。新生代只反映分配与次回收节奏，不作为驻留线索；`externalMiB` 已包含 `arrayBuffersMiB`，不要相加。缓存或缓冲区等外部分配只能从 `externalMiB`、`arrayBuffersMiB`、`mallocedMiB` 等类别总量间接观察，不能定位具体缓存、键或对象。线索是类别级估算，不能证明泄漏、定位持有者、识别具体缓存名称或读取对象内容。
- `retention.estimates.rssResidualMiB` 是差值估算：最新趋势末读数 `RSS − JS 堆已用 − 外部内存`，包含已提交未用的堆页、代码、栈、分配器碎片与原生内存；不是泄漏量，也不可与分区值相加。
- `retention.disclosure` 明确区分读数与估算：`rawReadingsMeasured: true`（原始读数为实测）、`estimatesDerived: true`（变化量、增速、线索与差值为推导估算）、`realReferencesObserved: false`（不读取对象引用，真实引用链不可见）、`heapSnapshot: false`、`forcedGc: false`、`objectContentsRead: false`、`baselineApproximate: true`。
- 不自动抓取堆快照、不触发强制 GC、不读取对象内容或缓存内容，导出只增加数值、时间戳和类别代码。面板「长期驻留分析」显示趋势跨度、最近桶的逐项峰值、最近主回收后近似基线、类别线索表和估算/实测说明；Host 版本低于 1.0.5 时该区块不显示。
- English: 1.0.5 adds passive long-term retention diagnostics. `retention.trend` keeps up to 240 two-minute buckets (~8 h), each with first/last readings and per-field peaks; `retention.gcBaselines` keeps up to 64 approximate readings taken in the GC observer callback after natural major GC (never forced, and not GCProfiler's exact before/after timing). `retention.clues` compares safely observable space/memory categories and labels rates/deltas as estimates; object references are never observed (`realReferencesObserved: false`), no heap snapshots or object contents are read, and existing sampling is unchanged (values other than GC counts/times are MiB).

## 1.0.4 · GC 与对象分配诊断

- 常规监测约每秒读取一次 V8 分区。`history[].spaces` 的 `young`、`old`、`large`、`other` 分别汇总新生代、老生代、各类大对象空间及其余分区。`used` 与 `size` 单位为 MiB，当前分区大小不代表上限。`external` 包含 `arrayBuffers`，不要重复相加。
- `runtime` 记录 Node、V8、实际堆上限和白名单内的显式数值启动参数。未列出不表示关闭。仅解析形如 `--名称=数字` 的参数，命令行优先。
- `gcWindow` 汇总近两分钟内观察到的各类 GC。累计时长按窗口裁剪，P95、P99 和最长值按相交事件的完整时长计算，取向上取整的最近秩。`gcOverlapMs` 是延迟窗口与 GC 区间交集的并集长度。它不能证明延迟由 GC 引起，也不等同于主线程暂停时间。
- 在「性能 → 限时诊断」选择 CPU、GC 前后堆变化或对象分配。三个模式互斥，默认选择 CPU，只有点击「开始采样」才会启动。关闭页面后仍按所选时长停止，可提前结束。
- `collections` 使用 Node GCProfiler 获取每次回收前后的堆用量，变化为回收后减回收前。保留最近一次采样的分类汇总及最后 256 次明细，界面显示最后 8 次。
- `allocation` 通过进程内 Inspector 按平均 128 KiB 间隔估算分配，包含采样中被回收的对象。按脱敏模块、函数、文件行号合并自身分配量，保留最近一次前 12 项。结果有采样误差，不代表内存泄漏。
- 新增采样会增加开销，建议从 10 秒开始。两项摘要与最近两次 CPU 报告一起导出。清空或卸载时一并释放。不写 V8 参数，不主动触发 GC。

## 1.0.3 采样器耗时与版本

- 1.0.3 增加采样器耗时与前后端版本显示。
- 面板和 JSON 分别显示 `clientVersion` 与 `hostVersion`。旧版 Host 不提供版本时显示未知，导出为 `null`。切换服务前请先导出。
- `report.profiler` 分别记录 `enable`、`start` 和 `stop` 的调用耗时、开始时刻和重合的原始停顿。同一次延迟可以跨越多个阶段，不应相加。重合不证明因果，未重合也不能直接归因于业务。
- `durationMs` 从调用 start 前算至发出 stop 请求前，`runningMs` 从 start 完成后起算。停止阶段不纳入 CPU 热点。原始延迟仍在 `stalls` 中，`profilerPhases` 列出重合阶段。

## 1.0.1 报告读法

- 函数页按栈顶命中排序，分母可以切换为所有非空闲样本或停顿内的非空闲样本。展开查看最常出现的一条脱敏同步调用链，最多 40 层，第一层是执行中的函数。文件行号来自 V8 函数定义位置，异步边界和打包文件可能让上层来源不完整。
- 估算毫秒数为实际采样时长 × 命中数 ÷ 全部样本。仅代表样本权重，不能等同单次函数调用耗时。
- 模块页列出包含子调用命中最多的 20 个模块。自身指栈顶属于该模块，包含子调用指该模块出现在保留的调用链上，同一条链内不重复计数。Node、V8 和未归属单独列出。
- 逐次停顿页可查看每个延迟窗口、代表栈与分类 GC 事件。GC 总时长仅计入窗口交集，最长事件按整次事件时长统计，不等于主线程实际暂停时长。
- 对比页保留最近两次报告。建议使用相同负载、相同时长，避免仅看一次峰值。服务重启、清空或卸载后不保留报告。
- 面板刷新只请求变化的数据，已有相同编号的报告不会重复传送。

## 指标与局限

- CPU 为整个 Host 进程的 CPU 时间占墙钟时间的比例，单核满载为 100%。RSS 是常驻内存，堆使用量为当前 JS 隔离环境的数据。GC 时长是观察到的垃圾回收事件耗时之和。
- 每 100 ms 检查定时器漂移，约一秒汇总一次，保存最近两分钟、最多 120 个指标和 256 次至少 50 ms 的延迟。GC 事件最多保留 4096 条。定时器延迟只是主线程阻塞的近似下界，短停顿可能漏掉，系统休眠也可能产生大值。
- CPU 采样使用 Node 进程内 Inspector 会话，目标间隔 2 ms。按非空闲样本中栈顶函数的出现比例排序，在可识别时列出模块、文件名和函数定义行。调用方按最近可识别的包路径推断，时间对齐存在误差，不能确定因果。无法追溯采样开始前的调用栈。
- 监测对象为 Host，不包含 Electron 页面帧率或独立 Worker 的 JS 调用栈。高 CPU、GC 与界面卡顿可能来自不同来源。插件不会替换查询服务、改变压缩或持久化策略。
- 深度采样会增加负载。已有 Node 调试端口、正在采样或已暂停时不会启动采样。不要与其他进程内分析器同时使用。自动停止依赖事件循环恢复。

## 数据与权限

Host API 只接受已认证的所有者。只读命令遵循宿主命令权限。面板可见时每两秒读取一次数据，关闭后停止刷新。无外部请求、无模型调用、不从磁盘加载会话历史、无后台报告写盘。
长期驻留分析只保留最近 8 小时的 240 个趋势桶与最近 64 条主回收后基线，均为固定上限；原始数值只在进程内存中，清空记录后释放。
原始 CPU Profile 在本机内存中临时处理，不导出原始栈、请求内容、绝对路径或脚本 URL。导出报告仍包含时间、包名和函数名等运行信息，分享前请检查。卸载或停用时移除路由、定时器、分析会话和命令。

## 本地验证

使用 Node 24 运行 `npm test`。用 `npm pack` 生成安装包。测试通过独立进程内的合成工作量验证采样、鉴权、停顿归属、脱敏和清理。
