import { getHeapSpaceStatistics, getHeapStatistics } from "node:v8";

const mb = bytes => Math.round(bytes / 1048576 * 100) / 100;
const ms = value => Math.round(value * 1000) / 1000;
const hundredths = value => Math.round(value * 100) / 100;
const number = value => (Number.isFinite(value) ? value : 0);

// Passive long-term retention bounds. The 1 s history ring is unchanged; the
// long-term trend and post-major-GC baselines are separate, bounded buffers.
// 240 buckets × 2 min = 8 h, enough to cover a typical multi-hour Host run.
export const RETENTION_LIMITS = Object.freeze({
  bucketMs: 120000,
  buckets: 240,
  windowMs: 120000 * 240,
  baselines: 64,
});

export function createRetention() {
  return { buckets: [], baselines: [] };
}

export function clearRetention(retention) {
  retention.buckets.length = 0;
  retention.baselines.length = 0;
}

// Keep only numeric memory/GC switches. Never export argv, paths or NODE_OPTIONS.
export function tuning(argv, options = "") {
  const flags = {};
  const allowed = /^--(max-old-space-size|max-old-space-size-percentage|max-semi-space-size|initial-old-space-size|v8-pool-size|heap-growing-percent|concurrent-marking-max-worker-num|stack-trace-limit)=([0-9]+)$/;
  for (const token of [...options.split(/\s+/), ...argv]) {
    const match = allowed.exec(token.replaceAll("_", "-"));
    if (match) flags[match[1]] = Number(match[2]);
  }
  return flags;
}

export const runtime = {
  node: process.versions.node, v8: process.versions.v8,
  heapLimitMiB: mb(getHeapStatistics().heap_size_limit),
  flags: tuning(process.execArgv, process.env.NODE_OPTIONS),
};

function groupSpaces(rows) {
  const spaces = {};
  for (const { space_name, space_size, space_used_size } of rows) {
    const key = space_name.endsWith("large_object_space") ? "large"
      : space_name === "new_space" ? "young" : space_name === "old_space" ? "old" : "other";
    const row = spaces[key] ??= { used: 0, size: 0 };
    row.used += space_used_size;
    row.size += space_size;
  }
  for (const row of Object.values(spaces)) {
    row.used = mb(row.used);
    row.size = mb(row.size);
  }
  return spaces;
}

export function memory(mem) {
  return { spaces: groupSpaces(getHeapSpaceStatistics()), external: mb(mem.external), arrayBuffers: mb(mem.arrayBuffers) };
}

// Read only numeric category totals after a naturally observed major GC. No
// object names, paths, cache contents or references are ever read or exported.
export function retentionBaseline(mem, at, gcMs, gcCount = 1, stats = getHeapStatistics(), rows = getHeapSpaceStatistics()) {
  const spaces = groupSpaces(rows);
  return {
    at: Math.round(number(at)),
    gcCount: Math.max(0, Math.trunc(number(gcCount))),
    gcMs: ms(number(gcMs)),
    rssMiB: mb(number(mem.rss)),
    heapMiB: mb(number(mem.heapUsed)),
    spacesMiB: {
      young: spaces.young?.used ?? 0,
      old: spaces.old?.used ?? 0,
      large: spaces.large?.used ?? 0,
      other: spaces.other?.used ?? 0,
    },
    externalMiB: mb(number(mem.external)),
    arrayBuffersMiB: mb(number(mem.arrayBuffers)),
    mallocedMiB: mb(number(stats.malloced_memory)),
    peakMallocedMiB: mb(number(stats.peak_malloced_memory)),
    contexts: Math.trunc(number(stats.number_of_native_contexts)),
    detachedContexts: Math.trunc(number(stats.number_of_detached_contexts)),
    globalHandlesMiB: mb(number(stats.used_global_handles_size)),
  };
}

const trendKeys = ["rss", "heap", "external", "arrayBuffers", "young", "old", "large", "other"];

function trendValues(sample) {
  const spaces = sample.spaces ?? {};
  return {
    rss: number(sample.rss),
    heap: number(sample.heap),
    external: number(sample.external),
    arrayBuffers: number(sample.arrayBuffers),
    young: number(spaces.young?.used),
    old: number(spaces.old?.used),
    large: number(spaces.large?.used),
    other: number(spaces.other?.used),
  };
}

