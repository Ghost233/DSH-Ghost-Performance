window.__ModuleLoader__.load({
  id: "dsh-ghost-performance",
  factory(require) {
    const React = require("react"),
      h = React.createElement;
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
          "仅保留本进程的最近指标与上次采样摘要。导出含时间、模块名和函数名，不含会话正文。",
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
          "Only recent metrics and the last summary are retained in memory. Exports include times, modules and functions, without chat content.",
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
      lastTwo:
        "本机内存保留最近两份采样摘要。导出含模块名、函数名和相对文件名，不含会话正文。",
    });
    Object.assign(dict.en, {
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
      lastTwo:
        "Two summaries retained in memory. Export includes module, function and file names, without chat content.",
    });
    const css = `
      .gp-report details{border-bottom:1px solid var(--line);padding:9px 0;overflow-wrap:anywhere}.gp-report summary{cursor:pointer}.gp-report strong{color:var(--blue)}.gp-chain{background:var(--soft);border-radius:10px;padding:12px;margin-top:6px;line-height:1.8}.gp-gc{display:flex;gap:10px;flex-wrap:wrap;margin:6px 0}.gp-report table{width:100%;table-layout:fixed;border-collapse:collapse;font:inherit;margin:10px 0}.gp-report :is(td,th){text-align:right;padding:7px 3px;border-bottom:1px solid var(--line);overflow-wrap:anywhere}.gp-report :is(td,th):first-child{text-align:left;width:46%}.gp-report summary:focus-visible{outline:2px solid var(--blue)}
      .gp-panel{--ink:var(--dsw-alias-label-primary,#172842);--blue:#2554cb;--soft:#eff4ff;--muted:var(--dsw-alias-label-secondary,#506380);--line:var(--dsw-alias-border-l1,#d6e0ef);--paper:var(--dsw-alias-bg-l1,white);background:var(--paper);color:var(--ink);width:min(740px,94vw);max-height:88dvh;overscroll-behavior:contain;box-sizing:border-box;border:1px solid var(--line);border-radius:18px;padding:0;font:14px/1.55 system-ui,sans-serif;font-variant-numeric:tabular-nums}
      .gp-panel::backdrop{background:#101d3990}.gp-panel *{box-sizing:border-box}.gp-panel header,.gp-actions,.gp-heading{display:flex;align-items:center;gap:9px;flex-wrap:wrap}.gp-panel header{position:sticky;top:0;background:var(--paper);z-index:1;padding:15px 20px;border-bottom:1px solid var(--line)}
      .gp-panel h2,.gp-panel h3{margin:0;font-size:16px;color:inherit}.gp-panel h2{font-size:18px}.gp-panel .gp-spacer{flex:1}.gp-panel .gp-maincontent{padding:18px 20px;display:grid;gap:16px}.gp-panel section{min-width:0}.gp-panel small,.gp-muted{font-size:13px;color:var(--muted)}
      .gp-panel button,.gp-panel select{font:inherit;color:var(--ink);background:var(--paper);border:1px solid var(--line);padding:6px 11px;border-radius:9px;cursor:pointer}.gp-panel button:hover{background:var(--soft)}.gp-panel button:focus-visible,.gp-panel select:focus-visible{outline:3px solid #679efe}.gp-panel button:disabled{opacity:.55;cursor:default}.gp-panel button.gp-main{background:var(--blue);color:var(--paper);border-color:var(--blue);font-weight:650}.gp-panel button[aria-pressed=true]{background:var(--soft);color:var(--blue);border-color:var(--blue)}
      .gp-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.gp-metric{border-radius:12px;background:var(--soft);padding:12px}.gp-metric b{display:block;font-size:22px;letter-spacing:-.6px}.gp-metric em{font:12px system-ui;margin-left:4px}.gp-heading{margin-bottom:8px}.gp-plot{height:94px;display:flex;align-items:end;gap:1px;position:relative;border-bottom:1px solid var(--line);background:var(--soft);border-radius:10px 10px 0 0;overflow:hidden}.gp-plot i{flex:1;background:#4c83e8;min-width:0}.gp-plot i.hot{background:#e97832}.gp-plot span{position:absolute;width:100%;left:0;border-top:1px dashed #cb692c;text-align:right;color:var(--ink);font-size:12px;line-height:18px}.gp-plot span b{background:var(--paper);padding:0 5px}.gp-panel ol{list-style:none;padding:0;margin:6px 0}.gp-panel li{display:flex;gap:8px;align-items:center;border-bottom:1px solid var(--line);padding:7px 0}.gp-panel li>div{flex:1;min-width:0;overflow-wrap:anywhere}.gp-panel li strong{color:var(--blue)}.gp-panel .gp-badge{border-radius:8px;background:var(--soft);padding:3px 8px;color:var(--blue);font-size:13px}.gp-panel .gp-alert{color:#b44b15}.gp-panel .gp-actions{margin-top:9px}.gp-panel progress{width:100%;accent-color:var(--blue)}
      @media(max-width:560px){.gp-grid{grid-template-columns:1fr 1fr}.gp-panel .gp-maincontent,.gp-panel header{padding:12px}.gp-panel .gp-metric b{font-size:20px}}
      @media(prefers-color-scheme:dark){.gp-panel{--paper:#152238;--ink:#f2f6ff;--muted:#b9c8df;--blue:#96bdff;--soft:#203554;--line:#38506e}.gp-panel .gp-alert{color:#ffbe8b}}
    `;
    const time = (t) =>
      new Date(t).toLocaleTimeString("zh-CN", { hour12: false });
    const button = (label, onClick, props = {}) =>
      h("button", { type: "button", onClick, ...props }, label);
    function download(data) {
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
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
                    s.gc ? t("gcHit") : t("noGC"),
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
      const base = only ? r.matched : r.active,
        rows = only ? r.duringStalls : r.hotspots,
        pkgs = only ? r.modulesDuringStalls : r.modules;
      const showScope = tab === "functions" || tab === "packages";
      let content;
      if (tab === "compare") content = h(Comparison, { r, prev });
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
                    " · ",
                    h("strong", null, s.ms, " ms"),
                    " · ",
                    s.samples,
                    " ",
                    t("count"),
                    s.chain[0] && " · " + s.chain[0].fn,
                  ),
                  h(GC, { gc: s.gc }),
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
          `${(r.durationMs / 1000).toFixed(1)} s · ${r.samples} ${t("count")} · ${r.active} ${t("nonIdle")} · ${t("eventCount")} ${r.stalls.length}`,
        ),
        h(GC, { gc: r.gc }),
        h("small", null, t("gcTip")),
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
        showScope &&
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
    function Panel({ close }) {
      const known = React.useRef(null),
        ref = React.useRef(null),
        current = React.useRef(null);
      const [data, set] = React.useState(null),
        [busy, setBusy] = React.useState(false),
        [seconds, setSeconds] = React.useState(10),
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
            headers: known.current
              ? { "X-Ghost-Report": String(known.current) }
              : {},
            credentials: "same-origin",
            signal: c.signal,
            ...(action
              ? {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    "X-Ghost-Performance": "1",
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
        enabled = data?.enabled;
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
              h(Stats, { data }),
              h(
                "section",
                null,
                h("h3", null, t("diagnosis")),
                h("small", null, t("overhead")),
                h(
                  "div",
                  { className: "gp-actions" },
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
                    () => request(rec ? "stop" : "start"),
                    {
                      className: "gp-main",
                      disabled:
                        busy || !enabled || (!!rec && rec.phase !== "running"),
                    },
                  ),
                  h("span", { className: "gp-spacer" }),
                  button(
                    enabled ? t("disable") : t("enable"),
                    () => request(enabled ? "disable" : "enable"),
                    { disabled: busy || !!rec },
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
              data.report &&
                h(Report, {
                  key: data.reportId,
                  r: data.report,
                  prev: data.previous,
                }),
              h(
                "section",
                null,
                h("small", null, t("lastTwo")),
                h(
                  "div",
                  { className: "gp-actions" },
                  button(t("export"), () => download(data), {
                    disabled: busy || !!rec,
                  }),
                  button(t("reset"), () => request("reset"), {
                    disabled: busy || !!rec,
                  }),
                  h("span", { className: "gp-spacer" }),
                  h("small", null, t("refresh")),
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
