import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate as next } from "node:timers/promises";
import { url } from "node:inspector";
import { Monitor, summarize } from "../monitor.js";
import {
  overlap,
  percentiles,
  tuning,
  collectionSummary,
  allocationSummary,
  RETENTION_LIMITS,
  createRetention,
  clearRetention,
  retentionBaseline,
  observeRetention,
  addRetentionBaseline,
  retentionView,
} from "../diagnostics.js";

const leaves = (value) =>
  typeof value === "object" && value !== null
    ? Object.values(value).flatMap(leaves)
    : [typeof value];

const trendSample = (at, v) => ({
  at,
  rss: v.rss,
  heap: v.heap,
  external: v.external,
  arrayBuffers: v.arrayBuffers,
  spaces: {
    young: { used: v.young },
    old: { used: v.old },
    large: { used: v.large },
    other: { used: v.other },
  },
  gc: v.gc ?? 0,
  gcMs: v.gcMs ?? 0,
});

test("GC intervals are clipped, merged, and independent of the event counts", () => {
  const events = [{ end: 28, ms: 10 }, { end: 16, ms: 8 }, { end: 13, ms: 2 }, { end: 18, ms: 4 }]
    .map(row => ({ ...row, kind: "minor" }));
  assert.equal(overlap(events, 10, 20), 10);
  assert.equal(overlap(events, 28, 30), 0);
  const r = summarize({ nodes: [], samples: [], startTime: 0, endTime: 20000 }, 0, 20, [{ start: 10, end: 20 }], events);
  assert.equal(r.stalls[0].gcOverlapMs, 10);
  assert.equal(r.gc.minor.p99Ms, 10);
  assert.deepEqual(percentiles(Array.from({ length: 100 }, (_, i) => 100 - i)), { p95Ms: 95, p99Ms: 99 });
  assert.deepEqual(percentiles([]), {});
});

test("runtime exports only numeric flags and bounded summaries", () => {
  assert.deepEqual(tuning(["--max-old-space-size=16384", "--require=/private/path"],
    "--token=private --max_old_space_size=1024 --max-semi-space-size=32"),
    { "max-old-space-size": 16384, "max-semi-space-size": 32 });
  const heap = n => ({ heapStatistics: { usedHeapSize: n * 1048576 } });
  const c = collectionSummary(Array(300).fill({ gcType: "Scavenge", cost: 1500, beforeGC: heap(8), afterGC: heap(5) }));
  assert.equal(c.types[0].count, 300); assert.equal(c.events.length, 256);
  assert.equal(c.events[0].ms, 1.5); assert.equal(c.events[0].deltaMiB, -3);
  const a = allocationSummary({ children: Array.from({ length: 100 }, (_, i) => ({
    selfSize: 1024, callFrame: { fn: String(i % 20), url: "/private/path" } })) }, ({ fn }) => ({ fn }));
  assert.equal(a.bytes, 102400); assert.equal(a.sites.length, 12);
  assert.equal(a.sites[0].bytes, 5120); assert.doesNotMatch(JSON.stringify(a), /private/);
});