// Aggregate the existing 1 s sample into a 2 min bucket. Each bucket keeps
// the first and last readings plus per-field peaks (not a sample snapshot).
// This performs no system or V8 reads; callers pass the sample from the tick.
export function observeRetention(retention, sample) {
  const at = Number(sample.at);
  if (!Number.isFinite(at)) return;
  const start = Math.floor(at / RETENTION_LIMITS.bucketMs) * RETENTION_LIMITS.bucketMs;
  let bucket = retention.buckets.at(-1);
  if (!bucket || start > bucket.start) {
    bucket = { start, from: at, at, n: 0, first: null, last: null, peak: null, gcCount: 0, gcMs: 0 };
    retention.buckets.push(bucket);
    if (retention.buckets.length > RETENTION_LIMITS.buckets) retention.buckets.shift();
  }
  const values = trendValues(sample);
  if (!bucket.n) {
    bucket.first = { ...values };
    bucket.peak = { ...values };
  } else {
    for (const key of trendKeys) bucket.peak[key] = Math.max(bucket.peak[key], values[key]);
    bucket.at = Math.max(bucket.at, at);
  }
  bucket.last = values;
  bucket.n++;
  bucket.gcCount += number(sample.gc);
  bucket.gcMs += number(sample.gcMs);
}

export function addRetentionBaseline(retention, baseline) {
  retention.baselines.push(baseline);
  if (retention.baselines.length > RETENTION_LIMITS.baselines) retention.baselines.shift();
}

function roundTrend(values) {
  return {
    rssMiB: hundredths(values.rss),
    heapMiB: hundredths(values.heap),
    spacesMiB: { young: hundredths(values.young), old: hundredths(values.old),
      large: hundredths(values.large), other: hundredths(values.other) },
    externalMiB: hundredths(values.external),
    arrayBuffersMiB: hundredths(values.arrayBuffers),
  };
}

function deltaInfo(from, to, spanMs, unit) {
  const delta = unit === "count" ? to - from : hundredths(to - from);
  // Do not extrapolate a per-minute rate from a very short observation window.
  const estimatedPerMinute = spanMs >= 60000 ? hundredths(delta / (spanMs / 60000)) : null;
  const stable = unit === "count" ? delta === 0 : Math.abs(delta) < 0.5;
  return { unit, from, to, delta, spanMs,
    estimatedPerMinute, status: stable ? "stable" : delta > 0 ? "rising" : "falling", estimated: true };
}

// Category-level holding clues. `gcBaseline` compares post-major-GC readings,
// `trend` compares the first reading of the oldest bucket with the last reading
// of the newest bucket. `young` is allocation churn and is intentionally not
// ranked as a retention clue. These are estimates, never object references or
// proof of a leak.
const clueDefs = [
  { key: "old", unit: "MiB", trend: p => p.spacesMiB.old, baseline: b => b.spacesMiB.old },
  { key: "large", unit: "MiB", trend: p => p.spacesMiB.large, baseline: b => b.spacesMiB.large },
  { key: "other", unit: "MiB", trend: p => p.spacesMiB.other, baseline: b => b.spacesMiB.other },
  { key: "external", unit: "MiB", trend: p => p.externalMiB, baseline: b => b.externalMiB },
  { key: "arrayBuffers", unit: "MiB", trend: p => p.arrayBuffersMiB, baseline: b => b.arrayBuffersMiB },
  { key: "malloced", unit: "MiB", baseline: b => b.mallocedMiB },
  { key: "contexts", unit: "count", baseline: b => b.contexts },
  { key: "detachedContexts", unit: "count", baseline: b => b.detachedContexts },
  { key: "rss", unit: "MiB", trend: p => p.rssMiB, baseline: b => b.rssMiB, preferTrend: true },
];

