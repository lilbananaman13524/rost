import * as oidc from "openid-client";
import { createServer as http } from "node:http";
import { createServer as https } from "node:https";
import {
  readFileSync,
  createReadStream,
  statSync,
  mkdirSync,
  existsSync,
} from "node:fs";
import { resolve, extname } from "node:path";
import { isIP } from "node:net";
import { DatabaseSync } from "node:sqlite";
import { randomBytes } from "node:crypto";
import { config } from "./engine/config.ts";
import { Store } from "./engine/store.ts";
import { Access, limit } from "./access.js";
import { createAiMiddleware } from "./ai.js";

const token = () => randomBytes(32).toString("base64url");
const cookie = (key, value, age) =>
  "__Host-" +
  key +
  "=" +
  value +
  "; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=" +
  age;
const mime = {
  ".bin": "application/octet-stream",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
  ".glb": "model/gltf-binary",
  ".json": "application/json",
};
export function aiTestServer(settings, testClient, root) {
  if (!testClient || !root) throw Error("Missing test fixture");
  const env = {
    ...settings,
    AI_TOTAL_USD: settings.AI_TOTAL_USD?.trim() || "0",
    AI_DAY_USD: settings.AI_DAY_USD?.trim() || "0",
    AI_MONTH_USD: settings.AI_MONTH_USD?.trim() || "0",
    AI_SHADOW: "0",
    AI_ADMIN_TOKEN: "",
  };
  const origin = env.PUBLIC_ORIGIN,
    site = new URL(origin);
  if (site.protocol !== "https:" || site.origin !== origin || !env.DATA_DIR)
    throw Error("Invalid public configuration");

  const cfg = config(env);
  if (
    !testClient &&
    cfg.url?.href !== "https://openrouter.ai/api/v1/chat/completions"
  )
    throw Error("Invalid provider");
  const dir = resolve(env.DATA_DIR);
  if (dir.startsWith(resolve("dist")))
    throw Error("Invalid database directory");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const lock = new DatabaseSync(resolve(dir, "instance.sqlite"));
  lock.exec("BEGIN EXCLUSIVE");
  const store = new Store(cfg, resolve(dir, "ai.sqlite")),
    db = store.db;
  const access = new Access(store, env);
  const flows = new Map(),
    rates = new Map();
  const sessionAge = limit(env.SESSION_SECONDS, 43200);
  const ipLimit = limit(env.IP_RPM, 120),
    userLimit = limit(env.USER_RPM, 30);
  function allowed(key, max) {
    const now = Date.now(),
      times = (rates.get(key) || []).filter((t) => t > now - 60000);
    if (times.length >= max) return false;
    rates.set(key, [...times, now]);
    return true;
  }
  const timer = setInterval(() => {
    for (const [k, v] of rates)
      if (v.at(-1) < Date.now() - 60000) rates.delete(k);
    for (const [k, v] of flows) if (v.until < Date.now()) flows.delete(k);
  }, 60000).unref();
  const paused = () => existsSync(resolve(dir, "ai.off"));
  store.paused = paused;
  const valid = (req) =>
    req.session && req.headers["x-csrf"] === store.key("csrf" + req.session.id);
  const api = createAiMiddleware(env, {
    store,
    origin,
    access,
    valid,
    status(req, enabled) {
      const s = req.session;
      return {
        public: true,
        enabled: enabled && !paused(),
        login: !!(testClient || env.OIDC_ISSUER),
        ...(s && {
          csrf: store.key("csrf" + s.id),
          admin: !!s.admin,
          ...access.balance(s.owner),
        }),
      };
    },
  });
  let client = testClient;
  async function identity() {
    if (!client) {
      const issuer = new URL(env.OIDC_ISSUER);
      if (issuer.protocol !== "https:") throw Error("Invalid issuer");
      client = await oidc.discovery(
        issuer,
        env.OIDC_CLIENT_ID,
        env.OIDC_CLIENT_SECRET,
        undefined,
        { timeout: 8, execute: [oidc.enableNonRepudiationChecks] },
      );
    }
    return client;
  }
  async function handle(req, res) {
    const end = (status, msg = "") => {
      res.statusCode = status;
      res.end(msg);
    };
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' blob: data:",
    );
    let ip = req.socket.remoteAddress;
    if (env.TRUSTED_PROXY) {
      if (
        ip !== env.TRUSTED_PROXY ||
        req.headers["x-forwarded-proto"] !== "https" ||
        !isIP(req.headers["x-real-ip"])
      )
        return end(403);
      ip = req.headers["x-real-ip"];
    }
    if (
      req.headers.host !== site.host ||
      !/^\/(?!\/)/.test(req.url) ||
      req.url.includes("\\") ||
      (req.headers.origin && req.headers.origin !== origin)
    )
      return end(403);
    const url = new URL(req.url, origin),
      path = url.pathname,
      get = req.method === "GET";
    const cookies = Object.fromEntries(
      (req.headers.cookie || "").split(/; */).map((x) => x.split("=")),
    );
    const sid = store.key(cookies["__Host-session"] || "");
    req.session = db
      .prepare("SELECT * FROM sessions WHERE id=? AND expires>?")
      .get(sid, Date.now());
    if (req.session)
      req.session.admin =
        !!env.ADMIN_SUB &&
        req.session.owner ===
          store.key(
            JSON.stringify([
              testClient?.serverMetadata().issuer ?? env.OIDC_ISSUER,
              env.ADMIN_SUB,
            ]),
          );
    if (path.startsWith("/auth/") || path.startsWith("/api/")) {
      if (
        !allowed(ip, ipLimit) ||
        (req.session && !get && !allowed(req.session.owner, userLimit))
      )
        return end(429, '{"error":"limit"}');
    }
    if (get && path === "/auth/login") {
      if (!testClient && !env.OIDC_ISSUER) return end(404);
      if (flows.size >= 2000) return end(429);
      const c = await identity(),
        state = token(),
        nonce = token(),
        verifier = oidc.randomPKCECodeVerifier(),
        flow = token();
      const location = oidc.buildAuthorizationUrl(c, {
        scope: "openid",
        redirect_uri: origin + "/auth/callback",
        state,
        nonce,
        prompt: "select_account",
        code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
        code_challenge_method: "S256",
      });
      flows.set(flow, { state, nonce, verifier, until: Date.now() + 300000 });
      res.writeHead(302, {
        Location: location.href,
        "Set-Cookie": cookie("flow", flow, 300),
      });
      return res.end();
    }
    if (get && path === "/auth/callback") {
      const flow = cookies["__Host-flow"],
        f = flows.get(flow);
      flows.delete(flow);
      if (!f || f.until < Date.now()) return end(403);
      const tokens = await oidc.authorizationCodeGrant(await identity(), url, {
        expectedState: f.state,
        expectedNonce: f.nonce,
        pkceCodeVerifier: f.verifier,
        idTokenExpected: true,
      });
      const { iss, sub } = tokens.claims();
      if (!sub || !iss) return end(403);
      const id = token();
      db.prepare("DELETE FROM sessions WHERE id=?").run(sid);
      db.prepare("INSERT INTO sessions VALUES(?,?,?,?)").run(
        store.key(id),
        store.key(JSON.stringify([iss, sub])),
        Number(sub === env.ADMIN_SUB),
        Date.now() + sessionAge * 1000,
      );
      res.writeHead(303, {
        "Set-Cookie": [
          cookie("session", id, sessionAge),
          cookie("flow", "", 0),
        ],
        Location: "/auth/complete",
      });
      return res.end();
    }
    if (get && path === "/auth/complete") {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      return end(
        200,
        'Вход выполнен. Закрой вкладку и вернись в Рост. <a href="/">Открыть Рост</a>',
      );
    }
    if (path === "/auth/logout" && req.method === "POST") {
      if (req.headers.origin !== origin || !valid(req)) return end(403);
      db.prepare("DELETE FROM sessions WHERE id=?").run(sid);
      res.setHeader("Set-Cookie", cookie("session", "", 0));
      return end(204);
    }
    if (path.startsWith("/api/v1/ai/")) {
      req.url = path.slice("/api/v1/ai".length);
      if (paused() && !["/metrics", "/status"].includes(req.url))
        return end(503, '{"error":"disabled"}');
      return api(req, res);
    }
    if (!get && req.method !== "HEAD") return end(405);
    if (path === "/ai-admin" && !req.session?.admin) return end(403);
    const file = ["/", "/ai-admin"].includes(path) ? "/index.html" : path;
    if (
      !/^\/(?:index\.html|sw\.js|icon(?:-192|-512)?\.png|icon\.svg|manifest\.webmanifest|(?:assets|avatars)\/[a-zA-Z0-9_./-]+)$/.test(
        file,
      ) ||
      file.includes("/.") ||
      !Object.hasOwn(mime, extname(file))
    )
      return end(404);
    const target = resolve(root, "." + file);
    if (!statSync(target, { throwIfNoEntry: false })?.isFile()) return end(404);
    res.setHeader("Content-Type", mime[extname(file)]);
    createReadStream(target)
      .on("error", () => res.destroy())
      .pipe(res);
  }
  const listener = (req, res) =>
    handle(req, res).catch(() => {
      if (!res.headersSent) res.writeHead(503);
      res.end("Service unavailable");
    });
  const server = env.TRUSTED_PROXY
    ? http(listener)
    : https(
        { cert: readFileSync(env.TLS_CERT), key: readFileSync(env.TLS_KEY) },
        listener,
      );
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
  server.setTimeout(165000);
  server.once("close", () => {
    clearInterval(timer);
    api.close();
    lock.close();
  });
  return { server, store };
}
