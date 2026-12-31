import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../client.js", import.meta.url), "utf8");

// Minimal React/DOM harness: renders the dock once, collects text/buttons and
// lets the export button serialize the state through the real download path.
function mount(state, lang = "zh") {
  let dock, dict, exported = null, clicked = "";
  let opened = false;
  const react = {
    Fragment: Symbol("fragment"),
    useRef: (value) => ({ current: value }),
    useEffect: () => {},
    useState: (value) => {
      if (!opened) {
        opened = true;
        return [true, () => {}];
      }
      return [value === null ? state : value, () => {}];
    },
    createElement: (type, props, ...children) => {
      if (typeof type === "function") return type(props || {});
      return {
        type,
        props: props || {},
        children: children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false),
      };
    },
  };
  const loader = {
    load({ factory }) {
      factory(() => react).apply({
        effect: (f) => f(),
        locale: {
          register: (_, d) => (dict = d),
          bind: () => (k) => dict[lang][k],
        },
        slots: { inject: (_, f) => f(), register: (_, c) => (dock = c) },
      });
    },
  };
  class FakeBlob {
    constructor(parts, options) {
      this.parts = parts;
      this.type = options?.type;
    }
  }
  vm.runInNewContext(source, {
    window: { __ModuleLoader__: loader },
    Blob: FakeBlob,
    URL: {
      createObjectURL: (blob) => {
        exported = blob;
        return "blob:test";
      },
      revokeObjectURL: () => {},
    },
    document: { createElement: () => ({ click() { clicked = "a"; } }) },
    setTimeout: () => 1,
    clearTimeout: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
  });
  const tree = dock();
  const text = (node) => {
    if (node === null || node === undefined || node === false) return "";
    if (typeof node === "string" || typeof node === "number") return String(node);
    if (Array.isArray(node)) return node.map(text).join(" ");
    if (node.type === "style") return "";
    return text(node.children ?? []);
  };
  const buttons = [];
  const walk = (node) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(walk);
    if (node.type === "button") buttons.push(node);
    walk(node.children);
  };
  walk(tree);
  return {
    text: text(tree),
    dict,
    export() {
      const button = buttons.find((b) => text(b.children).includes(lang === "zh" ? "导出 JSON" : "Export JSON"));
      assert.ok(button, "export button rendered");
      button.props.onClick();
      assert.equal(clicked, "a");
      assert.ok(exported, "blob created");
      return JSON.parse(exported.parts[0]);
    },
  };
}

function modernState() {
  const base = 1700000000000;
  return {
    version: 1,
    hostVersion: "1.0.7",
    runtime: { node: "v24.22.3", v8: "13.6", heapLimitMiB: 4096, flags: {} },
    history: [],
    stalls: [],
    gcWindow: {},
    enabled: true,
    reportId: null,
    report: null,
    previous: null,
    collections: null,
    allocation: null,
    retention: {
      version: 1,
      limits: { bucketMs: 120000, buckets: 240, windowMs: 28800000, baselines: 64 },
      trend: [{
        from: base,
        at: base + 119000,
        samples: 120,
        first: { rssMiB: 200, heapMiB: 80, spacesMiB: { young: 2, old: 100, large: 4, other: 2 }, externalMiB: 20, arrayBuffersMiB: 8 },
        last: { rssMiB: 230, heapMiB: 80, spacesMiB: { young: 3, old: 110, large: 5, other: 2.5 }, externalMiB: 28, arrayBuffersMiB: 9 },
        peak: { rssMiB: 240, heapMiB: 95, spacesMiB: { young: 5, old: 115, large: 8, other: 3 }, externalMiB: 35, arrayBuffersMiB: 14 },
        gcCount: 4,
        gcMs: 12.5,
      }],
      gcBaselines: [{
        at: base + 119000, gcCount: 1, gcMs: 3.2, rssMiB: 230, heapMiB: 80,
        spacesMiB: { young: 3, old: 110, large: 5, other: 2.5 }, externalMiB: 28, arrayBuffersMiB: 9,
        mallocedMiB: 5.5, peakMallocedMiB: 6, contexts: 3, detachedContexts: 0, globalHandlesMiB: 0.2,
      }],
      clues: [
        { key: "old", basis: "gcBaseline", unit: "MiB", from: 100, to: 125.5, delta: 25.5, spanMs: 600000, estimatedPerMinute: 2.55, status: "rising", estimated: true },
        { key: "malloced", basis: "gcBaseline", unit: "MiB", from: 5.5, to: 8.25, delta: 2.75, spanMs: 600000, estimatedPerMinute: 0.28, status: "rising", estimated: true },
        { key: "contexts", basis: "gcBaseline", unit: "count", from: 3, to: 4, delta: 1, spanMs: 600000, estimatedPerMinute: 0.1, status: "rising", estimated: true },
        { key: "detachedContexts", basis: "none", unit: "count", from: null, to: null, delta: null, spanMs: null, estimatedPerMinute: null, status: "insufficient", estimated: true },
      ],
      estimates: { rssResidualMiB: 122, rssResidualFrom: "latestTrendBucketLast" },
      disclosure: {
        rawReadingsMeasured: true, estimatesDerived: true, realReferencesObserved: false,
        heapSnapshot: false, forcedGc: false, objectContentsRead: false,
        baselineApproximate: true, baselineSource: "gc-observer-callback",
      },
    },
  };
}

