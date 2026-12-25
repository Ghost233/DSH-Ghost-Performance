import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate as next } from "node:timers/promises";
import { url } from "node:inspector";
import { Monitor, summarize } from "../monitor.js";
import { overlap, percentiles, tuning, collectionSummary, allocationSummary } from "../diagnostics.js";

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
  for (const mode of ["allocation", "collections"]) {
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
  assert.ok(s.allocation.bytes > 0); assert.ok(s.collections.count > 0);
  assert.ok(s.history.at(-1).spaces.old.size > 0);
  assert.ok(s.runtime.heapLimitMiB > 0); assert.equal(url(), undefined);
  assert.doesNotMatch(JSON.stringify(s.allocation), /file:|node_modules|\/Users\//);
  m.reset(); assert.equal(m.state().collections, null); assert.equal(m.state().allocation, null);
  await m.start(10, "collections"); m.dispose(); assert.equal(m.recording, null);
});
