import { constants, performance, PerformanceObserver } from "node:perf_hooks";
import { Session, url } from "node:inspector/promises";
import { GCProfiler } from "node:v8";
import {
  addRetentionBaseline,
  allocationSummary,
  clearRetention,
  collectionSummary,
  createRetention,
  memory,
  observeRetention,
  overlap,
  percentiles,
  retentionBaseline,
  retentionView,
  runtime,
} from "./diagnostics.js";

const round = (n) => Math.round(n * 10) / 10;
const mb = (n) => round(n / 1048576);
const now = () => performance.now();
const wall = (t) => Math.round(performance.timeOrigin + t);
const keep = (list, item, limit) => {
  list.push(item);
  if (list.length > limit) list.shift();
};

// Do not export raw inspector URLs, script ids, eval source or full paths.
function frame(f) {
  const name = f.functionName || "";
  if (["(idle)", "(program)", "(root)", "(garbage collector)"].includes(name))
    return { module: "V8", fn: name };
  const path = (f.url || "").replaceAll("\\", "/");
  const local =
    (path.startsWith("file://") ||
      path.startsWith("/") ||
      /^[A-Za-z]:[/]/.test(path)) &&
    !/[?#]/.test(path);
  const pkg = local && path.split("/node_modules/").at(-1);
  const group =
    local &&
    pkg !== path &&
    pkg.match(/^((?:@[a-zA-Z0-9._-]+[/])?[a-zA-Z0-9._-]+)[/]/)?.[1];
  const module = path.startsWith("node:") ? "Node" : group || "未归属";
  const file = group && path.split("/").at(-1);
  const fn =
    /^[a-zA-Z0-9_$<>. -]{1,72}$/.test(name) && !/[a-zA-Z0-9_-]{32}/.test(name)
      ? name
      : "(anonymous)";
  const source =
    file && /^[a-zA-Z0-9_.-]{1,64}[.][cm]?js$/.test(file)
      ? file + ":" + (f.lineNumber + 1)
      : undefined;
  return { module, fn, source };
}

const gcKinds = new Map([
  [constants.NODE_PERFORMANCE_GC_MAJOR, "major"],
  [constants.NODE_PERFORMANCE_GC_MINOR, "minor"],
  [constants.NODE_PERFORMANCE_GC_INCREMENTAL, "incremental"],
  [constants.NODE_PERFORMANCE_GC_WEAKCB, "weak"],
]);
function gcStats(events, start, end) {
  const result = {};
  for (const e of events) {
    if (e.end <= start || e.end - e.ms >= end) continue;
    const row = (result[e.kind] ??= { count: 0, totalMs: 0, maxMs: 0 });
    (row.times ??= []).push(e.ms);
    row.count++;
    row.totalMs += Math.min(end, e.end) - Math.max(start, e.end - e.ms);
    row.maxMs = Math.max(row.maxMs, e.ms);
  }
  for (const item of Object.values(result)) {
    Object.assign(item, percentiles(item.times));
    delete item.times;
    item.maxMs = Math.round(item.maxMs * 1000) / 1000;
    item.totalMs = Math.round(item.totalMs * 1000) / 1000;
  }
  return result;
}

export function summarize(profile, started, ended, stalls, gc = []) {
  const nodes = new Map(),
    parents = new Map();
  for (const node of profile.nodes) {
    nodes.set(node.id, node.callFrame);
    for (const id of node.children || []) parents.set(id, node.id);
  }
  const samples = profile.samples || [],
    durationMs = ended - started;
  const unit = durationMs / Math.max(1, samples.length);
  const windows = stalls
    .filter((s) => s.end > started && s.start < ended)
    .map((s) => ({
      start: Math.max(started, s.start),
      end: Math.min(ended, s.end),
      profilerPhases: s.profilerPhases ?? [],
      hits: new Map(),
    }));
  let time = ended - (profile.endTime - profile.startTime) / 1000,
    index = 0,
    active = 0,
    matched = 0;
  const totals = new Map();
  for (let i = 0; i < samples.length; i++) {
    time += (profile.timeDeltas?.[i] || 0) / 1000;
    const id = samples[i],
      leaf = nodes.get(id);
    if (
      !leaf ||
      leaf.functionName === "(root)" ||
      leaf.functionName === "(idle)"
    )
      continue;
    active++;
    const row = totals.get(id) || { all: 0, blocked: 0 };
    row.all++;
    totals.set(id, row);
    while (windows[index]?.end < time) index++;
    const w = windows[index];
    if (w && w.start <= time) {
      matched++;
      row.blocked++;
      w.hits.set(id, (w.hits.get(id) || 0) + 1);
    }
  }
  const frames = new Map();
  function trace(id) {
    const chain = [];
    while (nodes.has(id) && chain.length < 40) {
      if (!frames.has(id)) frames.set(id, frame(nodes.get(id)));
      const f = frames.get(id);
      if (f.fn === "(root)") break;
      chain.push(f);
      id = parents.get(id);
    }
    return {
      chain,
      truncated: nodes.has(id) && nodes.get(id).functionName !== "(root)",
    };
  }
  const groups = [new Map(), new Map()],
    packages = [new Map(), new Map()];
  // Attribute leaf samples once. A recursive package only counts once per stack.
  for (const [id, { all, blocked }] of totals) {
    const { chain } = trace(id),
      leaf = chain[0];
    const caller = chain.find(
      (f) => !["Node", "V8", "未归属"].includes(f.module),
    );
    const entry = { ...leaf, caller: caller === leaf ? undefined : caller };
    const key = JSON.stringify(entry),
      modules = new Set(chain.map((f) => f.module));
    for (const [slot, n] of [all, blocked].entries()) {
      if (!n) continue;
      const g = groups[slot],
        row = g.get(key) || { ...entry, count: 0, chainCount: 0 };
      row.count += n;
      if (n > row.chainCount) {
        row.chainCount = n;
        row.id = id;
      }
      g.set(key, row);
      for (const module of modules) {
        const map = packages[slot],
          p = map.get(module) || { module, count: 0, inclusive: 0 };
        p.inclusive += n;
        if (module === leaf.module) p.count += n;
        map.set(module, p);
      }
    }
  }
  const top = (g) =>
    [...g.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, 12)
      .map(({ id, ...row }) => ({
        ...row,
        estimatedMs: round(row.count * unit),
        ...trace(id),
      }));
  const byPackage = (g) =>
    [...g.values()]
      .sort((a, b) => b.inclusive - a.inclusive || b.count - a.count)
      .slice(0, 20);
  return {
    started: wall(started),
    ended: wall(ended),
    durationMs: round(durationMs),
    samples: samples.length,
    active,
    matched,
    gc: gcStats(gc, started, ended),
    hotspots: top(groups[0]),
    duringStalls: top(groups[1]),
    modules: byPackage(packages[0]),
    modulesDuringStalls: byPackage(packages[1]),
    stalls: windows.map((w) => {
      let count = 0,
        best = 0,
        winner;
      for (const [id, n] of w.hits) {
        count += n;
        if (n > best) {
          best = n;
          winner = id;
        }
      }
      return {
        at: wall(w.end),
        profilerPhases: w.profilerPhases,
        ms: round(w.end - w.start),
        gc: gcStats(gc, w.start, w.end),
        gcOverlapMs: overlap(gc, w.start, w.end),
        samples: count,
        chainCount: best,
        ...trace(winner),
      };
    }),
  };
}

// Measure Inspector round trips with the same monotonic clock as the drift timer.
async function measure(r, phase, operation) {
  const span = (r.phases[phase] = { start: now(), end: Infinity, stalls: [] });
  try {
    return await operation();
  } finally {
    span.end = now();
  }
}

export class Monitor {
  history = [];
  stalls = [];
  gc = [];
  report = null;
  previous = null;
  recording = null;
  retention = createRetention();
  error = null;
  constructor() {
    this.enable();
  }
  enable() {
    if (this.clock || this.disposed) return;
    this.last = this.tickAt = now();
    this.cpu = process.cpuUsage();
    this.max = 0;
    this.observer = new PerformanceObserver((list) => {
      let majors = 0,
        majorMs = 0;
      for (const e of list.getEntries()) {
        const kind = gcKinds.get(e.detail.kind) || "other";
        keep(
          this.gc,
          { end: e.startTime + e.duration, ms: e.duration, kind },
          4096,
        );
        if (kind === "major") {
          majors++;
          majorMs += e.duration;
        }
      }
      if (!majors || this.disposed || !this.clock) return;
      try {
        // Approximate post-major-GC baseline: this observer callback runs after
        // the collection ended and may include allocations made since. It is
        // not GCProfiler's exact before/after readings, and GC is never forced.
        addRetentionBaseline(
          this.retention,
          retentionBaseline(process.memoryUsage(), wall(now()), majorMs, majors),
        );
      } catch {
        // A baseline read must never break GC observation or the monitor clock.
      }
    });
    this.observer.observe({ entryTypes: ["gc"] });
    this.clock = setInterval(() => this.tick(), 100).unref();
  }
  tick() {
    const end = now(),
      start = this.tickAt + 100;
    this.tickAt = end;
    this.max = Math.max(this.max, end - start);
    if (end - start >= 50) {
      const profilerPhases = [];
      for (const [key, span] of Object.entries(this.recording?.phases ?? {})) {
        if (span.start < end && span.end > start) {
          profilerPhases.push(key);
          span.stalls.push({ at: wall(end), ms: round(end - start) });
        }
      }
      keep(this.stalls, { start, end, profilerPhases }, 256);
    }
    this.recording?.afterTick?.();
    const elapsed = end - this.last;
    if (elapsed < 990) return;
    const cpu = process.cpuUsage(),
      mem = process.memoryUsage();
    this.gc = this.gc.filter((e) => e.end >= end - 120000);
    const gc = this.gc.filter((e) => e.end > this.last && e.end <= end);
    const sample = {
      at: wall(end),
      cpu: round(
        (cpu.user + cpu.system - this.cpu.user - this.cpu.system) /
          (10 * elapsed),
      ),
      rss: mb(mem.rss),
      heap: mb(mem.heapUsed),
      ...memory(mem),
      delay: round(this.max),
      gc: gc.length,
      gcMs: round(gc.reduce((sum, e) => sum + e.ms, 0)),
    };
    keep(this.history, sample, 120);
    observeRetention(this.retention, sample);
    this.max = 0;
    this.cpu = cpu;
    this.last = end;
  }
  state(known) {
    const r = this.recording,
      since = now() - 120000;
    return {
      version: 1,
      hostVersion: "1.0.8",
      runtime,
      gcWindow: gcStats(this.gc, since, since + 120000),
      collections: this.collections ?? null,
      allocation: this.allocation ?? null,
      survivors: this.survivors ?? null,
      retention: retentionView(this.retention),
      holders: this.holders ?? null,
      enabled: !!this.clock,
      error: this.error,
      history: this.history.filter((p) => p.at >= wall(since)),
      recording: r
        ? {
            mode: r.mode,
            phase: r.phase,
            seconds: r.seconds,
            left: Math.max(0, Math.ceil(r.seconds - (now() - r.start) / 1000)),
          }
        : null,
      stalls: this.stalls
        .filter((s) => s.end >= since)
        .map((s) => ({
          at: wall(s.end),
          profilerPhases: s.profilerPhases,
          ms: round(s.end - s.start),
          gc: this.gc.some((g) => g.end > s.start && g.end - g.ms < s.end),
          gcOverlapMs: overlap(this.gc, Math.max(s.start, since), s.end),
        })),
      reportId: this.report?.started ?? null,
      ...(this.report && known === String(this.report.started)
        ? {}
        : { report: this.report, previous: this.previous }),
    };
  }
  async start(seconds, mode = "cpu") {
    if (
      !["cpu", "allocation", "survivors", "collections"].includes(mode) ||
      ![10, 30, 60].includes(seconds) ||
      !this.clock ||
      this.recording ||
      url()
    )
      throw new Error("busy");
    const session = mode === "collections" ? null : new Session();
    const r = (this.recording = {
      session,
      mode,
      seconds,
      start: now(),
      phase: "starting",
      phases: {},
    });
    this.error = null;
    try {
      if (mode === "collections") {
        r.profiler = new GCProfiler();
        r.profiler.start();
      } else {
        session.connect();
        if (mode === "allocation" || mode === "survivors") {
          await measure(r, "start", () => session.post("HeapProfiler.startSampling", {
            samplingInterval: 131072, includeObjectsCollectedByMajorGC: mode === "allocation",
            includeObjectsCollectedByMinorGC: mode === "allocation",
          }));
        } else {
          await measure(r, "enable", () => session.post("Profiler.enable"));
          await session.post("Profiler.setSamplingInterval", { interval: 2000 });
          r.start = now();
          await measure(r, "start", () => session.post("Profiler.start"));
        }
      }
      if (mode !== "cpu") r.start = now();
      if (this.recording !== r) throw new Error("disposed");
      r.phase = "running";
      r.timer = setTimeout(
        () => this.stop().catch(() => {}),
        seconds * 1000,
      ).unref();
    } catch {
      this.release(r);
      this.error = "采样启动失败";
      throw new Error("start");
    }
  }
  async stop() {
    const r = this.recording;
    if (r?.phase !== "running") throw new Error("busy");
    clearTimeout(r.timer);
    r.phase = "stopping";
    try {
      const end = now();
      const timing = { started: wall(r.start), ended: wall(end), durationMs: round(end - r.start) };
      if (r.mode === "collections") {
        const profiler = r.profiler;
        r.profiler = null;
        const profile = profiler.stop();
        this.collections = { ...timing, ...collectionSummary(profile.statistics) };
        return;
      }
      if (r.mode === "allocation" || r.mode === "survivors") {
        const { profile } = await measure(r, "stop", () => r.session.post("HeapProfiler.stopSampling"));
        if (!this.disposed) this[r.mode] = { ...timing, ...allocationSummary(profile.head, frame) };
        return;
      }
      const { profile } = await measure(r, "stop", () =>
        r.session.post("Profiler.stop"),
      );
      // A blocked stop may have delayed the drift callback past the CPU window.
      if (!this.disposed && now() >= this.tickAt + 100) {
        this.clock.ref();
        await new Promise((resolve) => {
          r.afterTick = resolve;
        });
        this.clock?.unref();
      }
      if (!this.disposed) {
        const next = summarize(profile, r.start, end, this.stalls, this.gc);
        next.profiler = Object.fromEntries(
          Object.entries(r.phases).map(([key, span]) => [
            key,
            {
              at: wall(span.start),
              ms: round(span.end - span.start),
              stalls: span.stalls,
            },
          ]),
        );
        next.runningMs = round(end - r.phases.start.end);
        this.previous = this.report;
        this.report = next;
      }
    } catch {
      this.error = "采样结束失败";
      throw new Error("stop");
    } finally {
      this.release(r);
    }
  }
  release(r) {
    clearTimeout(r.timer);
    r.afterTick?.();
    r.profiler?.stop();
    r.session?.disconnect();
    if (this.recording === r) this.recording = null;
  }
  reset() {
    if (this.recording) throw new Error("busy");
    this.history = [];
    this.gc = [];
    this.stalls = [];
    this.error = null;
    this.report = null;
    this.previous = null;
    this.allocation = this.collections = null;
    this.holderLabels = this.holders = this.survivors = null;
    clearRetention(this.retention);
    this.max = 0;
    this.cpu = process.cpuUsage();
    this.tickAt = this.last = now();
  }
  disable() {
    if (this.recording) throw new Error("busy");
    clearInterval(this.clock);
    this.clock = null;
    this.observer?.disconnect();
  }
  dispose() {
    this.disposed = true;
    if (this.recording) this.release(this.recording);
    this.disable();
    this.reset();
  }
}
