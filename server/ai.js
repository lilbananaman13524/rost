import { timingSafeEqual } from "node:crypto";
import { metrics } from "./engine/metrics.ts";
import { ShadowSearch } from "./engine/semantic.ts";
import { generateKeyPair, exportJWK, base64url } from "jose";
import { seal, unseal } from "../src/privacy.ts";
import { requests } from "../src/aiContract.ts";
import { config, operations } from "./engine/config.ts";
import { openStore } from "./engine/store.ts";
import { Engine } from "./engine/orchestrator.ts";

export function createAiMiddleware(env, service) {
  let cfg, store, engine;
  let features = [];
  try {
    cfg = config(env);
    features = operations.filter((op) => cfg.modelFor(op).enabled);
    if (service) {
      store = service.store;
      engine = service.access;
      features = features.filter((op) =>
        ["score", "questions", "plan", "revise"].includes(op),
      );
    } else if (features.length || cfg.admin) {
      store = openStore(cfg, env.AI_DB === ":memory:");
      engine = new Engine(
        store,
        undefined,
        cfg.shadow ? new ShadowSearch(store) : undefined,
      );
    }
  } catch {
    console.error("AI disabled: check configuration and SQLite access");
  }
  const enabled = Boolean(engine && features.length);
  const keys = enabled ? generateKeyPair("ECDH-ES") : null;
  let active = 0,
    windowStart = 0,
    received = 0;
  const middleware = async (req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    function send(status, data) {
      res.statusCode = status;
      res.end(JSON.stringify(data));
    }
    const host = req.headers.host;
    if (
      !service &&
      (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host) ||
        !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
          req.socket.remoteAddress,
        ))
    )
      return send(403, { error: "local" });
    if (req.method === "GET" && req.url === "/status") {
      if (enabled) res.setHeader("X-AI-Features", features.join(","));
      return send(200, service ? service.status(req, enabled) : { enabled });
    }
    if (service && !req.session) return send(401, { error: "login" });
    if (service && !enabled && req.url === "/public-key")
      return send(503, { error: "disabled" });
    if (keys && req.method === "GET" && req.url === "/public-key")
      return send(200, await exportJWK((await keys).publicKey));
    const action = req.url.slice(1);
    if (
      req.method !== "POST" ||
      (action !== "metrics" && !Object.hasOwn(requests, action))
    )
      return send(404, { error: "route" });
    const origin = (req.socket.encrypted ? "https://" : "http://") + host;
    if (
      req.headers.origin !== (service?.origin ?? origin) ||
      (service && !service.valid(req)) ||
      req.headers["content-type"] !== "application/json"
    )
      return send(403, { error: "origin" });
    if (!store) return send(503, { error: "disabled" });
    if (Date.now() - windowStart >= 60000) {
      windowStart = Date.now();
      received = 0;
    }
    if (!service && ++received > cfg.rpm * 4)
      return send(429, { error: "limit" });
    if (action === "metrics") {
      if (service)
        return req.session.admin
          ? send(200, metrics(store))
          : send(403, { error: "access" });
      const expected = Buffer.from("Bearer " + cfg.admin);
      const received = Buffer.from(req.headers.authorization || "");
      if (
        cfg.admin.length < 32 ||
        cfg.admin === cfg.apiKey ||
        expected.length !== received.length ||
        !timingSafeEqual(expected, received)
      )
        return send(403, { error: "access" });
      try {
        return send(200, metrics(store));
      } catch {
        return send(503, { error: "storage" });
      }
    }
    if (
      service &&
      ![
        "classify-quest",
        "score-batch",
        "feedback",
        "plan",
        "revise-plan",
        "questions",
      ].includes(action)
    )
      return send(403, { error: "disabled" });
    if (!enabled) return send(503, { error: "disabled" });
    if (active >= cfg.parallel) return send(429, { error: "limit" });
    const chunks = [];
    let size = 0;
    let input, replyKey;
    try {
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 96000) return send(413, { error: "size" });
        chunks.push(chunk);
      }
      const envelope = await unseal(
        (await keys).privateKey,
        "request-" + action,
        JSON.parse(Buffer.concat(chunks).toString("utf8")),
        "ECDH-ES",
      );
      replyKey = base64url.decode(envelope.reply);
      if (
        replyKey.length !== 32 ||
        Buffer.byteLength(JSON.stringify(envelope.input)) > 65536
      )
        throw Error("Invalid input");
      input = requests[action].parse(envelope.input);
    } catch {
      return send(400, { error: "input" });
    }
    if (active >= cfg.parallel) return send(429, { error: "limit" });
    active++;
    const abort = new AbortController();
    res.on("close", () => abort.abort());
    try {
      const result = service
        ? await engine.run(
            req.session.owner,
            req.headers["x-operation"],
            action,
            input,
            AbortSignal.any([abort.signal, AbortSignal.timeout(155000)]),
          )
        : await engine.run(action, input, abort.signal);
      if (JSON.stringify(result).includes(cfg.apiKey)) throw Error("provider");
      send(200, await seal(replyKey, "response-" + action, result));
    } catch (error) {
      const code = [
        "quota",
        "expired",
        "provider-limit",
        "budget",
        "disabled",
        "size",
        "input",
        "credentials",
        "limit",
        "provider",
        "questions",
        "tasks",
        "ratings",
        "truncated",
      ].includes(error.message)
        ? error.message
        : "provider";
      if (error.name === "TimeoutError")
        send(504, { error: "timeout", stage: code });
      else
        send(
          ["quota", "provider-limit", "budget", "limit"].includes(code)
            ? 429
            : 502,
          {
            error: code,
          },
        );
    } finally {
      active--;
    }
  };
  const timer = store
    ? setInterval(() => {
        try {
          store.clean();
        } catch {
          console.error("AI retention failed");
        }
      }, 3600000).unref()
    : undefined;
  middleware.close = () => {
    clearInterval(timer);
    store?.db.close();
  };
  return middleware;
}
