import { constants, performance, PerformanceObserver } from "node:perf_hooks";
import { Session, url } from "node:inspector/promises";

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
    row.count++;
    row.totalMs += Math.min(end, e.end) - Math.max(start, e.end - e.ms);
    row.maxMs = Math.max(row.maxMs, e.ms);
  }
  for (const item of Object.values(result)) {
    item.maxMs = round(item.maxMs);
    item.totalMs = round(item.totalMs);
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
        ms: round(w.end - w.start),
        gc: gcStats(gc, w.start, w.end),
        samples: count,
        chainCount: best,
        ...trace(winner),
      };
    }),
  };
}

export class Monitor {
  history = [];
  stalls = [];
  gc = [];
  report = null;
  previous = null;
  recording = null;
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
      for (const e of list.getEntries())
        keep(
          this.gc,
          {
            end: e.startTime + e.duration,
            ms: e.duration,
            kind: gcKinds.get(e.detail.kind) || "other",
          },
          4096,
        );
    });
    this.observer.observe({ entryTypes: ["gc"] });
    this.clock = setInterval(() => this.tick(), 100).unref();
  }
  tick() {
    const end = now(),
      start = this.tickAt + 100;
    this.tickAt = end;
    this.max = Math.max(this.max, end - start);
    if (end - start >= 50) keep(this.stalls, { start, end }, 256);
    const elapsed = end - this.last;
    if (elapsed < 990) return;
    const cpu = process.cpuUsage(),
      mem = process.memoryUsage();
    this.gc = this.gc.filter((e) => e.end >= end - 120000);
    const gc = this.gc.filter((e) => e.end > this.last && e.end <= end);
    keep(
      this.history,
      {
        at: wall(end),
        cpu: round(
          (cpu.user + cpu.system - this.cpu.user - this.cpu.system) /
            (10 * elapsed),
        ),
        rss: mb(mem.rss),
        heap: mb(mem.heapUsed),
        delay: round(this.max),
        gc: gc.length,
        gcMs: round(gc.reduce((sum, e) => sum + e.ms, 0)),
      },
      120,
    );
    this.max = 0;
    this.cpu = cpu;
    this.last = end;
  }
  state(known) {
    const r = this.recording,
      since = now() - 120000;
    return {
      version: 1,
      enabled: !!this.clock,
      error: this.error,
      history: this.history.filter((p) => p.at >= wall(since)),
      recording: r
        ? {
            phase: r.phase,
            seconds: r.seconds,
            left: Math.max(0, Math.ceil(r.seconds - (now() - r.start) / 1000)),
          }
        : null,
      stalls: this.stalls
        .filter((s) => s.end >= since)
        .map((s) => ({
          at: wall(s.end),
          ms: round(s.end - s.start),
          gc: this.gc.some((g) => g.end >= s.start && g.end - g.ms <= s.end),
        })),
      reportId: this.report?.started ?? null,
      ...(this.report && known === String(this.report.started)
        ? {}
        : { report: this.report, previous: this.previous }),
    };
  }
  async start(seconds) {
    if (
      ![10, 30, 60].includes(seconds) ||
      !this.clock ||
      this.recording ||
      url()
    )
      throw new Error("busy");
    const session = new Session();
    const r = (this.recording = {
      session,
      seconds,
      start: now(),
      phase: "starting",
    });
    this.error = null;
    try {
      session.connect();
      await session.post("Profiler.enable");
      await session.post("Profiler.setSamplingInterval", { interval: 2000 });
      r.start = now();
      await session.post("Profiler.start");
      if (this.recording !== r) throw new Error("disposed");
      r.phase = "running";
      r.timer = setTimeout(
        () => this.stop().catch(() => {}),
        seconds * 1000,
      ).unref();
    } catch {
      this.release(r);
      this.error = "CPU 采样启动失败";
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
      const { profile } = await r.session.post("Profiler.stop");
      if (!this.disposed) {
        const next = summarize(profile, r.start, end, this.stalls, this.gc);
        this.previous = this.report;
        this.report = next;
      }
    } catch {
      this.error = "CPU 采样结束失败";
      throw new Error("stop");
    } finally {
      this.release(r);
    }
  }
  release(r) {
    clearTimeout(r.timer);
    r.session.disconnect();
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
