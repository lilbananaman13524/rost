import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
const root = "avatar-lab/v9/";
const server = await createServer({
  server: { host: "127.0.0.1", port: 4330, hmr: false },
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 375, height: 812 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.error(m.text());
    }
  });
  p.setDefaultTimeout(9000);
  await p.goto(new URL("Catalog.html", import.meta.url).href);
  await p.getByText("Лина", { exact: true }).click();
  assert.equal(
    await p.evaluate(
      () =>
        Array.from(document.images).filter((i) => i.naturalWidth === 300)
          .length,
    ),
    226,
  );
  await p.goto(new URL("Rost.html", import.meta.url).href);
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  await click("Мужской");
  const stage = p.locator(".stage canvas");
  await p.locator(".stage canvas[data-ready=male]").waitFor();
  await stage.evaluate((c) => (window.c = c));
  await p.mouse.move(165, 360);
  await p.mouse.down();
  await p.mouse.move(210, 370, { steps: 5 });
  await p.mouse.up();
  for (const [i, t] of [
    "Форма лица",
    "Оттенок кожи",
    "Глаза",
    "Цвет глаз",
    "Брови",
    "Нос",
    "Губы",
    "Цвет волос",
    "Причёска",
  ].entries()) {
    await click(t);
    const opts = p.locator(".variants button");
    assert.equal(await opts.count(), [10, 20, 8, 10, 5, 5, 10, 15, 20][i]);
    await opts.nth([3, 8, 3, 6, 2, 1, 6, 4, 13][i]).click();
  }
  await p.waitForTimeout(500);
  assert(await stage.evaluate((c) => window.c === c));
  await p.screenshot({ path: root + "mobile.png" });
  await click("Женский");
  await p.locator(".stage canvas[data-ready=female]").waitFor();
  assert(await stage.evaluate((c) => window.c === c));
  assert.equal(
    await p.locator(".variants button").nth(13).getAttribute("aria-pressed"),
    "true",
  );
  await click("В полный рост");
  await click("Телосложение");
  const opts = p.locator(".variants button");
  assert.equal(await opts.count(), 10);
  for (let i = 0; i < 10; i++) await opts.nth(i).click();
  await p.waitForTimeout(600);
  await p.screenshot({ path: root + "body.png" });
  await p.reload();
  await p.locator(".stage canvas[data-ready=female]").waitFor();
  await click("Телосложение");
  assert.equal(await opts.nth(9).getAttribute("aria-pressed"), "true");
  await click("Причёска");
  assert.equal(
    await p.locator(".variants button").nth(13).getAttribute("aria-pressed"),
    "true",
  );
  await click("Мужской");
  await p.locator(".stage canvas[data-ready=male]").waitFor();
  await click("Телосложение");
  for (let i = 9; i >= 0; i--) await opts.nth(i).click();
  console.log("Portable OK");
  await p.goto(server.resolvedUrls.local[0] + "avatar-lab/v9/review.html");
  await p.waitForFunction(() => window.make);
  for (const f of [false, true]) {
    const url = await p.evaluate(async (f) => {
      const c = document.createElement("canvas");
      c.width = 960;
      c.height = 600;
      const g = c.getContext("2d");
      for (let i = 0; i < 200; i++) {
        const a = {
          body: "body" + ((Math.floor(i / 20) + i) % 10),
          hair: "hair" + (i % 20),
          face: "face" + Math.floor(i / 20),
          eyes: "eyes" + (i % 8),
          lips: "lips" + ((i * 3 + Math.floor(i / 20)) % 10),
          nose: "nose" + (i % 5),
          brows: "brows" + (Math.floor(i / 4) % 5),
          skin: library.skin.items[(i * 7) % 20].id,
          iris: library.iris.items[i % 10].id,
          dye: library.dye.items[i % 15].id,
          smile: i % 2 === 0,
        };
        if (i % 10 === 0 || i % 10 === 1) {
          const j = Math.floor(i / 10),
            idx = (i % 10) * 20 + j;
          a.hair = "hair" + j;
          const img = new Image();
          img.src = await window.make(f, "hair", a, i % 10 ? 145 : 0);
          await img.decode();
          g.drawImage(
            img,
            (idx % 8) * 120,
            Math.floor(idx / 8) * 120,
            120,
            120,
          );
          a.hair = "hair" + (i % 20);
        }
        await window.check(f, a);
      }
      return c.toDataURL();
    }, f);
    writeFileSync(
      root + (f ? "female" : "male") + ".png",
      Buffer.from(url.split(",")[1], "base64"),
    );
    console.log(f, "200 combinations OK");
  }
  assert.equal(errors.length, 0);
} finally {
  await browser.close();
  await server.close();
}
