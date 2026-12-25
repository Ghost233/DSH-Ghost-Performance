import { getHeapSpaceStatistics, getHeapStatistics } from "node:v8";

const mb = bytes => Math.round(bytes / 1048576 * 100) / 100;
const ms = value => Math.round(value * 1000) / 1000;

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

export function memory(mem) {
  const spaces = {};
  for (const { space_name, space_size, space_used_size } of getHeapSpaceStatistics()) {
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
  return { spaces, external: mb(mem.external), arrayBuffers: mb(mem.arrayBuffers) };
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
