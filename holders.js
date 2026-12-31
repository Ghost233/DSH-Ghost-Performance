import { types } from "node:util";
import { setImmediate as yieldTurn } from "node:timers/promises";

// Keep display metadata separate from the exportable report.
const kinds = new Set(["tool/result", "tool/call", "tool/subcall", "assistant/message",
  "developer/message", "user/message", "assistant/thinking", "plugin/record", "session/start",
  "tool/ptc-dispatch", "tool/ptc-subcall", "tool/subcall-result", "assistant/attempt",
  "system/message", "plugin:timeline/tree", "plugin:timeline/report", "agent/inbox/spliced"]);
const stateNames = new Set(["timeline", "subagentCatalog", "subagentTiming", "subagent",
  "conversationContinuation", "imageLimits", "inbox", "goalToolTurn", "todo"]);
function field(obj, key) {
  if (obj && !types.isProxy(obj)) return Object.getOwnPropertyDescriptor(obj, key)?.value;
}

// Session.log and data.events share references. Visit only the accepted log.
export async function scanHolders(ctx, cancelled = () => false, labels = []) {
  const start = performance.now(), deadline = start + 5000;
  let slice = start, partial = false, visited = 0, skipped = 0, duplicates = 0;
  const arrays = new Set(), rows = [];
  const live = ctx.get("sessions")?.list?.();
  const cache = ctx.get("sessionQuery")?._observations?.cache;
  const sources = [];
  const identities = new Map(), owners = new Map();
  function source(origin, id, events) {
    if (!Array.isArray(events) || types.isProxy(events)) { skipped++; return; }
    if (arrays.has(events)) { duplicates++; return; }
    arrays.add(events);
    const match = typeof id === "string" && /^(?:session-)?([a-f0-9]{8})(?:-[a-f0-9]+)*$/i.exec(id);
    const prefix = match ? match[1] : "#" + (sources.length + 1);
    if (match && !identities.has(id)) identities.set(id, { id });
    sources.push({ origin, prefix, identity: identities.get(id), events, count: events.length });
  }
  const registry = ctx.get("sessionData")?.states?.entries;
  if (Array.isArray(live)) for (const s of live) {
    source("live", s.id, field(s, "log"));
    // Look up existing cells only. getState() would construct missing projections.
    const data = field(s, "data"), view = field(data, "view") ?? data;
    if (!view || !(registry instanceof Map)) continue;
    const states = [];
    for (const [key, entry] of registry) {
      const cells = field(entry, "cells");
      if (!(cells instanceof WeakMap)) continue;
      const cell = WeakMap.prototype.get.call(cells, view);
      if (cell) states.push({ type: stateNames.has(key) ? key : "other", data: field(cell, "state") });
    }
    if (states.length) source("state", s.id, states);
  }
  if (cache instanceof Map) for (const [id, entry] of cache) source("cold", id, field(entry, "events"));
  // Largest event collections first if the time budget expires.
  sources.sort((a, b) => b.count - a.count);
  let total = 0;
  // Bound temporary storage even on multi-GiB Hosts. Reset only between
  // events so a cycle cannot escape detection within a single event.
  const seen = new Set();
  outer: for (const { origin, prefix, identity, events, count } of sources) {
    if (!count) continue;
    const row = { origin, prefix, count, scanned: 0, bytes: 0, groups: [] };
    rows.push(row);
    owners.set(row, identity);
    const groups = new Map();
    for (let i = 0; i < count; i++) {
      if (seen.size >= 8192) seen.clear();
      const event = field(events, i), type = field(event, "type");
      if (identity && origin !== "state" && type === "session/title") {
        const title = field(field(event, "data"), "title");
        identity.title = typeof title === "string" ? title.length > 180 ? title.slice(0, 180) + "…" : title : "";
      }
      const kind = origin === "state" || kinds.has(type) ? type : "other";
      let group = groups.get(kind);
      if (!group) {
        group = { kind, bytes: 0, count: 0 };
        groups.set(kind, group); row.groups.push(group);
      }
      let eventBytes = 0;
      const stack = [origin === "state" ? event.data : event];
      while (stack.length) {
        if ((visited++ & 255) === 0 && performance.now() - slice >= 5) {
          await yieldTurn();
          if (cancelled()) throw new Error("cancelled");
          slice = performance.now();
          if (slice >= deadline) { partial = true; break outer; }
        }
        const value = stack.pop();
        if (typeof value === "string") {
          // UTF-16 equivalent payload, not a V8 retained-size measurement.
          eventBytes += value.length * 2;
          continue;
        }
        if (!value || typeof value !== "object" || seen.has(value)) continue;
        if (types.isProxy(value) || ArrayBuffer.isView(value)) { skipped++; continue; }
        if (seen.size >= 32768) { skipped++; break; }
        seen.add(value);
        if (types.isMap(value) || types.isSet(value)) {
          const map = types.isMap(value), proto = map ? Map.prototype : Set.prototype;
          if (Reflect.get(proto, "size", value) + stack.length > 8192) { skipped++; continue; }
          for (const item of proto.values.call(value)) stack.push(item);
          continue;
        }
        if (Array.isArray(value) && value.length > 8192) { skipped++; continue; }
        const keys = Object.keys(value);
        if (keys.length + stack.length > 8192) { skipped++; continue; }
        for (const key of keys) {
          const d = Object.getOwnPropertyDescriptor(value, key);
          if (d && "value" in d) stack.push(d.value); else skipped++;
        }
      }
      group.count++;
      group.bytes += eventBytes; row.bytes += eventBytes; total += eventBytes;
      row.scanned++;
    }
  }
  const largest = (a, b) => b.bytes - a.bytes;
  const top = rows.sort(largest).slice(0, 12);
  for (const row of top) {
    row.groups.sort(largest);
    labels.push(owners.get(row) ?? null);
  }
  return { at: Date.now(), ms: Math.round(performance.now() - start), total, partial, skipped, duplicates,
    live: Array.isArray(live) ? live.length : null, cold: cache instanceof Map ? cache.size : null,
    states: registry instanceof Map ? sources.filter(s => s.origin === "state").length : null,
    scanned: rows.reduce((sum, row) => sum + row.scanned, 0),
    events: sources.reduce((sum, s) => sum + s.count, 0), top };
}
