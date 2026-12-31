import test from "node:test";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { url } from "node:inspector";
import { readFileSync } from "node:fs";
import { Monitor, summarize } from "../monitor.js";
import { apply } from "../index.js";

test("caller attribution, overlap and redaction", () => {
  const nodes = [
    {
      id: 1,
      callFrame: {
        functionName: "origin",
        url: "file:///Users/private/node_modules/@org/analyzer/lib/main.js",
        lineNumber: 9,
      },
      children: [2],
    },
    {
      id: 2,
      callFrame: { functionName: "structuredClone", url: "node:internal/test" },
    },
    { id: 3, callFrame: { functionName: "(idle)" } },
    {
      id: 4,
      callFrame: {
        functionName: "secret?auth=123",
        url: "https://example.org/private?key=123",
      },
    },
  ];
  const out = summarize(
    {
      nodes,
      startTime: 0,
      endTime: 40000,
      samples: [2, 2, 3, 4],
      timeDeltas: [10000, 10000, 10000, 10000],
    },
    0,
    40,
    [{ start: 15, end: 25 }],
  );
  assert.equal(out.active, 3);
  assert.equal(out.matched, 1);
  assert.equal(out.duringStalls[0].caller.module, "@org/analyzer");
  assert.equal(out.duringStalls[0].caller.source, "main.js:10");
  assert.doesNotMatch(
    JSON.stringify(out),
    /private|secret|auth=|https:|example.org/,
  );
});
test("monitor limits history, resets, pauses and disposes", async (t) => {
  const m = new Monitor();
  t.after(() => m.dispose());
  for (let i = 0; i < 300; i++) {
    m.last -= 1100;
    m.tickAt -= 260;
    m.tick();
  }
  assert.equal(m.state().history.length, 120);
  assert.equal(m.state().stalls.length, 256);
  m.disable();
  assert.equal(m.clock, null);
  await assert.rejects(m.start(10));
  m.reset();
  m.enable();
  assert.equal(m.state().history.length, 0);
  await assert.rejects(m.start(100));
  m.dispose();
  m.enable();
  assert.equal(m.state().enabled, false);
});
test("real CPU capture sees a blocking function, no debugger port", async (t) => {
  const m = new Monitor();
  t.after(() => m.dispose());
  const before = url();
  await m.start(10);
  assert.equal(url(), before);
  await assert.rejects(m.start(10));
  assert.throws(() => m.disable());
  assert.throws(() => m.reset());
  function syntheticWork() {
    const until = performance.now() + 240;
    let n = 0;
    while (performance.now() < until) n += Math.sqrt(n + 1);
    return n;
  }
  syntheticWork();
  await wait(160);
  await m.stop();
  const r = m.state().report;
  assert.ok(r.samples > 0);
  assert.ok(r.matched > 0);
  assert.ok(r.stalls.length > 0);
  assert.ok(JSON.stringify(r.hotspots).includes("syntheticWork"));
  assert.equal(m.state().recording, null);
  assert.equal(url(), before);
  assert.doesNotMatch(JSON.stringify(r), /file:|node_modules/);
  await m.start(10);
  m.dispose();
  assert.equal(m.state().recording, null);
});
test("owner-only API, payload limits, command and disposal", async () => {
  let route, cmd, stop;
  apply({
    get: key => key === "sessions" ? { list: () => [{ id: "abc12345", log: [{ type: "tool/result", data: "private" }] }] } : undefined,
    effect: (fn) => (stop = fn()),
    webServer: {
      register: (r) => {
        route = r;
        return () => (route = null);
      },
    },
    commands: {
      register: (c) => {
        cmd = c;
        return () => (cmd = null);
      },
    },
  });
  const req = async (role, method = "GET", body = "", site = "same-origin") => {
    let code, data;
    await route.handler(
      {
        method,
        headers: {
          "content-type": "application/json",
          "x-ghost-performance": "1",
          "sec-fetch-site": site,
        },
        async *[Symbol.asyncIterator]() {
          yield body;
        },
      },
      { writeHead: (c) => (code = c), end: (s) => (data = JSON.parse(s)) },
      role ? { principal: { kind: role } } : {},
    );
    return { code, data };
  };
  try {
    assert.equal(route.auth, "required");
    assert.equal((await req(null)).code, 401);
    assert.equal((await req("guest")).code, 403);
    assert.equal((await req("owner", "DELETE")).code, 405);
    assert.equal((await req("owner", "POST", "{}", "cross-site")).code, 403);
    assert.equal((await req("owner", "POST", "x".repeat(257))).code, 413);
    assert.equal((await req("owner", "POST", "{")).code, 400);
    assert.equal((await req("owner", "POST", "{}")).code, 400);
    const scan = JSON.stringify({ action: "holders" });
    assert.equal((await req("guest", "POST", scan)).code, 403);
    assert.equal((await req("owner", "POST", scan, "cross-site")).code, 403);
    assert.equal((await req("owner", "POST", scan)).data.holders.top[0].prefix, "abc12345");
    assert.equal((await req("owner")).data.holders.scanned, 1);
    assert.equal((await req("owner", "POST", JSON.stringify({ action: "reset" }))).data.holders, null);
    const initial = (await req("owner")).data;
    assert.ok(initial.enabled);
    assert.equal(initial.hostVersion, "1.0.7");
    assert.equal(initial.retention.version, 1);
    assert.equal(initial.retention.disclosure.heapSnapshot, false);
    assert.equal(
      (await req("owner", "POST", JSON.stringify({ action: "disable" }))).data
        .enabled,
      false,
    );
    assert.equal(cmd.handler().kind, "success");
  } finally {
    stop();
  }
  assert.equal(route, null);
  assert.equal(cmd, null);
});

