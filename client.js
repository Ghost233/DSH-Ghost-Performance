window.__ModuleLoader__.load({
  id: "dsh-ghost-performance",
  factory(require) {
    const React = require("react"),
      h = React.createElement;
    const clientVersion = "1.0.7";
    let t;
    const dict = {
      zh: {
        cpu: "进程 CPU",
        rss: "常驻内存",
        heap: "JS 堆已用",
        gc: "最近一秒 GC",
        latency: "事件循环延迟",
        chart: "每秒最大定时器延迟，橙色表示至少 50 毫秒",
        perSecond: "每秒取最大值 · 近两分钟记录 ",
        pauses: " 次 ≥ 50 ms 停顿 · CPU 按单核 100% 计",
        gcHit: "与垃圾回收重合",
        noGC: "未观察到 GC 重合",
        previous: "上次采样",
        all: "全部热点",
        caller: "调用方 · ",
        noHit: "没有采到与停顿重合的样本。",
        idle: "这段时间没有非空闲样本。",
        hint: "按栈顶函数样本占比排序，最多 12 项。调用方按包路径推断，时间重合不能证明因果。",
        owner: "需要所有者权限",
        offline: "无法读取 Host 指标，请检查插件和连接",
        timeout: "请求超时，请检查 Host 状态",
        title: "Ghost Performance 性能诊断",
        error: "连接异常",
        loading: "读取中",
        profiling: "采样中",
        watching: "监测中",
        paused: "已暂停",
        close: "关闭",
        saved: "监测已暂停，显示最近保留的数据。",
        diagnosis: "主线程 CPU 诊断",
        overhead:
          "按需采样，每 2 ms 一次，有额外开销。关闭面板后采样仍会按时结束。",
        duration: "采样时长",
        seconds: " 秒",
        stop: "提前结束",
        start: "开始采样",
        disable: "暂停监测",
        enable: "恢复监测",
        progress: "采样进度",
        privacy:
          "仅保留本进程的最近指标与上次采样摘要。导出含时间、模块名和函数名，不含会话正文；驻留分析仅导出数值、时间与类别代码。",
        export: "导出 JSON",
        reset: "清空记录",
        refresh: "每 2 秒刷新",
        reload: "刷新",
        dock: "性能",
        recent: "样本数",
        peak: "峰值",
        remaining: "剩余约",
        during: "停顿期间",
        handling: "处理中…",
        nonIdle: "非空闲样本",
      },
      en: {
        cpu: "Process CPU",
        rss: "RSS",
        heap: "JS heap",
        gc: "GC last second",
        latency: "Event loop lag",
        chart:
          "Peak timer delay per second. Orange bars indicate 50 ms or more.",
        perSecond: "Per-second peaks · ",
        pauses: " stalls ≥ 50 ms in 2 min · 100% CPU = one core",
        gcHit: "Overlaps GC",
        noGC: "No GC overlap seen",
        previous: "Last profile",
        all: "All hotspots",
        caller: "Caller · ",
        noHit: "No samples overlapped a stall.",
        idle: "No active samples in this profile.",
        hint: "Top 12 leaf functions by sample share. Caller inferred from package paths. Overlap alone does not imply causation.",
        owner: "Owner access required",
        offline: "Host unreachable. Check the plugin and connection.",
        timeout: "Request timed out. Check the Host.",
        title: "Ghost Performance diagnostics",
        error: "Offline",
        loading: "Loading",
        profiling: "Profiling",
        watching: "Monitoring",
        paused: "Paused",
        close: "Close",
        saved: "Monitoring paused. Recent data shown.",
        diagnosis: "Main thread CPU profile",
        overhead:
          "2 ms sampling adds overhead. Closing the panel keeps the timer running.",
        duration: "Duration",
        seconds: " s",
        stop: "Stop now",
        start: "Start profile",
        disable: "Pause",
        enable: "Resume",
        progress: "Profile progress",
        privacy:
          "Only recent metrics and the last summary are retained in memory. Exports include times, modules and functions, without chat content; retention analysis exports only numbers, timestamps and category codes.",
        export: "Export JSON",
        reset: "Clear data",
        refresh: "Refresh every 2 s",
        reload: "Refresh",
        dock: "Performance",
        recent: "Samples",
        peak: "Peak",
        remaining: "Remaining",
        during: "During stalls",
        handling: "Working…",
        nonIdle: "active samples",
      },
    };
    Object.assign(dict.zh, {
      profTiming: "采样器耗时",
      profHint:
        "显示各阶段调用耗时和重合的定时器延迟。重合不能证明因果，停止阶段不计入 CPU 热点。",
      profRunning: "启动完成至停止请求",
      profOther: "未与启停阶段重合",
      profOverlap: "延迟重合",
      clientVer: "面板",
      unknownVer: "版本未知",
      mismatch:
        "前后端版本不同或 Host 未提供版本。请先导出报告，再择时重启 DSH 服务。",
      functions: "函数",
      packages: "模块",
      events: "逐次停顿",
      compare: "对比",
      self: "自身",
      total: "含子调用",
      count: "样本",
      share: "占比基数",
      estimate: "估算",
      scope:
        "顶部为当前执行函数，往下是上层调用。显示最常采到的一条链，最多 40 层。",
      pkgTip:
        "同一模块在一条链上只计一次。不同模块可同时命中，含子调用的占比不能相加。",
      sampTip:
        "按非空闲样本计算。毫秒数用采样时长乘以命中数占全部样本的比例估算。",
      gcTip: "GC 事件次数、窗口内总时长和最长事件。重合不代表因果。",
      gcEmpty: "没有观察到 GC 事件",
      major: "主回收",
      minor: "次回收",
      incremental: "增量",
      weak: "弱回调",
      other: "其他",
      longest: "最长",
      none: "没有记录到 ≥ 50 ms 的停顿",
      chain: "代表调用链",
      durationLabel: "时长",
      previousLabel: "前一次",
      lastLabel: "本次",
      compareTip:
        "对照两次采样的实际时长、停顿和 GC。负载及采样时长不同会影响结果。",
      eventCount: "停顿次数",
      emptyCompare: "再完成一次采样即可对比。",
      trunc: "其余上层已截断",
      maxLag: "最大延迟",
      legacy:
        "旧版 Host 仅提供基础热点。导出包含最近一次采样摘要。",
      lastTwo:
        "保留两份 CPU 摘要、最近一次 GC 和分配采样，以及有界的长期驻留趋势与基线。导出含模块名、函数名、相对文件名和持有分析中的会话短 ID，不含正文。",
    });
    Object.assign(dict.en, {
      profTiming: "Profiler timing",
      profHint:
        "Calls and overlapping timer delays are shown separately. Overlap does not prove causation. Stop is outside the CPU profile.",
      profRunning: "Start completion to stop request",
      profOther: "No overlap with profiler controls",
      profOverlap: "Overlapping delay",
      clientVer: "Panel",
      unknownVer: "Unknown version",
      mismatch:
        "Versions differ or the Host did not report a version. Export first, then restart the DSH service when convenient.",
      functions: "Functions",
      packages: "Modules",
      events: "Stalls",
      compare: "Compare",
      self: "Self",
      total: "Inclusive",
      count: "Samples",
      share: "Denominator",
      estimate: "Est.",
      scope:
        "Leaf first, followed by callers. Most frequent observed stack, up to 40 frames.",
      pkgTip:
        "Each module counts once per stack. Inclusive shares overlap and cannot be added.",
      sampTip:
        "Percentages use active samples. Time estimates use duration × hits / all samples.",
      gcTip:
        "GC events, overlap time and longest event. Overlap does not imply causation.",
      gcEmpty: "No GC observed",
      major: "Major",
      minor: "Minor",
      incremental: "Incremental",
      weak: "Weak callback",
      other: "Other",
      longest: "Longest",
      none: "No stalls ≥ 50 ms observed",
      chain: "Most frequent stack",
      durationLabel: "Duration",
      previousLabel: "Previous",
      lastLabel: "Latest",
      compareTip:
        "Compare actual durations, stalls and GC. Workload and recording length affect results.",
      eventCount: "Stalls",
      emptyCompare: "Complete another recording to compare.",
      trunc: "More callers omitted",
      maxLag: "Peak lag",
      legacy:
        "Older Host reports include basic hotspots only. Export JSON before restarting the DSH service to enable detailed analysis.",
      lastTwo:
        "Keeps two CPU reports, the latest GC and allocation profiles, and bounded long-term retention trends and baselines. Exports include module, function and file names and short session IDs in holder reports, without chat content.",
    });
    Object.assign(dict.zh, {
      memory: "V8 内存分区",
      young: "新生代",
      old: "老生代",
      large: "大对象",
      otherSpace: "其他分区",
      spaceHint: "已用 / 当前分区大小（MiB）。ArrayBuffer 已计入外部内存。",
      external: "外部内存",
      limit: "堆上限",
      flags: "启动参数（仅显示显式数值）",
      windowGC: "近两分钟 GC",
      overlap: "与 GC 重合",
      unionHint: "仅统计 ≥ 50 ms 的延迟。时间重合不代表因果。",
      kind: "类型",
      eventsGC: "次数",
      sumGC: "累计 ms",
      mode: "采样类型",
      collections: "GC 前后堆变化",
      survivors: "新增未回收对象", survivorHelp: "采样期间新分配、结束时尚未回收的对象。位置是分配来源，无法证明谁在持有，也不包括采样前的对象。",
      allocation: "对象分配",
      measure: "限时诊断",
      gcHelp: "记录每次 GC 前后的 JS 堆用量。仅在采样时开启，有额外开销。",
      allocHelp: "按约 128 KiB 间隔抽样，含已回收对象。启动和停止可能短暂卡顿。",
      before: "回收前",
      after: "回收后",
      delta: "变化",
      lastGC: "最近 8 次 · MiB，导出最多 256 次",
      sites: "按分配位置估算，非当前存活内存",
      noSites: "本次未捕获分配样本",
      location: "模块 / 函数",
      auto: "未检测到显式数值参数",
      sampleNote: "分位数按事件耗时计算，小样本仅供参考。",
    });
    Object.assign(dict.en, {
      memory: "V8 memory spaces",
      young: "Young",
      old: "Old",
      large: "Large objects",
      otherSpace: "Other spaces",
      spaceHint: "Used / current space size (MiB). External includes ArrayBuffers.",
      external: "External",
      limit: "Heap limit",
      flags: "Explicit numeric startup flags",
      windowGC: "GC · last 2 min",
      overlap: "GC overlap",
      unionHint: "Delays ≥ 50 ms only. Overlap does not imply causation.",
      kind: "Type",
      eventsGC: "Count",
      sumGC: "Total ms",
      mode: "Profile type",
      collections: "GC heap changes",
      survivors: "New uncollected objects", survivorHelp: "New allocations not collected by the end of sampling. Sites are allocation origins, not retaining paths. Excludes pre-existing objects.",
      allocation: "Allocations",
      measure: "Timed diagnostics",
      gcHelp: "Records heap size before and after GC. Adds overhead while active.",
      allocHelp: "Samples about every 128 KiB, including collected objects. Starting and stopping can pause the host.",
      before: "Before",
      after: "After",
      delta: "Change",
      lastGC: "Latest 8 · MiB, up to 256 exported",
      sites: "Estimated by site, not live memory",
      noSites: "No sampled allocations",
      location: "Module / function",
      auto: "No explicit numeric flags detected",
      sampleNote: "Percentiles use event durations. Small samples are indicative only.",
    });
    Object.assign(dict.zh, {
      holdersTitle: "内存持有分析 · 会话", scanHolders: "分析当前持有",
      holderHelp: "检查已加载会话、插件状态与查询冷缓存。按字符串长度 × 2 估算文本量，非实际堆大小。跨批共享对象和重复文本可能高估。导出含会话短 ID，不含正文。",
      overview: "实时概览", sessionsPage: "会话占用", trendPage: "长期趋势", recordPage: "限时诊断",
      method: "估算方式与导出说明",
      textSize: "估算文本量", stateCount: "含状态的会话", scanned: "已扫描", items: "条数",
      untitled: "无可用标题", breakdown: "事件或状态占本项文本量的比例",
      holderPartial: "仅有部分结果。服务不可用、达到扫描上限或跳过了不支持的对象。",
      holderEmpty: "未发现可统计的会话事件。", holderRank: "按文本量排序 · 最多 12 项，展开查看事件或状态类型",
      live: "已加载", cold: "冷缓存", state: "插件状态", otherEvent: "其他", holderPath: "持有路径",
      retention: "长期驻留分析",
      retentionHelp:
        "复用每秒采样记录长期分区趋势，仅在自然主回收后读取近似基线。不强制 GC、不抓堆快照、不读取对象内容或缓存数据。",
      trendMeta:
        "分区趋势 · {buckets} 个 {minutes} 分钟桶 · 已跨 {span} · 最多 {max} 桶（约 {hours}）",
      trendEmpty: "等待更多样本；至少两个不同时刻的读数才能判断变化。",
      collecting: "收集中",
      minUnit: " 分",
      secUnit: " 秒",
      hourUnit: " 小时",
      baselineCount: "主回收后基线 {count} / {max} 次",
      gcBaseline: "主回收后近似基线",
      baselineMeta: "回调前观察到 {count} 次主回收，共 {ms} ms",
      baselineHint:
        "在 GC 观察回调中读取的近似基线：读数晚于主回收结束，可能包含此后的新分配；不是 GCProfiler 在回收前后同步读取的精确时刻（限时诊断的 GC 前后堆变化除外）。不强制触发 GC。",
      noBaseline:
        "尚未观察到主回收后的基线。不会强制触发 GC；请等待自然主回收，或先参考分区趋势。",
      arrayBuffers: "ArrayBuffer 内存",
      malloced: "原生 malloc 内存",
      contexts: "原生上下文数",
      detachedContexts: "已分离上下文数",
      peakHint:
        "最近 {minutes} 分钟桶峰值（逐项最大值，不是同一时刻快照）：老生代 {old} MiB · 大对象 {large} MiB · 外部内存 {external} MiB · RSS {rss} MiB",
      retentionClues: "类别持有线索（估算）",
      clueCaption:
        "比较可安全观测的分区/内存类别的首末读数；主回收类别优先用近似基线。缓存或缓冲区等外部分配只能从外部内存等类别间接观察，不能定位具体缓存。上升只是排查线索，不能证明泄漏或定位持有者。",
      category: "类别",
      basis: "依据",
      from: "起点",
      to: "终点",
      change: "变化",
      rateEst: "估算增速",
      signal: "线索",
      basisGC: "主回收后基线",
      basisTrend: "趋势首末读数",
      basisNone: "数据不足",
      clueRising: "上升线索",
      clueFalling: "下降",
      clueStable: "平稳",
      clueInsufficient: "数据不足",
      perMinMiB: " MiB/分钟",
      perMinCount: " 个/分钟",
      distinguish:
        "实测：趋势桶的首末读数与逐项峰值、主回收回调后的数值基线。估算：变化量、增速、线索分类与差值；长期趋势不读取对象引用，真实引用链始终不可见。",
      rssResidual: "常驻内存差值估算：{value} MiB（RSS − JS 堆已用 − 外部内存）",
      rssResidualHint:
        "差值估算包含已提交未用的堆页、代码、栈、分配器碎片与原生内存，不是泄漏量，也不能与分区值相加。",
      clueNoneHint:
        "原生 malloc、上下文与已分离上下文只在主回收后读取，至少需要两次主回收基线才能比较；跨度不足一分钟不外推每分钟增速。",
      privacyRetention:
        "不抓堆快照、不强制 GC。长期趋势不读取缓存或对象内容，只导出数值、时间与类别代码。",
    });
    Object.assign(dict.en, {
      holdersTitle: "Memory holders · Sessions", scanHolders: "Analyze current holders",
      holderHelp: "Loaded sessions, plugin state and query cache only. Text length × 2 estimates payload, not heap size. Shared objects across batches and repeated strings can inflate estimates. Export includes short session IDs, never bodies.",
      overview: "Overview", sessionsPage: "Sessions", trendPage: "Trends", recordPage: "Profiling",
      method: "Estimation and export details",
      textSize: "Est. text", stateCount: "With state", scanned: "Scanned", items: "Count",
      untitled: "Title unavailable", breakdown: "Event or state share of this entry’s text",
      holderPartial: "Partial results. A service was unavailable, a limit was reached or values were skipped.",
      holderEmpty: "No session events to measure.", holderRank: "Top 12 by text size · expand for event or state types",
      live: "Loaded", cold: "Cached", state: "Plugin state", otherEvent: "Other", holderPath: "Reference path",
      retention: "Long-term retention",
      retentionHelp:
        "Reuses per-second samples for long-term space trends and reads approximate baselines only after natural major GC. No forced GC, heap snapshots, object contents or cache data.",
      trendMeta:
        "Space trend · {buckets} buckets of {minutes} min · spanning {span} · up to {max} buckets (~{hours})",
      trendEmpty: "Waiting for more samples; readings at two different times are needed to show change.",
      collecting: "collecting",
      minUnit: " min",
      secUnit: " s",
      hourUnit: " h",
      baselineCount: "Post-major-GC baselines {count} / {max}",
      gcBaseline: "Approximate post-major-GC baseline",
      baselineMeta: "{count} major GC observed before the callback, {ms} ms total",
      baselineHint:
        "Approximate baseline read in the GC observer callback: later than the end of the major collection and possibly including later allocations. It is not GCProfiler's exact before/after readings used by the timed GC heap-change mode. GC is never forced.",
      noBaseline:
        "No post-major-GC baseline observed yet. GC is never forced; wait for a natural major collection or use the space trend.",
      arrayBuffers: "ArrayBuffer memory",
      malloced: "Native malloc memory",
      contexts: "Native contexts",
      detachedContexts: "Detached contexts",
      peakHint:
        "Latest {minutes} min bucket peaks (per-field maxima, not one snapshot): old {old} MiB · large {large} MiB · external {external} MiB · RSS {rss} MiB",
      retentionClues: "Category retention clues (estimated)",
      clueCaption:
        "Compares first and last readings of safely observable space/memory categories; post-major-GC categories prefer the approximate baseline. Off-heap caches or buffers can only be inferred from categories such as external memory, not attributed to a specific cache. Rising is only a lead and does not prove a leak or locate the holder.",
      category: "Category",
      basis: "Basis",
      from: "Start",
      to: "End",
      change: "Change",
      rateEst: "Est. rate",
      signal: "Signal",
      basisGC: "Post-major-GC baseline",
      basisTrend: "Trend first/last",
      basisNone: "Not enough data",
      clueRising: "Rising lead",
      clueFalling: "Falling",
      clueStable: "Stable",
      clueInsufficient: "Insufficient",
      perMinMiB: " MiB/min",
      perMinCount: " /min",
      distinguish:
        "Measured: first/last readings and per-field peaks in trend buckets, and numeric baselines after major-GC callbacks. Estimated: deltas, rates, clue categories and residuals. Object references are never read; real reference chains always remain unobserved.",
      rssResidual: "Estimated RSS residual: {value} MiB (RSS − JS heap used − external memory)",
      rssResidualHint:
        "The residual estimate includes committed but unused heap pages, code, stacks, allocator fragmentation and native memory. It is not leaked memory and is not additive with space values.",
      clueNoneHint:
        "Native malloc, contexts and detached contexts are read only after major GC; at least two baselines are needed to compare. Rates are not extrapolated over spans shorter than one minute.",
      privacyRetention:
        "No heap snapshots or forced GC. Long-term trends include only numbers, timestamps and category codes.",
    });
    const css = `
      .gp-memory{overflow-wrap:anywhere;font-variant-numeric:tabular-nums}.gp-memory summary{cursor:pointer;font-weight:600;padding:8px 0}.gp-scroll{overflow-x:auto}.gp-memory table{width:100%;border-collapse:collapse;font-size:13px}.gp-memory caption{text-align:left;color:var(--muted);padding-top:6px}.gp-memory :is(th,td){padding:6px;text-align:right;white-space:nowrap;border-bottom:1px solid var(--line)}.gp-memory th:first-child{text-align:left;white-space:normal;min-width:5em}.gp-memory th[scope=row]{font-weight:500}.gp-spaces{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:8px;margin:8px 0}.gp-spaces>div{background:var(--soft);border-radius:9px;padding:10px}.gp-spaces meter{display:block;width:100%}.gp-panel .gp-maincontent{grid-template-columns:minmax(0,1fr)}
      .gp-report details{border-bottom:1px solid var(--line);padding:9px 0;overflow-wrap:anywhere}.gp-report summary{cursor:pointer}.gp-report strong{color:var(--blue)}.gp-chain{background:var(--soft);border-radius:10px;padding:12px;margin-top:6px;line-height:1.8}.gp-gc{display:flex;gap:10px;flex-wrap:wrap;margin:6px 0}.gp-report table{width:100%;table-layout:fixed;border-collapse:collapse;font:inherit;margin:10px 0}.gp-report :is(td,th){text-align:right;padding:7px 3px;border-bottom:1px solid var(--line);overflow-wrap:anywhere}.gp-report :is(td,th):first-child{text-align:left;width:46%}.gp-report summary:focus-visible{outline:2px solid var(--blue)}
      .gp-panel{--ink:var(--dsw-alias-label-primary,#172842);--blue:#2554cb;--soft:#eff4ff;--muted:var(--dsw-alias-label-secondary,#506380);--line:var(--dsw-alias-border-l1,#d6e0ef);--paper:var(--dsw-alias-bg-l1,white);background:var(--paper);color:var(--ink);max-height:88dvh;overscroll-behavior:contain;box-sizing:border-box;border:1px solid var(--line);border-radius:18px;padding:0;font:14px/1.55 system-ui,sans-serif;font-variant-numeric:tabular-nums}
      .gp-panel::backdrop{background:#101d3990}.gp-panel *{box-sizing:border-box}.gp-panel header,.gp-actions,.gp-heading{display:flex;align-items:center;gap:9px;flex-wrap:wrap}.gp-panel header{position:sticky;top:0;background:var(--paper);z-index:1;padding:15px 20px;border-bottom:1px solid var(--line)}
      .gp-panel h2,.gp-panel h3{margin:0;font-size:16px;color:inherit}.gp-panel h2{font-size:18px}.gp-panel .gp-spacer{flex:1}.gp-panel .gp-maincontent{padding:18px 20px;display:grid;gap:16px}.gp-panel section{min-width:0}.gp-panel small,.gp-muted{font-size:13px;color:var(--muted)}
      .gp-panel button,.gp-panel select{font:inherit;color:var(--ink);background:var(--paper);border:1px solid var(--line);padding:6px 11px;border-radius:9px;cursor:pointer}.gp-panel button:hover{background:var(--soft)}.gp-panel button:focus-visible,.gp-panel select:focus-visible{outline:3px solid #679efe}.gp-panel button:disabled{opacity:.55;cursor:default}.gp-panel button.gp-main{background:var(--blue);color:var(--paper);border-color:var(--blue);font-weight:650}.gp-panel button[aria-pressed=true]{background:var(--soft);color:var(--blue);border-color:var(--blue)}
      .gp-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.gp-metric{border-radius:12px;background:var(--soft);padding:12px}.gp-metric b{display:block;font-size:22px;letter-spacing:-.6px}.gp-metric em{font:12px system-ui;margin-left:4px}.gp-heading{margin-bottom:8px}.gp-plot{height:94px;display:flex;align-items:end;gap:1px;position:relative;border-bottom:1px solid var(--line);background:var(--soft);border-radius:10px 10px 0 0;overflow:hidden}.gp-plot i{flex:1;background:#4c83e8;min-width:0}.gp-plot i.hot{background:#e97832}.gp-plot span{position:absolute;width:100%;left:0;border-top:1px dashed #cb692c;text-align:right;color:var(--ink);font-size:12px;line-height:18px}.gp-plot span b{background:var(--paper);padding:0 5px}.gp-panel ol{list-style:none;padding:0;margin:6px 0}.gp-panel li{display:flex;gap:8px;align-items:center;border-bottom:1px solid var(--line);padding:7px 0}.gp-panel li>div{flex:1;min-width:0;overflow-wrap:anywhere}.gp-panel li strong{color:var(--blue)}.gp-panel .gp-badge{border-radius:8px;background:var(--soft);padding:3px 8px;color:var(--blue);font-size:13px}.gp-panel .gp-alert{color:#b44b15}.gp-panel .gp-actions{margin-top:9px}.gp-panel progress{width:100%;accent-color:var(--blue)}
      @media(max-width:560px){.gp-memory :is(th,td){padding:5px 3px}.gp-memory th:first-child{min-width:3.5em}.gp-grid{grid-template-columns:1fr 1fr}.gp-panel .gp-maincontent,.gp-panel header{padding:12px}.gp-panel .gp-metric b{font-size:20px}}
      .gp-panel{width:min(940px,96vw);overflow:auto;scroll-padding-top:130px}
      .gp-panel header{padding:12px 18px;gap:8px}.gp-panel nav{display:flex;width:100%;gap:4px;background:var(--soft);padding:4px;border-radius:12px}
      .gp-panel nav button{flex:1;padding:7px 2px;border:0;background:none}.gp-panel nav button[aria-pressed=true]{background:var(--paper);box-shadow:0 2px 0 var(--line);font-weight:650}
      .gp-page:not([hidden]){display:grid;grid-template-columns:minmax(0,1fr);gap:16px}.gp-page>section:not(.gp-grid){border:1px solid var(--line);border-radius:14px;padding:16px;overflow-wrap:anywhere}
      .gp-page h3{margin-bottom:6px}.gp-page .gp-heading h3{margin:0}.gp-panel :focus-visible{outline:2px solid var(--blue);outline-offset:2px}
      .gp-holders .gp-grid{margin:14px 0}.gp-holders .gp-metric b{font-size:17px;letter-spacing:0}.gp-holder{border-top:1px solid var(--line)}
      .gp-holders .gp-method summary{color:var(--muted);font-size:13px;font-weight:400;padding:2px 0}
      .gp-holder summary{display:grid;grid-template-columns:1em 2em minmax(0,1fr) auto;align-items:center;gap:8px;padding:12px 6px}.gp-holder summary::-webkit-details-marker{display:none}
      .gp-holder summary:before{content:"›";font-size:20px;text-align:center}.gp-holder[open] summary:before{transform:rotate(90deg)}.gp-holder summary:hover,.gp-holder[open]{background:var(--soft)}
      .gp-holder summary small{display:block;font-weight:400}.gp-rank{color:var(--muted);text-align:center}.gp-amount{text-align:right;color:var(--blue);min-width:8.5em}
      .gp-bar,.gp-bar span{display:block;height:4px;background:var(--line);border-radius:4px}.gp-bar span{background:var(--blue)}.gp-detail{padding:12px;background:var(--paper);border:1px solid var(--line);border-radius:10px;margin-bottom:10px}.gp-detail code{user-select:all}
      .gp-panel .gp-footer{border-top:1px solid var(--line);padding-top:10px}.gp-panel .gp-footer .gp-actions{margin:0 0 6px}
      @media(max-width:600px){.gp-panel .gp-maincontent,.gp-page>section:not(.gp-grid),.gp-panel header{padding:10px}.gp-panel nav button{font-size:13px}.gp-holder summary{gap:4px;grid-template-columns:10px 18px minmax(0,1fr) auto;padding:10px 0}.gp-amount{font-size:13px;min-width:7em}.gp-panel h2{font-size:15px}.gp-panel button{padding:6px}.gp-panel .gp-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.gp-detail{padding:6px}}
      @media(prefers-color-scheme:dark){.gp-panel{--paper:#152238;--ink:#f2f6ff;--muted:#b9c8df;--blue:#96bdff;--soft:#203554;--line:#38506e}.gp-panel .gp-alert{color:#ffbe8b}}
    `;
    const time = (t) =>
      new Date(t).toLocaleTimeString("zh-CN", { hour12: false });
    const button = (label, onClick, props = {}) =>
      h("button", { type: "button", onClick, ...props }, label);
    function download({ holderLabels, ...data }) {
      const url = URL.createObjectURL(
        new Blob(
          [
            JSON.stringify(
              { ...data, clientVersion, hostVersion: data.hostVersion ?? null },
              null,
              2,
            ),
          ],
          { type: "application/json" },
        ),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "ghost-performance-" + Date.now() + ".json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }
    function Stats({ data }) {
      const rows = data.history,
        p = rows.at(-1),
        max = Math.max(100, ...rows.map((r) => r.delay));
      const metric = (label, value, unit) =>
        h(
          "div",
          { className: "gp-metric" },
          h("small", null, label),
          h("b", null, value ?? "—", h("em", null, unit)),
        );
      return h(
        React.Fragment,
        null,
        h(
          "section",
          { className: "gp-grid" },
          metric(t("cpu"), p?.cpu, "%"),
          metric(t("rss"), p?.rss, "MiB"),
          metric(t("heap"), p?.heap, "MiB"),
          metric(t("gc"), p?.gcMs, "ms"),
        ),
        h(
          "section",
          null,
          h(
            "div",
            { className: "gp-heading" },
            h("h3", null, t("latency")),
            h("span", { className: "gp-spacer" }),
            h(
              "small",
              null,
              `${t("recent")} ${rows.length} · ${t("peak")} ${p ? Math.max(...rows.map((r) => r.delay)) : "—"} ms`,
            ),
          ),
          h(
            "div",
            { className: "gp-plot", role: "img", "aria-label": t("chart") },
            ...Array.from({ length: 120 }, (_, i) => {
              const r = rows[i + rows.length - 120];
              return h("i", {
                key: i,
                className: r?.delay >= 50 ? "hot" : "",
                style: {
                  height: r ? Math.max(1, (100 * r.delay) / max) + "%" : 0,
                },
                title: r ? `${time(r.at)} · ${r.delay} ms` : "",
              });
            }),
            h(
              "span",
              { style: { bottom: 5000 / max + "%" } },
              h("b", null, "50 ms"),
            ),
          ),
          h("small", null, t("perSecond"), data.stalls.length, t("pauses")),
          h(
            "ol",
            null,
            ...data.stalls
              .slice(-3)
              .reverse()
              .map((s) =>
                h(
                  "li",
                  { key: s.at },
                  time(s.at),
                  h(
                    "div",
                    { className: "gp-muted" },
                    s.gcOverlapMs != null ? `${t("overlap")} ${s.gcOverlapMs} ms` : s.gc ? t("gcHit") : t("noGC"),
                    phaseLabel(s),
                  ),
                  h("strong", null, s.ms, " ms"),
                ),
              ),
          ),
        ),
      );
    }
    const pct = (n, d) => (d ? ((100 * n) / d).toFixed(1) + "%" : "—");
    const stamp = (ms) => time(ms) + "." + String(ms % 1000).padStart(3, "0");
    function phaseLabel(s) {
      return s.profilerPhases?.length
        ? " · " + s.profilerPhases.map((k) => "Profiler." + k).join(" / ")
        : "";
    }
    function Timing({ r }) {
      return h(
        "div",
        { className: "gp-chain" },
        h("b", null, t("profTiming")),
        ...Object.entries(r.profiler).map(([key, p]) =>
          h(
            "div",
            { key },
            `Profiler.${key} · ${p.ms} ms`,
            ...p.stalls.map((s) =>
              h(
                "div",
                { className: "gp-muted", key: s.at },
                `${t("profOverlap")} · ${stamp(s.at)} · ${s.ms} ms`,
              ),
            ),
          ),
        ),
        h(
          "div",
          null,
          `${t("profRunning")} · ${(r.runningMs / 1000).toFixed(3)} s`,
        ),
        h(
          "div",
          null,
          `${t("profOther")} · ${r.stalls.filter((s) => !s.profilerPhases?.length).length} / ${r.stalls.length}`,
        ),
        h("small", null, t("profHint")),
      );
    }
    function GC({ gc }) {
      return h(
        "div",
        { className: "gp-gc" },
        Object.keys(gc).length
          ? Object.entries(gc).map(([k, v]) =>
              h(
                "small",
                { key: k },
                `${t(k)} ×${v.count} · ${v.totalMs} ms · ${t("longest")} ${v.maxMs} ms`,
              ),
            )
          : h("small", null, t("gcEmpty")),
      );
    }
    function Chain({ row }) {
      return h(
        "div",
        { className: "gp-chain" },
        h(
          "small",
          null,
          t("chain"),
          " · ",
          row.chainCount,
          " / ",
          row.count ?? row.samples,
        ),
        ...row.chain.map((f, i) =>
          h(
            "div",
            { key: i },
            i ? "↳ " : "",
            h("strong", null, f.module),
            " · ",
            f.fn,
            " ",
            h("small", null, f.source),
          ),
        ),
        row.truncated && h("small", null, t("trunc")),
      );
    }
    function Comparison({ r, prev }) {
      if (!prev) return h("p", null, t("emptyCompare"));
      const values = [
        ["durationLabel", (s) => (s.durationMs / 1000).toFixed(1) + " s"],
        ["nonIdle", (s) => s.active],
        ["eventCount", (s) => s.stalls.length],
        [
          "maxLag",
          (s) =>
            s.stalls.length
              ? Math.max(...s.stalls.map((w) => w.ms)) + " ms"
              : "—",
        ],
        ["during", (s) => pct(s.matched, s.active)],
        [
          "GC",
          (s) =>
            Object.values(s.gc)
              .reduce((a, g) => a + g.totalMs, 0)
              .toFixed(1) + " ms",
        ],
      ];
      return h(
        React.Fragment,
        null,
        h(
          "table",
          null,
          h(
            "thead",
            null,
            h(
              "tr",
              null,
              h("th", null, t("compare")),
              ...[prev, r].map((s, i) =>
                h(
                  "th",
                  { key: i },
                  t(i ? "lastLabel" : "previousLabel"),
                  h("br"),
                  stamp(s.started),
                ),
              ),
            ),
          ),
          h(
            "tbody",
            null,
            ...values.map(([k, fn]) =>
              h(
                "tr",
                { key: k },
                h("td", null, k === "GC" ? k : t(k)),
                h("td", null, fn(prev)),
                h("td", null, fn(r)),
              ),
            ),
          ),
        ),
        h("small", null, t("compareTip")),
      );
    }
    function Report({ r, prev }) {
      const [only, setOnly] = React.useState(false),
        [tab, select] = React.useState("functions");
      const legacy = !r.gc || !Array.isArray(r.modules);
      const base = only ? r.matched : r.active,
        rows = only ? r.duringStalls : r.hotspots,
        pkgs = only ? r.modulesDuringStalls : r.modules;
      const showScope = tab === "functions" || tab === "packages";
      let content;
      if (legacy)
        content = !base
          ? h("p", null, only ? t("noHit") : t("idle"))
          : rows.map((row, i) =>
              h(
                "div",
                { key: i },
                h("b", null, pct(row.count, base)),
                ` · ${row.module} · ${row.fn} · ${row.count} / ${base}`,
                row.caller &&
                  h(
                    "div",
                    { className: "gp-muted" },
                    `${t("caller")}${row.caller.module} / ${row.caller.fn} ${row.caller.source || ""}`,
                  ),
              ),
            );
      else if (tab === "compare") content = h(Comparison, { r, prev });
      else if (tab === "events")
        content = r.stalls.length
          ? h(
              "div",
              null,
              ...r.stalls.map((s, i) =>
                h(
                  "details",
                  { key: i },
                  h(
                    "summary",
                    null,
                    stamp(s.at),
                    phaseLabel(s),
                    " · ",
                    h("strong", null, s.ms, " ms"),
                    " · ",
                    s.samples,
                    " ",
                    t("count"),
                    s.chain[0] && " · " + s.chain[0].fn,
                  ),
                  h(GC, { gc: s.gc }),
                  s.gcOverlapMs != null && h("small", null, t("overlap"), " ", s.gcOverlapMs, " ms"),
                  s.samples
                    ? h(Chain, { row: s })
                    : h("small", null, t("noHit")),
                ),
              ),
            )
          : h("p", null, t("none"));
      else if (!base) content = h("p", null, only ? t("noHit") : t("idle"));
      else if (tab === "packages")
        content = h(
          React.Fragment,
          null,
          h(
            "table",
            null,
            h(
              "thead",
              null,
              h(
                "tr",
                null,
                ...["packages", "self", "total"].map((k) =>
                  h("th", { key: k }, t(k)),
                ),
              ),
            ),
            h(
              "tbody",
              null,
              ...pkgs.map((p) =>
                h(
                  "tr",
                  { key: p.module },
                  h("td", null, p.module),
                  h("td", null, pct(p.count, base)),
                  h("td", null, pct(p.inclusive, base)),
                ),
              ),
            ),
          ),
          h("small", null, t("pkgTip")),
        );
      else
        content = h(
          React.Fragment,
          null,
          ...rows.map((row, i) =>
            h(
              "details",
              { key: (only ? "s" : "a") + i },
              h(
                "summary",
                null,
                h("b", null, pct(row.count, base)),
                " · ",
                h("strong", null, row.module),
                " · ",
                row.fn,
                " ",
                row.source,
                h(
                  "div",
                  { className: "gp-muted" },
                  row.caller
                    ? `${t("caller")}${row.caller.module} / ${row.caller.fn} · `
                    : "",
                  `${row.count} / ${base} · ${t("estimate")} ${row.estimatedMs} ms`,
                ),
              ),
              h(Chain, { row }),
            ),
          ),
          h("small", null, t("scope"), " ", t("sampTip")),
        );
      return h(
        "section",
        { className: "gp-report" },
        h(
          "h3",
          null,
          t("previous"),
          " · ",
          time(r.started),
          " – ",
          time(r.ended),
        ),
        h(
          "div",
          { className: "gp-muted" },
          legacy
            ? `${r.samples} ${t("count")} · ${r.active} ${t("nonIdle")}`
            : `${(r.durationMs / 1000).toFixed(1)} s · ${r.samples} ${t("count")} · ${r.active} ${t("nonIdle")} · ${t("eventCount")} ${r.stalls.length}`,
        ),
        r.profiler && h(Timing, { r }),
        !legacy && h(GC, { gc: r.gc }),
        !legacy && h("small", null, t("gcTip")),
        !legacy &&
          h(
            "div",
            { className: "gp-actions" },
            ...["functions", "packages", "events", "compare"].map((k) =>
              button(t(k), () => select(k), {
                key: k,
                "aria-pressed": tab === k,
              }),
            ),
          ),
        (legacy || showScope) &&
          h(
            "div",
            { className: "gp-actions" },
            button(t("all"), () => setOnly(false), { "aria-pressed": !only }),
            button(t("during"), () => setOnly(true), { "aria-pressed": only }),
            h("small", null, `${t("share")} ${base}`),
          ),
        content,
      );
    }
    function table(caption, headings, rows) {
      return h("div", { className: "gp-scroll", tabIndex: 0 },
        h("table", null, h("caption", null, caption),
          h("thead", null, h("tr", null, ...headings.map(x => h("th", { key: x, scope: "col" }, x)))),
          h("tbody", null, ...rows.map((cells, i) => h("tr", { key: i },
            ...cells.map((x, j) => j ? h("td", { key: j }, x) : h("th", { key: j, scope: "row" }, x)))))));
    }

    const fmtNum = (n, digits = 2) =>
      typeof n === "number" && Number.isFinite(n) ? n.toFixed(digits) : "—";
    const signedNum = (n, digits = 2) =>
      typeof n === "number" && Number.isFinite(n)
        ? (n > 0 ? "+" : "") + n.toFixed(digits)
        : "—";
    const fill = (key, vars) =>
      t(key).replace(/\{(\w+)\}/g, (_, name) =>
        vars[name] === undefined ? "—" : String(vars[name]),
      );
    const spanText = (ms) => {
      const total = Math.max(0, Math.round(ms / 1000));
      const m = Math.floor(total / 60), s = total % 60;
      return m ? `${m}${t("minUnit")} ${s}${t("secUnit")}` : `${s}${t("secUnit")}`;
    };
    const clueNames = {
      old: "old", large: "large", other: "otherSpace", external: "external",
      arrayBuffers: "arrayBuffers", malloced: "malloced", contexts: "contexts",
      detachedContexts: "detachedContexts", rss: "rss",
    };
    const clueStatuses = {
      rising: "clueRising", falling: "clueFalling", stable: "clueStable", insufficient: "clueInsufficient",
    };
    const clueBases = { gcBaseline: "basisGC", trend: "basisTrend", none: "basisNone" };

    function Holders({ report: r, labels, scan, disabled }) {
      const size = bytes => fmtNum(bytes / 1048576, 3) + " MiB";
      return h("section", { className: "gp-memory gp-holders" },
        h("div", { className: "gp-heading" }, h("h3", null, t("holdersTitle")),
          h("span", { className: "gp-spacer" }),
          r && h("small", null, `${time(r.at)} · ${r.ms} ms`),
          button(t("scanHolders"), scan, { disabled, className: "gp-main" })),
        h("details", { className: "gp-method" },
          h("summary", null, t("method")), h("small", null, t("holderHelp"))),
        r && h("div", { className: "gp-grid", role: "status" },
          ...[["textSize", size(r.total)], ["live", r.live], ["cold", r.cold], ["stateCount", r.states]].map(([key, value]) =>
            h("div", { key, className: "gp-metric" }, h("small", null, t(key)), h("b", null, value ?? "—")))),
        r && (r.partial || r.skipped > 0 || r.live == null || r.cold == null || r.states == null) &&
          h("div", { className: "gp-alert" }, t("holderPartial")),
        r && h("div", { className: "gp-heading" }, h("small", null, t(r.events ? "holderRank" : "holderEmpty")),
          h("span", { className: "gp-spacer" }), h("small", null, `${t("scanned")} ${r.scanned}/${r.events}`)),
        r?.top.map((row, i) => {
          const label = labels?.[i];
          return h("details", { className: "gp-holder", key: `${r.at}-${i}` },
            h("summary", null,
              h("span", { className: "gp-rank" }, i + 1),
              h("span", null, h("b", { dir: "auto" }, label?.title || t("untitled")),
                h("small", null, h("code", null, row.prefix), " · ", t(row.origin))),
              h("span", { className: "gp-amount" }, size(row.bytes),
                h("small", null, pct(row.bytes, r.total)),
                h("span", { className: "gp-bar" }, h("span", { style: { width: pct(row.bytes, r.total) } })))),
            h("div", { className: "gp-detail" },
              h("div", null, "ID · ", h("code", null, label?.id || row.prefix)),
              h("small", null, `${t("scanned")} ${row.scanned}/${row.count} · ${t("holderPath")} · `,
                ({ live: "sessions → Session.log", cold: "sessionQuery → _observations.cache → events", state: "sessionData → states → cells → state" })[row.origin]),
              table(t("breakdown"), [t("kind"), t("items"), t("textSize"), "%"],
                row.groups.map(g => [g.kind === "other" ? t("otherEvent") : g.kind, g.count, size(g.bytes), pct(g.bytes, row.bytes)]))));
        }));
    }
    function Retention({ data }) {
      const r = data.retention;
      if (!r) return null;
      const trend = r.trend ?? [], bases = r.gcBaselines ?? [], clues = r.clues ?? [];
      const limits = r.limits ?? {};
      const latest = bases.at(-1) ?? null, newest = trend.at(-1) ?? null;
      const observed = newest && trend[0] ? newest.at - trend[0].from : 0;
      const bucketMin = Math.round((limits.bucketMs ?? 0) / 60000);
      const hours = (limits.windowMs ?? 0) / 3600000;
      const hoursText = (Number.isInteger(hours) ? hours : hours.toFixed(1)) + t("hourUnit");
      const value = (c, v) =>
        v == null ? "—" : c.unit === "count" ? String(v) : fmtNum(v) + " MiB";
      const delta = (c) =>
        c.delta == null ? "—"
          : c.unit === "count" ? (c.delta > 0 ? "+" : "") + c.delta
            : signedNum(c.delta) + " MiB";
      const rate = (c) =>
        c.estimatedPerMinute == null ? "—"
          : signedNum(c.estimatedPerMinute) + t(c.unit === "count" ? "perMinCount" : "perMinMiB");
      return h("section", { className: "gp-memory gp-retention" },
        h("h3", null, t("retention")),
        h("small", null, t("retentionHelp")),
        h("div", null,
          fill("trendMeta", {
            buckets: trend.length, minutes: bucketMin,
            span: observed > 0 ? spanText(observed) : t("collecting"),
            max: limits.buckets ?? trend.length, hours: hoursText,
          }), " · ",
          fill("baselineCount", { count: bases.length, max: limits.baselines ?? bases.length })),
        !trend.length && h("p", null, t("trendEmpty")),
        newest && h("small", { style: { display: "block" } }, fill("peakHint", {
          minutes: bucketMin,
          old: fmtNum(newest.peak.spacesMiB.old), large: fmtNum(newest.peak.spacesMiB.large),
          external: fmtNum(newest.peak.externalMiB), rss: fmtNum(newest.peak.rssMiB),
        })),
        latest
          ? h("div", { className: "gp-chain" },
              h("b", null, t("gcBaseline")), " · ", stamp(latest.at), " · ",
              fill("baselineMeta", { count: latest.gcCount, ms: fmtNum(latest.gcMs, 3) }),
              h("div", null, `${t("rss")} ${fmtNum(latest.rssMiB)} MiB · ${t("heap")} ${fmtNum(latest.heapMiB)} MiB · ${t("old")} ${fmtNum(latest.spacesMiB.old)} MiB · ${t("large")} ${fmtNum(latest.spacesMiB.large)} MiB · ${t("otherSpace")} ${fmtNum(latest.spacesMiB.other)} MiB`),
              h("div", null, `${t("external")} ${fmtNum(latest.externalMiB)} MiB · ${t("arrayBuffers")} ${fmtNum(latest.arrayBuffersMiB)} MiB · ${t("malloced")} ${fmtNum(latest.mallocedMiB)} MiB`),
              h("div", null, `${t("contexts")} ${latest.contexts} · ${t("detachedContexts")} ${latest.detachedContexts}`),
              h("small", null, t("baselineHint")))
          : h("p", null, t("noBaseline")),
        clues.length > 0 && h("div", null,
          h("b", null, t("retentionClues")),
          table(t("clueCaption"),
            [t("category"), t("basis"), t("from"), t("to"), t("change"), t("rateEst"), t("signal")],
            clues.map((c) => [
              t(clueNames[c.key] ?? c.key),
              t(clueBases[c.basis] ?? "basisNone"),
              value(c, c.from),
              value(c, c.to),
              delta(c),
              rate(c),
              t(clueStatuses[c.status] ?? "clueInsufficient"),
            ]))),
        clues.length > 0 && h("small", { style: { display: "block" } }, t("clueNoneHint")),
        r.estimates?.rssResidualMiB != null &&
          h("div", null, fill("rssResidual", { value: fmtNum(r.estimates.rssResidualMiB) })),
        r.estimates?.rssResidualMiB != null &&
          h("small", { style: { display: "block" } }, t("rssResidualHint")),
        h("small", { style: { display: "block" } }, t("distinguish")),
        h("small", { style: { display: "block" } }, t("privacyRetention")),
      );
    }

    function Memory({ data }) {
      const p = data.history.at(-1), rt = data.runtime;
      const rows = Object.entries(data.gcWindow);
      const total = data.stalls.reduce((n, e) => n + e.ms, 0);
      const overlap = data.stalls.reduce((n, e) => n + e.gcOverlapMs, 0);
      return h("section", { className: "gp-memory" },
        h("h3", null, t("windowGC")),
        h("div", null, t("overlap"), " ", h("b", null, overlap.toFixed(1), " ms"), " / ", total.toFixed(1), " ms"),
        h("small", null, t("unionHint")),
        rows.length ? table(t("sampleNote"), [t("kind"), t("eventsGC"), t("sumGC"), "P95 ms", "P99 ms", t("longest") + " ms"],
          rows.map(([k, r]) => [t(k), r.count, r.totalMs, r.p95Ms, r.p99Ms, r.maxMs]))
          : h("p", null, t("gcEmpty")),
        h("details", null, h("summary", null, t("memory"), " · Node ", rt.node, " · V8 ", rt.v8),
          h("small", null, t("spaceHint")),
          p?.spaces && h("div", { className: "gp-spaces" },
            ...["young", "old", "large", "other"].map(key => {
              const space = p.spaces[key];
              if (!space) return null;
              const label = t(key === "other" ? "otherSpace" : key);
              return h("div", { key }, h("b", null, label), " ", space.used, " / ", space.size,
                h("meter", { "aria-label": label, max: space.size || 1, value: space.used }));
            })),
          p?.spaces && h("div", null, `${t("external")} ${p.external} MiB · ArrayBuffer ${p.arrayBuffers} MiB`),
          h("div", null, t("limit"), " ", rt.heapLimitMiB, " MiB"),
          h("small", null, t("flags")),
          h("div", null, Object.entries(rt.flags).map(([k, v]) => `--${k}=${v}`).join(" · ") || t("auto"))));
    }

    function DiagnosticResult({ data }) {
      const c = data.collections;
      const title = (label, r) => `${t(label)} · ${time(r.started)} · ${(r.durationMs / 1000).toFixed(1)} s`;
      return h(React.Fragment, null,
        c && h("section", { className: "gp-memory" },
          h("h3", null, title("collections", c)),
          c.count ? table(t("sampleNote"), [t("kind"), t("eventsGC"), t("sumGC"), "P95 ms", "P99 ms"],
            c.types.map(r => [r.type, r.count, r.totalMs, r.p95Ms, r.p99Ms])) : t("gcEmpty"),
          c.count > 0 && table(t("lastGC"), [t("kind"), "ms", t("before"), t("after"), t("delta")],
            c.events.slice(-8).reverse().map(r => [r.gcType, r.ms, r.beforeMiB, r.afterMiB, r.deltaMiB]))),
        ...["survivors", "allocation"].map(mode => {
          const a = data[mode];
          return a && h("section", { className: "gp-memory", key: mode },
          h("h3", null, title(mode, a)),
          a.bytes ? table(t(mode === "survivors" ? "survivorHelp" : "sites"), [t("location"), "MiB", "%"],
            a.sites.map(r => [[r.module, r.fn, r.source].filter(Boolean).join(" / "),
              (r.bytes / 1048576).toFixed(2), (100 * r.bytes / a.bytes).toFixed(1)])) : t("noSites"));
        }));
    }

    function Panel({ close }) {
      const known = React.useRef(null),
        ref = React.useRef(null),
        current = React.useRef(null);
      const [data, set] = React.useState(null),
        [busy, setBusy] = React.useState(false),
        [seconds, setSeconds] = React.useState(10),
        [choice, setMode] = React.useState("cpu"),
        [page, setPage] = React.useState("overview"),
        [error, fail] = React.useState("");
      async function request(action) {
        if (!action && current.current) return;
        if (current.current?.action) return;
        current.current?.abort();
        const c = new AbortController();
        c.action = action;
        current.current = c;
        const timeout = setTimeout(() => c.abort(), 10000);
        if (action) setBusy(true);
        try {
          const resp = await fetch("/api/ghost-performance", {
            cache: "no-store",
            headers: {
              "X-Ghost-Labels": "1",
              ...(known.current ? { "X-Ghost-Report": String(known.current) } : {}),
            },
            credentials: "same-origin",
            signal: c.signal,
            ...(action
              ? {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    "X-Ghost-Performance": "1",
                    "X-Ghost-Labels": "1",
                  },
                  body: JSON.stringify({ action, seconds }),
                }
              : {}),
          });
          const result = await resp.json().catch(() => null);
          if (!resp.ok || result?.version !== 1)
            throw Error(
              result?.error ||
                (resp.status === 403 ? t("owner") : t("offline")),
            );
          if (current.current === c) {
            known.current = result.reportId;
            set((old) =>
              result.report === undefined && old?.reportId === result.reportId
                ? { ...result, report: old.report, previous: old.previous }
                : result,
            );
            fail("");
          }
        } catch (e) {
          if (current.current === c)
            fail(c.signal.aborted ? t("timeout") : e.message);
        } finally {
          clearTimeout(timeout);
          if (current.current === c) {
            current.current = null;
            setBusy(false);
          }
        }
      }
      React.useEffect(() => {
        const el = ref.current;
        el.showModal();
        request();
        const refresh = () => {
          if (!document.hidden) request();
        };
        document.addEventListener("visibilitychange", refresh);
        const timer = setInterval(refresh, 2000);
        return () => {
          document.removeEventListener("visibilitychange", refresh);
          clearInterval(timer);
          current.current?.abort();
          current.current = null;
        };
      }, []);
      const rec = data?.recording,
        mode = rec?.mode ?? (data?.runtime ? choice : "cpu"),
        enabled = data?.enabled;
      const pages = ["overview"];
      if (data && "holders" in data) pages.push("sessionsPage");
      if (data?.retention) pages.push("trendPage");
      pages.push("recordPage");
      const active = pages.includes(page) ? page : "overview";
      return h(
        "dialog",
        {
          ref,
          className: "gp-panel",
          onClose: close,
          "aria-label": t("title"),
        },
        h("style", null, css),
        h(
          "header",
          null,
          h("h2", null, "Ghost Performance"),
          h(
            "span",
            { className: "gp-badge" },
            error
              ? t("error")
              : !data
                ? t("loading")
                : rec
                  ? t("profiling")
                  : enabled
                    ? t("watching")
                    : t("paused"),
          ),
          h("span", { className: "gp-spacer" }),
          button(t("reload"), () => request(), { disabled: busy }),
          button(t("close"), () => ref.current.close(), { autoFocus: true }),
          data && h("nav", { "aria-label": t("title") }, ...pages.map(key =>
            button(t(key), () => { setPage(key); ref.current.scrollTop = 0; },
              { key, "aria-pressed": active === key }))),
        ),
        h(
          "div",
          { className: "gp-maincontent" },
          error && h("div", { role: "alert", className: "gp-alert" }, error),
          data &&
            h(
              React.Fragment,
              null,
              !enabled && h("small", null, t("saved")),
                data.hostVersion !== clientVersion &&
                  h(
                    "div",
                    { role: "status", className: "gp-alert" },
                    t("mismatch"),
                  ),
              h("div", { className: "gp-page", hidden: active !== "overview" },
                h(Stats, { data }),
                data.runtime && h(Memory, { data }),
              ),
              h("div", { className: "gp-page", hidden: active !== "sessionsPage" },
                "holders" in data && h(Holders, { report: data.holders, labels: data.holderLabels, scan: () => request("holders"), disabled: busy || !!rec || !enabled }),
              ),
              h("div", { className: "gp-page", hidden: active !== "trendPage" },
                data.retention && h(Retention, { data }),
              ),
              h("div", { className: "gp-page", hidden: active !== "recordPage" },
                h(
                  "section",
                  null,
                  h("h3", null, t(data.runtime ? "measure" : "diagnosis")),
                  h("small", null, t(({ collections: "gcHelp", allocation: "allocHelp", survivors: "survivorHelp" })[mode] ?? "overhead")),
                  h(
                    "div",
                    { className: "gp-actions" },
                    data.runtime && h("select", {
                      "aria-label": t("mode"), value: mode, disabled: busy || !!rec,
                      onChange: e => setMode(e.target.value),
                    }, ...["cpu", "collections", "allocation", ...("survivors" in data ? ["survivors"] : [])].map(k =>
                      h("option", { key: k, value: k }, k === "cpu" ? "CPU" : t(k)))),
                    rec
                      ? h(
                          "b",
                          null,
                          rec.phase === "running"
                            ? `${t("remaining")} ${rec.left}${t("seconds")}`
                            : t("handling"),
                        )
                      : h(
                          "select",
                          {
                            "aria-label": t("duration"),
                            value: seconds,
                            onChange: (e) => setSeconds(Number(e.target.value)),
                            disabled: busy,
                          },
                          ...[10, 30, 60].map((s) =>
                            h("option", { key: s, value: s }, s, t("seconds")),
                          ),
                        ),
                    button(
                      rec ? t("stop") : t("start"),
                      () => request(rec ? "stop" : mode === "cpu" ? "start" : mode),
                      {
                        className: "gp-main",
                        disabled:
                          busy || !enabled || (!!rec && rec.phase !== "running"),
                      },
                    ),
                  ),
                  rec &&
                    h("progress", {
                      "aria-label": t("progress"),
                      max: rec.seconds,
                      value: rec.seconds - rec.left,
                    }),
                  data.error && h("p", { role: "alert" }, data.error),
                ),
                data.runtime && h(DiagnosticResult, { data }),
                data.report &&
                  h(Report, {
                    key: data.reportId,
                    r: data.report,
                    prev: data.previous,
                  }),
              ),
              h(
                "section",
                { className: "gp-footer" },
                h(
                  "div",
                  { className: "gp-actions" },
                  button(
                    enabled ? t("disable") : t("enable"),
                    () => request(enabled ? "disable" : "enable"),
                    { disabled: busy || !!rec },
                  ),
                  button(t("export"), () => download(data), {
                    disabled: busy || !!rec,
                  }),
                  button(t("reset"), () => request("reset"), {
                    disabled: busy || !!rec,
                  }),
                  h("span", { className: "gp-spacer" }),
                  h("small", null, t("refresh")),
                ),
                h("div", { className: "gp-muted" }, t("reportId" in data ? "lastTwo" : "legacy")),
                h(
                  "small",
                  null,
                  `${t("clientVer")} ${clientVersion} · Host ${data.hostVersion || t("unknownVer")}`,
                ),
              ),
            ),
        ),
      );
    }
    function Dock() {
      const [open, toggle] = React.useState(false);
      return h(
        React.Fragment,
        null,
        button(t("dock"), () => toggle(true), {
          "aria-haspopup": "dialog",
          title: "Ghost Performance",
          style: {
            cursor: "pointer",
            color: "inherit",
            background: "transparent",
            border: "1px solid currentColor",
            borderRadius: 12,
            padding: "3px 10px",
            fontSize: 13,
          },
        }),
        open && h(Panel, { close: () => toggle(false) }),
      );
    }
    return {
      inject: ["slots", "locale"],
      apply(ctx) {
        ctx.effect(
          () => ctx.locale.register("ghostPerformance", dict),
          "ghost-performance.locale",
        );
        t = ctx.locale.bind("ghostPerformance");
        ctx.slots.inject("conversation.composer.dock", () =>
          ctx.slots.register(
            {
              name: "conversation.composer.dock",
              id: "ghost-performance",
              order: 6,
              label: "Ghost Performance",
            },
            Dock,
          ),
        );
      },
    };
  },
});
