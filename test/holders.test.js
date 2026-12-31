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

test("prefixed sessions keep the correct display identity after ranking without exporting it", async () => {
  const id = "session-e4ce355d-15d7-40e4-8c57-9d988f7dec74";
  const title = value => ({ type: "session/title", data: { title: value } });
  const view = {}, labels = [];
  const entries = new Map([["timeline", { cells: new WeakMap([[view, { state: "x".repeat(200) }]]) }]]);
  const ctx = context([{ id, data: { view }, log: [title("old"), title("同名会话")] }],
    new Map([["12345678-0000", { events: [title("同名会话")] }]]));
  const r = await scanHolders({ get: k => k === "sessionData" ? { states: { entries } } : ctx.get(k) }, undefined, labels);
  assert.deepEqual(r.top.map(row => row.prefix), ["e4ce355d", "e4ce355d", "12345678"]);
  assert.deepEqual(labels.map(l => l.id), [id, id, "12345678-0000"]);
  assert.ok(labels.every(l => l.title === "同名会话"));
  assert.doesNotMatch(JSON.stringify(r), /同名会话|15d7/);
});

test("only an opted-in owner receives holder labels and reset clears them", async () => {
  const { apply } = await import("../index.js");
  const ctx = context([{ id: "session-12345678-aaaa", log: [{ type: "session/title", data: { title: "panel only" } }] }]);
  let handler, dispose;
  apply({ ...ctx, effect: fn => { dispose = fn(); }, commands: { register() {} },
    webServer: { register(route) { handler = route.handler; } } });
  async function request(action, labels = true, kind = "owner") {
    let status, body;
    await handler({ method: action ? "POST" : "GET",
      headers: { "x-ghost-performance": "1", "content-type": "application/json", "x-ghost-labels": labels ? "1" : undefined },
      async *[Symbol.asyncIterator]() { yield JSON.stringify({ action }); }
    }, { writeHead(code) { status = code; }, end(json) { body = JSON.parse(json); } }, { principal: { kind } });
    assert.equal(status, kind === "owner" ? 200 : 403);
    return body;
  }
  try {
    assert.equal((await request("holders")).holderLabels[0].title, "panel only");
    assert.equal((await request()).holderLabels[0].id, "session-12345678-aaaa");
    assert.deepEqual(await request(null, true, "guest"), {});
    assert.doesNotMatch(JSON.stringify(await request(null, false)), /panel only|12345678-aaaa/);
    assert.equal((await request("reset")).holderLabels, undefined);
  } finally { dispose(); }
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