test("per-stall attribution, recursive packages, GC and independent denominators", () => {
  const nodes = [
    {
      id: 1,
      children: [2],
      callFrame: {
        functionName: "fromPanel",
        url: "file:///private/node_modules/dsh-panel/app.js",
        lineNumber: 11,
      },
    },
    {
      id: 2,
      children: [3],
      callFrame: {
        functionName: "inspect",
        url: "file:///private/node_modules/dsh-shell/lib.js",
        lineNumber: 1,
      },
    },
    {
      id: 3,
      children: [4],
      callFrame: {
        functionName: "inspect",
        url: "file:///private/node_modules/dsh-shell/lib.js",
        lineNumber: 1,
      },
    },
    { id: 4, callFrame: { functionName: "spawn", url: "node:child_process" } },
    { id: 5, callFrame: { functionName: "(idle)" } },
  ];
  const p = {
    nodes,
    startTime: 0,
    endTime: 50000,
    samples: [4, 4, 2, 1, 5],
    timeDeltas: [10000, 10000, 10000, 10000, 10000],
  };
  const r = summarize(
    p,
    0,
    50,
    [
      { start: 9, end: 22 },
      { start: 35, end: 42 },
      { start: 43, end: 49 },
    ],
    [
      { kind: "major", end: 21, ms: 6 },
      { kind: "minor", end: 35, ms: 1 },
      { kind: "major", end: 90, ms: 4 },
    ],
  );
  assert.equal(r.active, 4);
  assert.equal(r.matched, 3);
  assert.equal(r.durationMs, 50);
  assert.equal(r.gc.major.maxMs, 6);
  assert.equal(r.gc.major.count, 1);
  assert.deepEqual(
    r.stalls.map((s) => s.samples),
    [2, 1, 0],
  );
  assert.equal(r.stalls[0].gc.major.count, 1);
  assert.equal(r.stalls[0].chain.at(-1).fn, "fromPanel");
  assert.equal(r.stalls[1].chain[0].fn, "fromPanel");
  assert.equal(r.modules.find((x) => x.module === "dsh-shell").inclusive, 3);
  assert.equal(r.modules.find((x) => x.module === "dsh-shell").count, 1);
  assert.equal(
    r.modulesDuringStalls.find((x) => x.module === "dsh-shell").inclusive,
    2,
  );
  assert.equal(r.hotspots[0].chain.length, 4);
  assert.equal(r.hotspots[0].estimatedMs, 20);
  assert.doesNotMatch(JSON.stringify(r), /private|file:/);
});