test("1.0.0 reports keep the dock, hotspots and export available", () => {
  const report = {
    started: 10,
    ended: 5010,
    samples: 5,
    active: 4,
    matched: 0,
    stalls: [],
    hotspots: [{ module: "Node", fn: "spawn", count: 4 }],
    duringStalls: [],
  };
  const state = { history: [], stalls: [], enabled: true, report };
  const view = mount(state);
  for (const value of ["性能", "spawn", "导出 JSON", "旧版"])
    assert.ok(view.text.includes(value), value);
  assert.doesNotMatch(view.text, /NaN|undefined ms|逐次停顿/);
});

test("1.0.7 retention panel renders bilingual clues, baseline approximation and estimates", () => {
  const zh = mount(modernState(), "zh");
  for (const value of [
    "长期驻留分析",
    "分区趋势 · 1 个 2 分钟桶 · 已跨 1 分 59 秒 · 最多 240 桶（约 8 小时）",
    "主回收后基线 1 / 64 次",
    "最近 2 分钟桶峰值",
    "115.00 MiB",
    "主回收后近似基线",
    "GCProfiler",
    "不强制触发 GC",
    "类别持有线索（估算）",
    "老生代",
    "100.00 MiB",
    "125.50 MiB",
    "+25.50 MiB",
    "+2.55 MiB/分钟",
    "上升线索",
    "原生 malloc 内存",
    "+2.75 MiB",
    "+0.28 MiB/分钟",
    "原生上下文数",
    "+1",
    "+0.10 个/分钟",
    "已分离上下文数",
    "数据不足",
    "常驻内存差值估算：122.00 MiB",
    "实测：",
    "估算：",
    "真实引用链始终不可见",
    "不抓堆快照、不强制 GC",
    "导出 JSON",
  ]) assert.ok(zh.text.includes(value), value);
  assert.doesNotMatch(zh.text, /NaN|undefined|[{}]/);

  const en = mount(modernState(), "en");
  for (const value of [
    "Long-term retention",
    "Space trend · 1 buckets of 2 min · spanning 1 min 59 s · up to 240 buckets (~8 h)",
    "Post-major-GC baselines 1 / 64",
    "Latest 2 min bucket peaks",
    "Approximate post-major-GC baseline",
    "GCProfiler",
    "Category retention clues (estimated)",
    "+25.50 MiB",
    "+2.55 MiB/min",
    "Rising lead",
    "Native malloc memory",
    "+0.10 /min",
    "Detached contexts",
    "Insufficient",
    "Estimated RSS residual: 122.00 MiB",
    "Measured:",
    "Estimated:",
    "No heap snapshots",
    "Export JSON",
  ]) assert.ok(en.text.includes(value), value);
  assert.doesNotMatch(en.text, /NaN|undefined|[{}]/);
});

