import { aiTestServer } from "../server/ai-test.js";
import { createServer } from "node:http";
import { X509Certificate, randomUUID, createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  writeFileSync,
  readFileSync,
  readdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { chromium, request } from "playwright-core";
import * as oidc from "openid-client";
import { generateKeyPair, SignJWT, exportJWK, importJWK } from "jose";
import { seal, random } from "../src/privacy.ts";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
const dir = mkdtempSync(join(tmpdir(), "rost-"));
const cert = join(dir, "test.crt"),
  key = join(dir, "test.pem");
execFileSync(
  "pwsh",
  [
    "-NoProfile",
    "-Command",
    `
$rsa=[Security.Cryptography.RSA]::Create(2048)
$request=[Security.Cryptography.X509Certificates.CertificateRequest]::new("CN=localhost",$rsa,[Security.Cryptography.HashAlgorithmName]::SHA256,[Security.Cryptography.RSASignaturePadding]::Pkcs1)
$cert=$request.CreateSelfSigned([DateTimeOffset]::Now.AddMinutes(-1),[DateTimeOffset]::Now.AddHours(1))
[IO.File]::WriteAllText($env:TEST_CERT,$cert.ExportCertificatePem())
[IO.File]::WriteAllText($env:TEST_KEY,$rsa.ExportPkcs8PrivateKeyPem())
`,
  ],
  { env: { ...process.env, TEST_CERT: cert, TEST_KEY: key } },
);
const pair = await generateKeyPair("RS256");
let subject = "alpha",
  calls = 0;
const codes = new Map();
const local = createServer(async (req, res) => {
  const url = new URL(req.url, issuer);
  const q = url.searchParams;
  if (url.pathname === "/authorize") {
    const code = randomUUID();
    codes.set(code, {
      nonce: q.get("nonce"),
      challenge: q.get("code_challenge"),
      sub: subject,
    });
    res.writeHead(302, {
      Location:
        q.get("redirect_uri") + "?code=" + code + "&state=" + q.get("state"),
    });
    return res.end();
  }
  res.setHeader("Content-Type", "application/json");
  const send = (value) => res.end(JSON.stringify(value));
  if (url.pathname === "/jwks")
    return send({ keys: [await exportJWK(pair.publicKey)] });
  let raw = "";
  for await (const chunk of req) raw += chunk;
  if (url.pathname === "/token") {
    const params = new URLSearchParams(raw),
      info = codes.get(params.get("code"));
    assert.equal(
      createHash("sha256")
        .update(params.get("code_verifier"))
        .digest("base64url"),
      info.challenge,
    );
    const id_token = await new SignJWT({ nonce: info.nonce })
      .setProtectedHeader({ alg: "RS256" })
      .setIssuer(issuer)
      .setSubject(info.sub)
      .setAudience("rost")
      .setIssuedAt()
      .setExpirationTime("1m")
      .sign(pair.privateKey);
    return send({ access_token: randomUUID(), token_type: "Bearer", id_token });
  }
  assert.equal(url.pathname, "/v1/chat/completions");
  calls++;
  const input = JSON.parse(JSON.parse(raw).messages[1].content);
  await delay(35);
  send({
    choices: [
      {
        message: {
          content: JSON.stringify({
            ratings: input.map(() => ({
              scale: 2,
              difficulty: 2,
              weights: [0, 0, 100, 0, 0],
              preliminary: false,
            })),
          }),
        },
      },
    ],
    usage: { prompt_tokens: 100, completion_tokens: 50 },
  });
});
local.listen(0, "127.0.0.1");
await once(local, "listening");
const issuer = "http://127.0.0.1:" + local.address().port;
const client = new oidc.Configuration(
  {
    issuer,
    authorization_endpoint: issuer + "/authorize",
    token_endpoint: issuer + "/token",
    jwks_uri: issuer + "/jwks",
  },
  "rost",
  "test",
);
oidc.allowInsecureRequests(client);
oidc.enableNonRepudiationChecks(client);
const origin = "https://127.0.0.1:4497",
  api = origin + "/api/v1/ai/";
const env = {
  PUBLIC_ORIGIN: origin,
  DATA_DIR: dir,
  TLS_CERT: cert,
  TLS_KEY: key,
  ADMIN_SUB: "admin",
  RESULT_KEY: random(32),
  AI_API_KEY: random(32),
  AI_MODEL: "test",
  AI_BASE_URL: issuer + "/v1",
  AI_PRICES: '{"test":[1,2]}',
  AI_DAY_USD: "1",
  AI_MONTH_USD: "1",
  AI_TOTAL_USD: "1",
  AI_PARALLEL: "16",
  AI_RPM: "500",
  PROVIDER_RPM: "500",
  IP_RPM: "1000",
  USER_RPM: "200",
};
const root = join(dir, "dist");
cpSync("node_modules/.cache/rost-ai-test", root, { recursive: true });
const worker = join(root, "sw.js"),
  original = readFileSync(worker, "utf8");
writeFileSync(worker, original.replace("rost-", "rost-previous-"));
const start = async () => {
  const app = aiTestServer(env, client, root);
  app.server.listen(4497, "127.0.0.1");
  await once(app.server, "listening");
  return app;
};
let app = await start();
const stop = async () => {
  app.server.close();
  app.server.closeAllConnections();
  await once(app.server, "close");
};
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--enable-unsafe-swiftshader",
    "--ignore-certificate-errors-spki-list=" +
      createHash("sha256")
        .update(
          new X509Certificate(readFileSync(cert)).publicKey.export({
            type: "spki",
            format: "der",
          }),
        )
        .digest("base64"),
  ],
});
try {
  const ctx = await browser.newContext({
    ignoreHTTPSErrors: true,
    viewport: { width: 390, height: 844 },
  });
  await ctx.addInitScript(() =>
    document.addEventListener("securitypolicyviolation", (e) =>
      console.log(
        "policy",
        e.effectiveDirective,
        e.blockedURI,
        e.sourceFile,
        e.lineNumber,
      ),
    ),
  );
  const page = await ctx.newPage(),
    errors = [];
  page.setDefaultTimeout(10000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" || m.text().includes("policy"))
      errors.push(m.text().slice(0, 250));
  });
  page.on("response", (r) => {
    if (r.status() >= 400)
      console.log("http", r.status(), new URL(r.url()).pathname);
  });
  const click = (t) => page.getByText(t, { exact: true }).first().click();
  const status = async (r = ctx.request) =>
    (await r.get(api + "status")).json();
  for (const path of [
    "/.env.local",
    "/.rost-private/ai.sqlite",
    "/server/start.js",
    "/ai-admin",
    "/api/v1/ai/public-key",
  ])
    assert.ok((await ctx.request.get(origin + path)).status() >= 400);
  await page.goto(origin);
  await page.locator("canvas").nth(1).waitFor();
  await click("Мужской");
  await page.locator(".stage canvas").waitFor();
  await click("Выбрать комнату");
  await click("Войти в мир");
  await click("Задачи");
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  writeFileSync(worker, original);
  await page.evaluate(async () => {
    await (await navigator.serviceWorker.ready).update();
  });
  await page.waitForFunction(async () => {
    const names = await caches.keys();
    return names.length === 1 && !names[0].includes("previous");
  });
  await ctx.setOffline(true);
  const quick = page.getByLabel("Новая задача", { exact: true });
  await quick.fill("Гостевая задача");
  await quick.press("Enter");
  await page.getByLabel("Выполнить", { exact: true }).first().click();
  await page.waitForTimeout(600);
  await page.reload();
  await click("Задачи");
  await ctx.setOffline(false);
  await quick.fill("Черновик");
  async function login() {
    await page.locator(".cloud summary").filter({ hasText: "Войти" }).click();
    const popup = ctx.waitForEvent("page");
    await click("Войти для ИИ");
    const p = await popup;
    await p.waitForURL(origin + "/auth/complete", { timeout: 8000 });
    await p.close();
    await page.bringToFront();
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await page
      .locator(".cloud summary")
      .filter({ hasText: "Оценки 10" })
      .waitFor();
  }
  await login();
  assert.equal(await quick.inputValue(), "Черновик");
  assert.equal(calls, 0);
  await click("Включить ИИ в этой вкладке");
  await quick.press("Enter");
  await page
    .getByText(/Оценки 9/)
    .first()
    .waitFor();
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  await page.locator(".taskRow").filter({ hasText: "Черновик" }).waitFor();
  await click("Готово");
  await page.getByText("Гостевая задача", { exact: true }).waitFor();
  await click("Открытые");
  const a = await status();
  const headers = {
    "Content-Type": "application/json",
    Origin: origin,
    "X-CSRF": a.csrf,
  };
  assert.equal(
    (await ctx.request.post(api + "metrics", { headers })).status(),
    403,
  );
  for (const action of ["decompose", "classify", "progress"])
    assert.equal(
      (await ctx.request.post(api + action, { headers })).status(),
      403,
    );
  assert.equal(
    (
      await ctx.request.post(api + "plan", { headers, data: "a".repeat(96001) })
    ).status(),
    413,
  );
  assert.equal(
    (
      await ctx.request.post(api + "classify-quest", {
        headers: { ...headers, "X-CSRF": "bad" },
      })
    ).status(),
    403,
  );
  const send = async (r, s, i, id = randomUUID()) => {
    const key = await importJWK(
      await (await r.get(api + "public-key")).json(),
      "ECDH-ES",
    );
    const data = await seal(
      key,
      "request-classify-quest",
      {
        reply: random(32),
        input: { title: "Example " + i, target: 1, unit: "item" },
      },
      "ECDH-ES",
    );
    return r.post(api + "classify-quest", {
      headers: { ...headers, "X-CSRF": s.csrf, "X-Operation": id },
      data: JSON.stringify(data),
    });
  };
  const tab = await ctx.newPage();
  await tab.goto(origin);
  await Promise.all([send(ctx.request, a, 1), send(tab.request, a, 1)]);
  for (let i = 2; i <= 9; i++)
    assert.equal((await send(ctx.request, a, i)).status(), 200);
  assert.equal((await send(ctx.request, a, 10)).status(), 429);
  assert.equal(calls, 10);
  await tab.close();
  await click("Выйти");
  await page.getByText("Войти для ИИ", { exact: true }).waitFor();
  assert.ok(!(await status()).csrf);
  subject = "admin";
  await page.locator(".cloud summary").click();
  await login();
  const b = await status();
  assert.equal(b.score, 10);
  const adminPage = await ctx.newPage();
  adminPage.setDefaultTimeout(7000);
  await adminPage.goto(origin + "/ai-admin");
  await adminPage.waitForFunction(() => !document.querySelector("input"));
  await adminPage.getByText("Открыть", { exact: true }).click();
  await adminPage.getByText("Оценка задач", { exact: true }).waitFor();
  await adminPage.close();
  assert.equal(
    (
      await ctx.request.post(api + "metrics", {
        headers: { ...headers, "X-CSRF": b.csrf },
      })
    ).status(),
    200,
  );
  const id = randomUUID();
  assert.equal((await send(ctx.request, b, 1, id)).status(), 200);
  await stop();
  app = await start();
  assert.equal((await send(ctx.request, b, 1, id)).status(), 200);
  assert.equal(calls, 11);
  assert.equal((await status()).score, 9);
  app.store.db.exec("UPDATE sessions SET expires=0");
  assert.equal((await ctx.request.get(api + "public-key")).status(), 401);
  assert.equal((await ctx.request.get(origin + "/ai-admin")).status(), 403);
  const clients = [];
  for (let i = 0; i < 12; i++) {
    subject = "load" + i;
    const r = await request.newContext({ ignoreHTTPSErrors: true });
    await r.get(origin + "/auth/login");
    clients.push([r, await status(r)]);
  }
  const before = app.store.spend();
  const results = await Promise.all(
    clients.map(async ([r, s]) => {
      const start = performance.now();
      const response = await send(r, s, 0);
      return { ms: Math.round(performance.now() - start), ok: response.ok() };
    }),
  );
  const times = results.map((x) => x.ms).sort((a, b) => a - b);
  console.log({
    concurrent: 12,
    errors: results.filter((x) => !x.ok).length,
    p50: times[5],
    p95: times[11],
    nanoUSD: app.store.spend().amounts[0] - before.amounts[0],
  });
  assert.ok(results.every((x) => x.ok));
  for (const [r] of clients) await r.dispose();
  writeFileSync(join(dir, "ai.off"), "");
  assert.equal((await status()).enabled, false);
  assert.equal((await ctx.request.get(origin)).status(), 200);
  assert.deepEqual(errors, []);
  console.log("Isolated authentication and AI contract OK");
} finally {
  await browser.close();
  await stop();
  local.close();
}