test("refresh reuses reports, reset invalidates both and dispose clears them", async (t) => {
  const m = new Monitor();
  t.after(() => m.dispose());
  for (let i = 0; i < 2; i++) {
    await m.start(10);
    await wait(35);
    await m.stop();
  }
  const latest = m.state();
  assert.ok(latest.previous.started < latest.report.started);
  assert.equal(latest.reportId, latest.report.started);
  assert.equal("report" in m.state(String(latest.reportId)), false);
  assert.equal("previous" in m.state(String(latest.reportId)), false);
  assert.equal(m.state("stale").previous.started, latest.previous.started);
  m.reset();
  assert.equal(m.state().reportId, null);
  assert.equal(m.state().previous, null);
  assert.equal(m.state().report, null);
});
test("deep stacks stay bounded, paths and URL parameters are never exported", () => {
  const nodes = Array.from({ length: 65 }, (_, i) => ({
    id: i + 1,
    children: [i + 2],
    callFrame: {
      functionName: "fn" + i,
      url: "file:///Users/private/node_modules/@scope/example/entry.mjs?token=secret",
    },
  }));
  const r = summarize(
    { nodes, startTime: 0, endTime: 5000, samples: [65], timeDeltas: [2500] },
    0,
    5,
    [],
  );
  assert.equal(r.hotspots[0].chain.length, 40);
  assert.equal(r.hotspots[0].truncated, true);
  assert.equal(r.modules[0].inclusive, 1);
  assert.doesNotMatch(JSON.stringify(r), /private|token|secret|Users/);
});

test("profiler overhead is measured and delayed ticks retain raw stalls", async (t) => {
  const { Session } = await import("node:inspector/promises");
  const original = Session.prototype.post;
  t.mock.method(Session.prototype, "post", function (method, ...args) {
    if (["Profiler.start", "Profiler.stop"].includes(method)) {
      const until = performance.now() + 180;
      while (performance.now() < until) {}
    }
    return original.call(this, method, ...args);
  });
  const m = new Monitor();
  t.after(() => m.dispose());
  await m.start(10);
  await wait(140);
  await m.stop();
  await wait(120);
  const { hostVersion, report, stalls } = m.state();
  assert.equal(hostVersion, "1.0.7");
  assert.ok(report.profiler.enable.ms >= 0);
  for (const phase of ["start", "stop"]) {
    assert.ok(report.profiler[phase].ms >= 179);
    assert.ok(
      stalls.some((s) => s.profilerPhases.includes(phase) && s.ms >= 50),
    );
  }
  assert.ok(report.stalls.some((s) => s.profilerPhases.includes("start")));
  assert.ok(!report.stalls.some((s) => s.profilerPhases.includes("stop")));
  assert.ok(report.profiler.stop.stalls.length);
  m.reset();
  assert.deepEqual(m.state().stalls, []);
});

test("passive retention trend reuses ticks, pauses, resets and disposes", async (t) => {
  const m = new Monitor();
  t.after(() => m.dispose());
  let s = m.state();
  assert.equal(s.hostVersion, "1.0.7");
  assert.equal(s.retention.version, 1);
  assert.deepEqual(s.retention.trend, []);
  assert.deepEqual(s.retention.gcBaselines, []);
  assert.equal(s.retention.limits.bucketMs, 120000);
  assert.equal(s.retention.limits.buckets, 240);
  assert.equal(s.retention.limits.windowMs, 28800000);
  assert.equal(s.retention.disclosure.baselineApproximate, true);
  assert.equal(s.retention.disclosure.forcedGc, false);
  // The existing tick path feeds one bounded bucket from the same memory sample.
  for (let i = 0; i < 300; i++) {
    m.last -= 1100;
    m.tickAt -= 260;
    m.tick();
  }
  s = m.state();
  assert.equal(s.history.length, 120);
  assert.equal(s.retention.trend.length, 1);
  const bucket = s.retention.trend[0];
  assert.equal(bucket.samples, 300);
  assert.ok(bucket.peak.spacesMiB.old >= bucket.last.spacesMiB.old);
  assert.ok(bucket.peak.rssMiB >= bucket.last.rssMiB);
  assert.ok(bucket.first.spacesMiB.old >= 0);
  assert.ok(Number.isFinite(bucket.gcMs));
  const paused = m.state();
  m.disable();
  assert.deepEqual(m.state().retention.trend, paused.retention.trend);
  m.reset();
  assert.deepEqual(m.state().retention.trend, []);
  assert.deepEqual(m.state().retention.gcBaselines, []);
  assert.ok(m.state().retention.clues.every((c) => c.status === "insufficient"));
  m.enable();
  assert.equal(m.state().retention.trend.length, 0);
});

