import { Monitor } from "./monitor.js";
import { scanHolders } from "./holders.js";

export const inject = ["webServer", "commands"];
const route = "/api/ghost-performance";

export function apply(ctx) {
  ctx.effect(() => {
    const monitor = new Monitor();
    const dispose = [];
    function cleanup() {
      monitor.dispose();
      for (const off of dispose.reverse()) off?.();
    }
    try {
      dispose.push(
        ctx.webServer.register({
          kind: "exact",
          path: route,
          auth: "required",
          async handler(req, res, peer) {
            const send = (code, body) => {
              res.writeHead(code, {
                "Content-Type": "application/json",
                "Cache-Control": "no-store",
              });
              res.end(JSON.stringify(body));
            };
            if (peer?.principal?.kind !== "owner")
              return send(peer?.principal ? 403 : 401, {});
            const state = known => ({
              ...monitor.state(known),
              ...(req.headers["x-ghost-labels"] === "1" && monitor.holders
                ? { holderLabels: monitor.holderLabels } : {}),
            });
            if (req.method === "GET")
              return send(200, state(req.headers["x-ghost-report"]));
            if (req.method !== "POST") return send(405, {});
            if (
              req.headers["x-ghost-performance"] !== "1" ||
              req.headers["content-type"] !== "application/json" ||
              (req.headers["sec-fetch-site"] &&
                req.headers["sec-fetch-site"] !== "same-origin")
            )
              return send(403, {});
            let body;
            try {
              let data = "";
              for await (const chunk of req) {
                data += chunk;
                if (data.length > 256) return send(413, {});
              }
              body = JSON.parse(data);
            } catch {
              return send(400, {});
            }
            try {
              if (monitor.scanning) return send(409, {});
              switch (body?.action) {
                case "holders":
                  if (!monitor.clock || monitor.recording) return send(409, {});
                  monitor.scanning = true;
                  try {
                    const labels = [];
                    const report = await scanHolders(ctx, () => monitor.disposed || res.destroyed, labels);
                    if (monitor.disposed || res.destroyed) return;
                    monitor.holders = report;
                    monitor.holderLabels = labels;
                  } finally {
                    monitor.scanning = false;
                  }
                  break;
                case "survivors":
                case "allocation":
                case "collections":
                case "start":
                  await monitor.start(body.seconds, body.action === "start" ? "cpu" : body.action);
                  break;
                case "stop":
                  await monitor.stop();
                  break;
                case "enable":
                  monitor.enable();
                  break;
                case "disable":
                  monitor.disable();
                  break;
                case "reset":
                  monitor.reset();
                  break;
                default:
                  return send(400, {});
              }
              return send(200, state());
            } catch {
              return send(409, {
                error: monitor.error || "请检查监测状态、采样时长或调试器占用",
              });
            }
          },
        }),
      );
      dispose.push(
        ctx.commands.register({
          name: "ghost-perf",
          description: "查看 Host 性能摘要",
          handler() {
            const s = monitor.state(),
              p = s.history.at(-1);
            const text = !s.enabled
              ? "监测已关闭"
              : !p
                ? "正在收集首个样本"
                : `CPU ${p.cpu}% · RSS ${p.rss} MiB · 最近一秒最大延迟 ${p.delay} ms · 两分钟内停顿 ${s.stalls.length} 次`;
            return { kind: "success", text };
          },
        }),
      );
      return cleanup;
    } catch (error) {
      cleanup();
      throw error;
    }
  }, "ghost-performance");
}