test("manual V8 modes are exclusive, produce separate reports and clear on reset", async t => {
  const m = new Monitor(); t.after(() => m.dispose());
  assert.equal(m.state().allocation, null); assert.equal(m.state().collections, null);
  await assert.rejects(m.start(10, "unknown"));
  for (const mode of ["allocation", "collections", "survivors"]) {
    await m.start(10, mode);
    assert.equal(m.state().recording.mode, mode);
    await assert.rejects(m.start(10)); assert.throws(() => m.reset());
    for (let i = 0; i < 32; i++) {
      const items = Array.from({ length: 20000 }, (_, j) => ({ j }));
      await next(); assert.equal(items.at(-1).j, 19999);
    }
    await m.stop(); assert.equal(m.recording, null);
  }
  m.last -= 1100; m.tick();
  const s = m.state();
  assert.ok(s.survivors.bytes > 0); assert.ok(s.survivors.sites.length <= 12);
  assert.ok(s.allocation.bytes > 0); assert.ok(s.collections.count > 0);
  assert.ok(s.history.at(-1).spaces.old.size > 0);
  assert.ok(s.runtime.heapLimitMiB > 0); assert.equal(url(), undefined);
  assert.doesNotMatch(JSON.stringify(s.allocation), /file:|node_modules|\/Users\//);
  m.reset(); assert.equal(m.state().collections, null); assert.equal(m.state().allocation, null);
  assert.equal(m.state().survivors, null);
  await m.start(10, "collections"); m.dispose(); assert.equal(m.recording, null);
});

test("retention trend covers 8 hours, keeps first/last/peak and stays bounded", () => {
  assert.equal(RETENTION_LIMITS.bucketMs, 120000);
  assert.equal(RETENTION_LIMITS.buckets, 240);
  assert.equal(RETENTION_LIMITS.windowMs, 28800000);
  assert.equal(RETENTION_LIMITS.windowMs, RETENTION_LIMITS.bucketMs * RETENTION_LIMITS.buckets);
  assert.equal(RETENTION_LIMITS.baselines, 64);
  const base = 1700000000000 - (1700000000000 % 120000);
  const ret = createRetention();
  const values = [
    { rss: 100, heap: 50, external: 10, arrayBuffers: 4, young: 2, old: 30, large: 1, other: 2, gc: 1, gcMs: 0.5 },
    { rss: 130, heap: 45, external: 20, arrayBuffers: 8, young: 5, old: 40, large: 4, other: 1.5, gc: 2, gcMs: 1.25 },
    { rss: 110, heap: 60, external: 15, arrayBuffers: 6, young: 3, old: 35, large: 2, other: 3, gc: 1, gcMs: 0.25 },
  ];
  [1000, 61000, 119999].forEach((offset, i) => observeRetention(ret, trendSample(base + offset, values[i])));
  let view = retentionView(ret);
  assert.equal(view.trend.length, 1);
  const b = view.trend[0];
  assert.equal(b.from, base + 1000);
  assert.equal(b.at, base + 119999);
  assert.equal(b.samples, 3);
  assert.equal(b.gcCount, 4);
  assert.equal(b.gcMs, 2);
  assert.deepEqual(b.first, {
    rssMiB: 100, heapMiB: 50, spacesMiB: { young: 2, old: 30, large: 1, other: 2 },
    externalMiB: 10, arrayBuffersMiB: 4,
  });
  assert.deepEqual(b.last, {
    rssMiB: 110, heapMiB: 60, spacesMiB: { young: 3, old: 35, large: 2, other: 3 },
    externalMiB: 15, arrayBuffersMiB: 6,
  });
  assert.deepEqual(b.peak, {
    rssMiB: 130, heapMiB: 60, spacesMiB: { young: 5, old: 40, large: 4, other: 3 },
    externalMiB: 20, arrayBuffersMiB: 8,
  });
  // 300 further buckets overflow the ring: only the newest 240 remain.
  for (let i = 1; i <= 300; i++) {
    observeRetention(ret, trendSample(base + i * 120000 + 500, {
      rss: 200 + i, heap: 80 + i, external: 20, arrayBuffers: 5,
      young: 1, old: 100 + i, large: 2, other: 1,
    }));
  }
  view = retentionView(ret);
  assert.equal(view.trend.length, 240);
  assert.equal(view.trend[0].from, base + 61 * 120000 + 500);
  assert.equal(view.trend.at(-1).at, base + 300 * 120000 + 500);
  assert.equal(view.trend.at(-1).last.spacesMiB.old, 400);
  assert.equal(view.trend.at(-1).first.spacesMiB.old, 400);
  assert.ok(view.trend.every((p) => p.first && p.last && p.peak));
  clearRetention(ret);
  const cleared = retentionView(ret);
  assert.deepEqual(cleared.trend, []);
  assert.deepEqual(cleared.gcBaselines, []);
  assert.ok(cleared.clues.every((c) => c.status === "insufficient"));
});

test("post-major-GC baseline exports only numeric category totals", () => {
  const MiB = 1048576;
  const mem = { rss: 200 * MiB, heapUsed: 50 * MiB, external: 20 * MiB, arrayBuffers: 12 * MiB };
  const stats = {
    malloced_memory: 8 * MiB,
    peak_malloced_memory: 9 * MiB,
    number_of_native_contexts: 7,
    number_of_detached_contexts: 1,
    used_global_handles_size: 2 * MiB,
  };
  const rows = [
    { space_name: "new_space", space_size: 10 * MiB, space_used_size: 3.5 * MiB },
    { space_name: "old_space", space_size: 40 * MiB, space_used_size: 31.25 * MiB },
    { space_name: "code_space", space_size: 4 * MiB, space_used_size: 2 * MiB },
    { space_name: "trusted_space", space_size: 2 * MiB, space_used_size: 0.5 * MiB },
    { space_name: "read_only_space", space_size: 0, space_used_size: 0 },
    { space_name: "large_object_space", space_size: 5 * MiB, space_used_size: 4 * MiB },
    { space_name: "new_large_object_space", space_size: 1 * MiB, space_used_size: 1 * MiB },
  ];
  const b = retentionBaseline(mem, 1700000000000, 4.5678, 2, stats, rows);
  assert.deepEqual(b, {
    at: 1700000000000,
    gcCount: 2,
    gcMs: 4.568,
    rssMiB: 200,
    heapMiB: 50,
    spacesMiB: { young: 3.5, old: 31.25, large: 5, other: 2.5 },
    externalMiB: 20,
    arrayBuffersMiB: 12,
    mallocedMiB: 8,
    peakMallocedMiB: 9,
    contexts: 7,
    detachedContexts: 1,
    globalHandlesMiB: 2,
  });
  assert.ok(leaves(b).every((type) => type === "number"));
  assert.doesNotMatch(JSON.stringify(b), /old_space|new_space|byteLength|contents|path/);
});

test("retention clues separate estimates from readings and report basis/status", () => {
  const base = 1700000000000 - (1700000000000 % 120000);
  const empty = retentionView(createRetention());
  assert.deepEqual(empty.trend, []);
  assert.deepEqual(empty.gcBaselines, []);
  assert.equal(empty.estimates.rssResidualMiB, null);
  assert.equal(empty.clues.length, 9);
  assert.ok(empty.clues.every((c) => c.basis === "none" && c.status === "insufficient" && c.from === null && c.estimated === true));
  assert.deepEqual(empty.disclosure, {
    rawReadingsMeasured: true,
    estimatesDerived: true,
    realReferencesObserved: false,
    heapSnapshot: false,
    forcedGc: false,
    objectContentsRead: false,
    baselineApproximate: true,
    baselineSource: "gc-observer-callback",
  });

  const mk = (at, old, large, other, external, arrayBuffers, rss, heap) => trendSample(at, {
    rss, heap, external, arrayBuffers, young: 1, old, large, other,
  });
  // Trend-only observations within one 2 min bucket: first/last span >= 1 min gets a rate.
  const trendOnly = createRetention();
  observeRetention(trendOnly, mk(base + 1000, 100, 10, 2, 20, 5, 200, 80));
  observeRetention(trendOnly, mk(base + 119000, 110, 10, 2, 25, 7, 230, 80));
  let view = retentionView(trendOnly);
  let clue = Object.fromEntries(view.clues.map((c) => [c.key, c]));
  assert.equal(clue.old.basis, "trend");
  assert.equal(clue.old.from, 100);
  assert.equal(clue.old.to, 110);
  assert.equal(clue.old.delta, 10);
  assert.equal(clue.old.spanMs, 118000);
  assert.equal(clue.old.estimatedPerMinute, 5.08);
  assert.equal(clue.old.status, "rising");
  assert.equal(clue.old.estimated, true);
  assert.equal(clue.rss.basis, "trend");
  assert.equal(clue.rss.delta, 30);
  assert.equal(clue.large.status, "stable");
  assert.equal(clue.malloced.basis, "none");
  assert.equal(clue.malloced.status, "insufficient");
  assert.equal(clue.contexts.basis, "none");
  assert.equal(view.estimates.rssResidualMiB, 125);
  assert.ok(!view.clues.some((c) => c.key === "young"));

  // Two major-GC baselines 10 min apart take precedence for heap/native categories.
  const snap = (at, old, large, other, external, arrayBuffers, malloced, contexts, detached, rss, heap) => ({
    at,
    gcCount: 1,
    gcMs: 2,
    rssMiB: rss,
    heapMiB: heap,
    spacesMiB: { young: 1, old, large, other },
    externalMiB: external,
    arrayBuffersMiB: arrayBuffers,
    mallocedMiB: malloced,
    peakMallocedMiB: malloced,
    contexts,
    detachedContexts: detached,
    globalHandlesMiB: 0.2,
  });
  const withGc = createRetention();
  observeRetention(withGc, mk(base + 1000, 100, 8, 2, 20, 5, 200, 80));
  observeRetention(withGc, mk(base + 119000, 130, 8, 2, 40, 9, 300, 90));
  addRetentionBaseline(withGc, snap(base + 10 * 60000, 100, 10, 2, 20, 5, 3, 5, 0, 200, 100));
  addRetentionBaseline(withGc, snap(base + 20 * 60000, 125.5, 6, 2.4, 31, 9, 5.25, 6, 2, 250, 120));
  view = retentionView(withGc);
  clue = Object.fromEntries(view.clues.map((c) => [c.key, c]));
  assert.equal(clue.old.basis, "gcBaseline");
  assert.equal(clue.old.from, 100);
  assert.equal(clue.old.to, 125.5);
  assert.equal(clue.old.delta, 25.5);
  assert.equal(clue.old.estimatedPerMinute, 2.55);
  assert.equal(clue.old.status, "rising");
  assert.equal(clue.large.status, "falling");
  assert.equal(clue.large.delta, -4);
  assert.equal(clue.other.status, "stable");
  assert.equal(clue.other.delta, 0.4);
  assert.equal(clue.external.status, "rising");
  assert.equal(clue.external.delta, 11);
  assert.equal(clue.arrayBuffers.status, "rising");
  assert.equal(clue.arrayBuffers.delta, 4);
  assert.equal(clue.malloced.basis, "gcBaseline");
  assert.equal(clue.malloced.delta, 2.25);
  assert.equal(clue.malloced.estimatedPerMinute, 0.23);
  assert.equal(clue.contexts.unit, "count");
  assert.equal(clue.contexts.from, 5);
  assert.equal(clue.contexts.to, 6);
  assert.equal(clue.contexts.delta, 1);
  assert.equal(clue.contexts.status, "rising");
  assert.equal(clue.detachedContexts.from, 0);
  assert.equal(clue.detachedContexts.to, 2);
  assert.equal(clue.detachedContexts.status, "rising");
  assert.equal(clue.rss.basis, "trend");
  assert.equal(clue.rss.from, 200);
  assert.equal(clue.rss.to, 300);
  assert.equal(clue.rss.delta, 100);
  assert.equal(view.estimates.rssResidualMiB, 300 - 90 - 40);
  assert.ok(view.gcBaselines.every((row) => leaves(row).every((type) => type === "number")));

  // Short spans never extrapolate a per-minute rate; baselines stay bounded at 64.
  const shortSpan = createRetention();
  addRetentionBaseline(shortSpan, snap(base, 100, 1, 1, 10, 1, 1, 1, 0, 100, 10));
  addRetentionBaseline(shortSpan, snap(base + 30000, 110, 1, 1, 10, 1, 1, 1, 0, 100, 10));
  let shortView = retentionView(shortSpan);
  assert.equal(shortView.clues.find((c) => c.key === "old").estimatedPerMinute, null);
  assert.equal(shortView.clues.find((c) => c.key === "old").delta, 10);
  for (let i = 0; i < 80; i++) {
    addRetentionBaseline(shortSpan, snap(base + i * 60000, 100 + i, 1, 1, 10, 1, 1, 1, 0, 100, 10));
  }
  shortView = retentionView(shortSpan);
  assert.equal(shortView.gcBaselines.length, 64);
  assert.equal(shortView.gcBaselines[0].spacesMiB.old, 116);
});
