import test from "node:test";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { url } from "node:inspector";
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
    assert.ok((await req("owner")).data.enabled);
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