test("natural major GC records approximate post-GC baselines without forcing GC or inspector", async (t) => {
  assert.equal(typeof globalThis.gc, "undefined", "tests must not expose a forced gc()");
  const m = new Monitor();
  t.after(() => m.dispose());
  const before = url();
  // Natural allocation pressure only; no gc() call, no heap snapshot, no inspector session.
  let bufs = [];
  for (let round = 0; round < 24 && m.retention.baselines.length === 0; round++) {
    for (let i = 0; i < 16; i++) bufs.push(Buffer.alloc(4 * 1048576, i));
    await new Promise((resolve) => setImmediate(resolve));
    if (bufs.length > 40) bufs = [];
  }
  bufs = null;
  await wait(300);
  const s = m.state();
  const r = s.retention;
  assert.equal(url(), before);
  assert.equal(url(), undefined);
  const majors = m.gc.filter((e) => e.kind === "major").length;
  assert.ok(r.gcBaselines.length > 0, "a natural major GC baseline was captured");
  assert.ok(majors >= r.gcBaselines.length);
  const b = r.gcBaselines.at(-1);
  for (const key of ["at", "gcCount", "gcMs", "rssMiB", "heapMiB", "externalMiB", "arrayBuffersMiB",
    "mallocedMiB", "peakMallocedMiB", "contexts", "detachedContexts", "globalHandlesMiB"]) {
    assert.ok(Number.isFinite(b[key]), key);
  }
  for (const key of ["young", "old", "large", "other"]) {
    assert.ok(Number.isFinite(b.spacesMiB[key]), key);
  }
  assert.ok(b.gcCount >= 1 && b.gcMs > 0 && b.rssMiB > 0 && b.heapMiB > 0);
  assert.ok(b.at <= Date.now() && b.at > Date.now() - 60000);
  assert.equal(r.disclosure.baselineApproximate, true);
  assert.equal(r.disclosure.baselineSource, "gc-observer-callback");
  assert.equal(r.disclosure.forcedGc, false);
  assert.equal(r.disclosure.heapSnapshot, false);
  assert.equal(r.disclosure.realReferencesObserved, false);
  const rawLeaves = (v) =>
    typeof v === "object" && v !== null ? Object.values(v).flatMap(rawLeaves) : [typeof v];
  assert.ok(r.gcBaselines.every((row) => rawLeaves(row).every((type) => type === "number")));
  assert.ok(r.trend.every((row) => rawLeaves(row).every((type) => type === "number")));
  // Pausing disconnects the GC observer: more pressure must not append baselines.
  const count = r.gcBaselines.length;
  m.disable();
  let more = [];
  for (let round = 0; round < 12; round++) {
    for (let i = 0; i < 16; i++) more.push(Buffer.alloc(4 * 1048576, i));
    await new Promise((resolve) => setImmediate(resolve));
    if (more.length > 40) more = [];
  }
  more = null;
  await wait(150);
  assert.equal(m.state().retention.gcBaselines.length, count);
  m.reset();
  assert.deepEqual(m.state().retention.gcBaselines, []);
});

test("retention code never takes heap snapshots, forces GC or reads object contents", () => {
  const dir = new URL("../", import.meta.url);
  for (const file of ["diagnostics.js", "monitor.js", "index.js", "client.js"]) {
    const source = readFileSync(new URL(file, dir), "utf8");
    assert.doesNotMatch(source, /takeHeapSnapshot|writeHeapSnapshot|getHeapSnapshot|queryObjects|globalThis\.gc|--expose-gc|setFlagsFromString|Runtime\.evaluate|HeapProfiler\.getObjectByHeapObjectId/, file);
    assert.doesNotMatch(source, /(^|[^.\w])gc\s*\(/, file + " forced gc() call");
  }
  const monitor = readFileSync(new URL("monitor.js", dir), "utf8");
  for (const kept of ["HeapProfiler.startSampling", "HeapProfiler.stopSampling", "Profiler.start", "new GCProfiler()"]) {
    assert.ok(monitor.includes(kept), kept);
  }
  assert.match(monitor, /kind === "major"/);
  const diagnostics = readFileSync(new URL("diagnostics.js", dir), "utf8");
  assert.doesNotMatch(diagnostics, /getHeapSnapshot|writeHeapSnapshot|queryObjects/);
});
