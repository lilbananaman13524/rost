import { production } from "../server/public.js";
import { X509Certificate, createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  writeFileSync,
  readFileSync,
  readdirSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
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

const origin = "https://127.0.0.1:4497";
const env = {
  PUBLIC_ORIGIN: origin,
  TLS_CERT: cert,
  TLS_KEY: key,
  AI_ENABLED: "1",
  AI_API_KEY: "test",
  AI_BASE_URL: "http://127.0.0.1:1/v1",
  OIDC_ISSUER: origin,
  IP_RPM: "1000",
};
const root = join(dir, "dist");
cpSync("dist", root, { recursive: true });
for (const file of readdirSync(root, { recursive: true })) {
  if (/\.(js|css|html)$/.test(file))
    assert.doesNotMatch(
      readFileSync(join(root, file), "utf8"),
      /\/api\/v1\/ai|\/ai-admin|\/auth\/|openrouter|classify-quest|revise-plan|score-batch|Unavailable in this build|\bAI_API_KEY\b|(?:^|[^А-Яа-я])ИИ(?![А-Яа-я])|\.cloud\b/u,
      file,
    );
}
const worker = join(root, "sw.js"),
  original = readFileSync(worker, "utf8");
writeFileSync(worker, original.replace("rost-", "rost-previous-"));

const { server } = production(env, root);
server.listen(4497, "127.0.0.1");
await once(server, "listening");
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

  const requests = [];
  ctx.on("request", (r) => {
    const url = new URL(r.url());
    if (
      ["https:", "http:"].includes(url.protocol) &&
      (url.origin !== origin || /^\/(?:auth|api|ai-admin)/.test(url.pathname))
    )
      requests.push(url.pathname);
  });
  for (const path of [
    "/.env.local",
    "/.rost-private/ai.sqlite",
    "/server/start.js",
    "/ai-admin",
    "/api/v1/ai/status",
    "/api/v1/ai/metrics",
    "/auth/login",
    "/auth/callback",
    "/auth/complete",
  ]) {
    assert.equal((await ctx.request.get(origin + path)).status(), 404);
  }
  assert.equal(
    (await ctx.request.post(origin + "/api/v1/ai/classify-quest")).status(),
    405,
  );
  await page.goto(origin);
  await page.locator("canvas").nth(1).waitFor();
  await click("Мужской");
  await page.locator(".stage canvas").waitFor();
  await click("Выбрать комнату");
  await click("Войти в мир");
  await click("Задачи");
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  assert.equal((await ctx.request.get(origin + "/ai-admin")).status(), 404);
  writeFileSync(worker, original);
  await page.evaluate(async () => {
    await (await navigator.serviceWorker.ready).update();
  });
  await page.waitForFunction(async () => {
    const names = await caches.keys();
    return names.length === 1 && !names[0].includes("previous");
  });
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  assert.equal(
    await page
      .locator(".cloud, a[href^='/auth/'], a[href='/ai-admin']")
      .count(),
    0,
  );
  await ctx.setOffline(true);
  const quick = page.getByLabel("Новая задача", { exact: true });
  await quick.fill("Гостевая задача");
  await quick.press("Enter");
  await page.getByLabel("Выполнить", { exact: true }).first().click();
  await page
    .getByRole("status")
    .filter({ hasText: /Выполнено.*[1-9]\d* XP/ })
    .waitFor();
  await page.reload();
  await click("Задачи");
  await click("Готово");
  await page.getByText("Гостевая задача", { exact: true }).waitFor();
  await page
    .locator(".taskRow")
    .filter({ hasText: "Гостевая задача" })
    .getByText(/\+[1-9]\d* XP/)
    .first()
    .waitFor();

  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await click("Планы");
  await click("+ Создать план");
  await page.getByLabel("Название плана").fill("Изучить Python");
  await click("Составить по правилам");
  await click("Исправить");
  await click("Скорректировать по правилам");
  await click("Утвердить план");
  await click("Пауза");
  await click("Прогресс");
  await ctx.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  assert.equal(
    await page
      .locator(".cloud, a[href^='/auth/'], a[href='/ai-admin']")
      .count(),
    0,
  );
  assert.doesNotMatch(
    await page.locator("body").innerText(),
    /\bAI\b|(?:^|\s)ИИ(?![А-Яа-я])|Войти для|Статистика ИИ/,
  );
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  console.log("Public PWA, offline tasks, local plan, no AI requests OK");
} finally {
  await browser.close();
  server.close();
  server.closeAllConnections();
}
