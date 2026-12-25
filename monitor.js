import { performance, PerformanceObserver } from "node:perf_hooks";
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

export function summarize(profile, started, ended, stalls) {
  const nodes = new Map(),
    parents = new Map();
  for (const n of profile.nodes) {
    nodes.set(n.id, frame(n.callFrame));
    for (const id of n.children || []) parents.set(id, n.id);
  }
  const all = new Map(),
    blocked = new Map();
  const samples = profile.samples || [];
  const totals = new Map();
  let active = 0,
    matched = 0,
    index = 0;
  let t = ended - (profile.endTime - profile.startTime) / 1000;
  const windows = stalls.filter((s) => s.end >= started && s.start <= ended);
  for (let i = 0; i < samples.length; i++) {
    t += (profile.timeDeltas?.[i] || 0) / 1000;
    const id = samples[i],
      leaf = nodes.get(id);
    if (!leaf || leaf.fn === "(idle)" || leaf.fn === "(root)") continue;
    active++;
    while (windows[index]?.end < t) index++;
    const hit = windows[index]?.start <= t;
    if (hit) matched++;
    const counts = totals.get(id) || { all: 0, blocked: 0 };
    counts.all++;
    if (hit) counts.blocked++;
    totals.set(id, counts);
  }
  // Resolve each distinct stack once, even for long CPU-bound loops.
  for (const [id, counts] of totals) {
    const leaf = nodes.get(id);
    let owner = id;
    for (
      let depth = 0;
      depth < 40 &&
      owner &&
      ["Node", "未归属"].includes(nodes.get(owner)?.module);
      depth++
    )
      owner = parents.get(owner);
    const caller = nodes.get(owner);
    const entry = {
      ...leaf,
      caller:
        caller && owner !== id && caller.module !== "V8" ? caller : undefined,
    };
    const key = JSON.stringify(entry);
    for (const map of counts.blocked ? [all, blocked] : [all]) {
      const row = map.get(key) || { ...entry, count: 0 };
      row.count += map === all ? counts.all : counts.blocked;
      map.set(key, row);
    }
  }
  const top = (map) =>
    [...map.values()].sort((a, b) => b.count - a.count).slice(0, 12);
  return {
    started: wall(started),
    ended: wall(ended),
    samples: samples.length,
    active,
    matched,
    hotspots: top(all),
    duringStalls: top(blocked),
    stalls: windows.map((s) => ({
      at: wall(s.end),
      ms: round(s.end - s.start),
    })),
  };
}

export class Monitor {
  history = [];
  stalls = [];
  gc = [];
  report = null;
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
        keep(this.gc, { end: e.startTime + e.duration, ms: e.duration }, 4096);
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
  state() {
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
      report: this.report,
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
      if (!this.disposed)
        this.report = summarize(profile, r.start, end, this.stalls);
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
