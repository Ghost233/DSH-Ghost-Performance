import test from "node:test";
import assert from "node:assert/strict";
import { scanHolders } from "../holders.js";

function context(live, cache = new Map()) {
  const services = { sessions: { list: () => live }, sessionQuery: { _observations: { cache } } };
  return { get: k => services[k] };
}

test("rank in-memory holders without loading, calling getters or exposing payloads", async () => {
  let accessed = false;
  const data = { text: "sensitive".repeat(10000), get secret() { accessed = true; } };
  data.loop = data;
  const log = [{ type: "plugin:timeline/tree", data }, { type: "private-event", data }];
  const cache = new Map([["private-id", { events: [{ type: "tool/result", data: "other" }] }],
    ["another", { events: log }]]);
  const r = await scanHolders(context([{ id: "aabbccdd-1122", log, readEvents() { throw Error(); } }], cache));
  assert.equal(accessed, false); assert.equal(r.duplicates, 1); assert.equal(r.skipped, 1);
  assert.deepEqual(r.top.map(x => x.origin), ["live", "cold"]);
  assert.equal(r.top[0].prefix, "aabbccdd");
  assert.equal(r.top[0].bytes, 2 * (data.text.length + "plugin:timeline/treeprivate-event".length));
  assert.equal(r.total, r.top[0].bytes + r.top[1].bytes);
  assert.doesNotMatch(JSON.stringify(r), /sensitive|private|1122|secret/);
});

test("resident state uses existing cells, ignores unknown labels and never rebuilds missing state", async () => {
  const view = {}, data = { view, getState() { throw Error(); } };
  const entries = new Map([["timeline", { cells: new WeakMap([[view, { state: new Map([[1, "x".repeat(200)]]) }]]) }],
    ["sensitive-key", { cells: new WeakMap([[view, { state: { content: "private" } }]]) }],
    ["subagent", { cells: new WeakMap() }]]);
  const ctx = context([{ id: "abcdef12", data, log: [] }]);
  const result = await scanHolders({ get: k => k === "sessionData" ? { states: { entries } } : ctx.get(k) });
  assert.equal(result.states, 1); assert.equal(result.top[0].origin, "state");
  assert.deepEqual(result.top[0].groups[0], { kind: "timeline", bytes: 400, count: 1 });
  assert.doesNotMatch(JSON.stringify(result), /sensitive-key|private|subagent/);
});

test("missing services, oversized values, report limit and cancellation", async () => {
  const missing = await scanHolders({ get: () => undefined });
  assert.equal(missing.live, null); assert.equal(missing.cold, null);
  const rows = Array.from({ length: 25 }, (_, i) => ({ id: String(i), log: [{ data: "x".repeat(i) }] }));
  rows.push({ log: [new Array(9000)] });
  const r = await scanHolders(context(rows));
  assert.equal(r.top.length, 12); assert.equal(r.skipped, 1); assert.equal(r.top[0].bytes, 48);
  assert.equal(r.scanned, 26); assert.equal(r.total, 600);
  const log = Array.from({ length: 100000 }, () => ({ type: "tool/result" }));
  await assert.rejects(scanHolders(context([{ log }]), () => true), /cancelled/);
});