test("export JSON includes bounded retention data and version 1.0.7", () => {
  const view = mount(modernState(), "zh");
  const exported = view.export();
  assert.equal(exported.clientVersion, "1.0.7");
  assert.equal(exported.hostVersion, "1.0.7");
  assert.equal(exported.retention.version, 1);
  assert.equal(exported.retention.trend.length, 1);
  assert.deepEqual(Object.keys(exported.retention.trend[0]),
    ["from", "at", "samples", "first", "last", "peak", "gcCount", "gcMs"]);
  assert.deepEqual(Object.keys(exported.retention.trend[0].peak.spacesMiB),
    ["young", "old", "large", "other"]);
  assert.equal(exported.retention.gcBaselines.length, 1);
  assert.equal(exported.retention.gcBaselines[0].mallocedMiB, 5.5);
  assert.equal(exported.retention.clues.find((c) => c.key === "old").estimated, true);
  assert.equal(exported.retention.estimates.rssResidualMiB, 122);
  assert.equal(exported.retention.disclosure.heapSnapshot, false);
  assert.equal(exported.retention.disclosure.forcedGc, false);
  assert.equal(exported.retention.disclosure.realReferencesObserved, false);
  assert.equal(exported.retention.disclosure.baselineApproximate, true);
});

test("holder panel, survivor locations, export and older host", () => {
  const state = modernState();
  assert.doesNotMatch(mount(state).text, /分析当前持有/);
  state.holders = { at: Date.now(), ms: 7, live: 1, cold: 0, total: 1048576, events: 2, scanned: 1, partial: true,
    top: [{ prefix: "abc12345", origin: "live", count: 2, scanned: 1, bytes: 1048576,
      groups: [{ kind: "tool/result", bytes: 1048576, count: 1 }] }] };
  state.survivors = { started: Date.now(), durationMs: 500, bytes: 1024, sites: [{ module: "example-module", bytes: 1024 }] };
  const view = mount(state);
  for (const value of ["分析当前持有", "部分结果", "1.000 MiB", "abc12345", "Session.log", "tool/result", "example-module"]) assert.ok(view.text.includes(value), value);
  assert.match(mount(state, "en").text, /Analyze current holders/);
  assert.deepEqual(view.export().holders, state.holders);
  state.holderLabels = [{ id: "session-abc12345-2222", title: "仅页面可见" }];
  const labeled = mount(state);
  for (const text of ["实时概览", "会话占用", "长期趋势", "限时诊断", "仅页面可见", "session-abc12345-2222"])
    assert.ok(labeled.text.includes(text), text);
  assert.doesNotMatch(JSON.stringify(labeled.export()), /holderLabels|仅页面可见|abc12345-2222/);
});

test("retention dictionary keys exist in both languages", () => {
  const { dict } = mount(modernState(), "zh");
  const added = [
    "retention", "retentionHelp", "trendMeta", "trendEmpty", "collecting", "minUnit", "secUnit", "hourUnit",
    "baselineCount", "gcBaseline", "baselineMeta", "baselineHint", "noBaseline", "arrayBuffers", "malloced",
    "contexts", "detachedContexts", "peakHint", "retentionClues", "clueCaption", "category", "basis", "from", "to",
    "change", "rateEst", "signal", "basisGC", "basisTrend", "basisNone", "clueRising", "clueFalling", "clueStable",
    "clueInsufficient", "perMinMiB", "perMinCount", "distinguish", "rssResidual", "rssResidualHint", "clueNoneHint",
    "privacyRetention",
  ];
  for (const lang of ["zh", "en"]) {
    for (const key of added) {
      assert.equal(typeof dict[lang][key], "string", lang + "." + key);
      assert.ok(dict[lang][key].length > 0, lang + "." + key);
    }
    assert.equal(typeof dict[lang].privacy, "string");
    assert.equal(typeof dict[lang].lastTwo, "string");
  }
  assert.deepEqual(Object.keys(dict.zh).sort(), Object.keys(dict.en).sort());
});