function clueFor(def, trend, baselines) {
  const none = { key: def.key, basis: "none", unit: def.unit, from: null, to: null, delta: null,
    spanMs: null, estimatedPerMinute: null, status: "insufficient", estimated: true };
  const gc = baselines.length >= 2 && def.baseline ? ["gcBaseline", baselines[0], baselines.at(-1), def.baseline] : null;
  const oldest = trend[0], newest = trend.at(-1);
  const recent = oldest && newest.at > oldest.from && def.trend
    ? ["trend", oldest.first, newest.last, def.trend, newest.at - oldest.from] : null;
  const pick = def.preferTrend ? recent || gc : gc || recent;
  if (!pick) return none;
  const [basis, first, last, read] = pick;
  const from = def.unit === "count" ? Math.trunc(number(read(first))) : hundredths(number(read(first)));
  const to = def.unit === "count" ? Math.trunc(number(read(last))) : hundredths(number(read(last)));
  const spanMs = Math.max(0, pick[4] ?? last.at - first.at);
  return { key: def.key, basis, ...deltaInfo(from, to, spanMs, def.unit) };
}

export function retentionView(retention) {
  const trend = retention.buckets.map(b => ({
    from: b.from,
    at: b.at,
    samples: b.n,
    first: roundTrend(b.first),
    last: roundTrend(b.last),
    peak: roundTrend(b.peak),
    gcCount: Math.trunc(b.gcCount),
    gcMs: hundredths(b.gcMs),
  }));
  const gcBaselines = retention.baselines.map(b => ({ ...b, spacesMiB: { ...b.spacesMiB } }));
  const clues = clueDefs.map(def => clueFor(def, trend, gcBaselines));
  const latest = trend.at(-1)?.last;
  const rssResidualMiB = latest
    ? Math.max(0, hundredths(latest.rssMiB - latest.heapMiB - latest.externalMiB))
    : null;
  return {
    version: 1,
    limits: { ...RETENTION_LIMITS },
    trend,
    gcBaselines,
    clues,
    estimates: { rssResidualMiB, rssResidualFrom: "latestTrendBucketLast" },
    disclosure: {
      rawReadingsMeasured: true,
      estimatesDerived: true,
      realReferencesObserved: false,
      heapSnapshot: false,
      forcedGc: false,
      objectContentsRead: false,
      baselineApproximate: true,
      baselineSource: "gc-observer-callback",
    },
  };
}

// Use the union of intersecting GC intervals so nested events cannot double count.
export function overlap(events, start, end) {
  const ranges = [];
  for (const e of events) {
    if (e.end <= start || e.end - e.ms >= end) continue;
    ranges.push([Math.max(start, e.end - e.ms), Math.min(end, e.end)]);
  }
  let total = 0, cursor = start;
  for (const [from, to] of ranges.sort((a, b) => a[0] - b[0])) {
    total += Math.max(0, to - Math.max(cursor, from));
    cursor = Math.max(cursor, to);
  }
  return ms(total);
}

export function percentiles(values) {
  if (!values.length) return {};
  values.sort((a, b) => a - b);
  const at = p => ms(values[Math.ceil(values.length * p) - 1]);
  return { p95Ms: at(.95), p99Ms: at(.99) };
}

export function collectionSummary(statistics) {
  const groups = new Map();
  const events = statistics.map(({ gcType, beforeGC, afterGC, cost }) => {
    const before = beforeGC.heapStatistics.usedHeapSize;
    const after = afterGC.heapStatistics.usedHeapSize;
    if (!groups.has(gcType)) groups.set(gcType, []);
    groups.get(gcType).push(cost / 1000); // GCProfiler reports microseconds.
    return { gcType, ms: ms(cost / 1000), beforeMiB: mb(before), afterMiB: mb(after), deltaMiB: mb(after - before) };
  });
  const types = [...groups].map(([type, times]) => ({ type, count: times.length,
    totalMs: ms(times.reduce((sum, t) => sum + t, 0)), ...percentiles(times) }));
  return { count: events.length, types, events: events.slice(-256) };
}

export function allocationSummary(head, sanitize) {
  const rows = new Map(), stack = [head];
  let bytes = 0;
  while (stack.length) {
    const node = stack.pop();
    for (const child of node.children ?? []) stack.push(child);
    if (!(node.selfSize > 0)) continue;
    const site = sanitize(node.callFrame);
    const key = JSON.stringify(site);
    const row = rows.get(key) ?? { ...site, bytes: 0 };
    bytes += node.selfSize;
    row.bytes += node.selfSize;
    rows.set(key, row);
  }
  return { bytes, sites: [...rows.values()].sort((a, b) => b.bytes - a.bytes).slice(0, 12) };
}
