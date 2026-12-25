import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

test("1.0.0 reports keep the dock, hotspots and export available", () => {
  const report = {
    started: 10,
    ended: 5010,
    samples: 5,
    active: 4,
    matched: 0,
    stalls: [],
    hotspots: [{ module: "Node", fn: "spawn", count: 4 }],
    duringStalls: [],
  };
  const state = { history: [], stalls: [], enabled: true, report };
  let dock, dict;
  const react = {
    useRef: () => ({}),
    useEffect: () => {},
    useState: (v) => [v === false ? false : v],
    createElement: (type, props, ...children) => {
      if (typeof type !== "function") return children.join(" ");
      return type(props || {});
    },
  };
  const loader = {
    load({ factory }) {
      factory(() => react).apply({
        effect: (f) => f(),
        locale: {
          register: (_, d) => (dict = d),
          bind: () => (k) => dict.zh[k],
        },
        slots: { inject: (_, f) => f(), register: (_, c) => (dock = c) },
      });
    },
  };
  vm.runInNewContext(
    readFileSync(new URL("../client.js", import.meta.url), "utf8"),
    { window: { __ModuleLoader__: loader } },
  );
  // Render the open dock with a completed response, without starting timers.
  let opened = false;
  react.useState = (v) => [!opened ? (opened = true) : v === null ? state : v];
  const text = dock();
  for (const value of ["性能", "spawn", "导出 JSON", "旧版"])
    assert.ok(text.includes(value), value);
  assert.doesNotMatch(text, /NaN|undefined ms|逐次停顿/);
});
