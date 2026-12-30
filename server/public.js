import { createServer as http } from "node:http";
import { createServer as https } from "node:https";
import { readFileSync, createReadStream, statSync } from "node:fs";
import { resolve, extname } from "node:path";
import { isIP } from "node:net";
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

export function production(env, root = "dist") {
  const origin = env.PUBLIC_ORIGIN;
  const site = new URL(origin);
  if (site.protocol !== "https:" || site.origin !== origin)
    throw Error("Invalid public configuration");
  const ipLimit = Number(env.IP_RPM || 120);
  if (!Number.isSafeInteger(ipLimit) || ipLimit < 1)
    throw Error("Invalid IP limit");
  const rates = new Map();
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [ip, bucket] of rates) if (bucket.reset <= now) rates.delete(ip);
  }, 60000).unref();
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

    if (!path.startsWith("/assets/") && !path.startsWith("/avatars/")) {
      const now = Date.now();
      let bucket = rates.get(ip);
      if (!bucket || bucket.reset <= now) {
        bucket = { reset: now + 60000, count: 0 };
        rates.set(ip, bucket);
      }
      if (++bucket.count > ipLimit) return end(429);
    }
    if (!get && req.method !== "HEAD") return end(405);
    const file = path === "/" ? "/index.html" : path;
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
    if (req.method === "HEAD") return end(200);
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
  server.once("close", () => clearInterval(timer));
  return { server };
}
