import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { preview } from "vite";

const server = await preview({
  preview: { host: "127.0.0.1", port: 4272, strictPort: true },
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 3,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(20000);
  await page.goto("http://127.0.0.1:4272/");
  const click = (name) => page.getByText(name, { exact: true }).first().click();
  await click("Мужской");
  await click("Выбрать комнату");
  await click("Войти в мир");
  const room = page.locator(".roomView canvas[data-motion]");
  await room.waitFor();
  async function measure(canvas) {
    return canvas.evaluate((el) => ({
      width: el.width,
      height: el.height,
      cssWidth: el.clientWidth,
      cssHeight: el.clientHeight,
      density: devicePixelRatio,
    }));
  }
  const first = await measure(room);
  console.log("Initial", first);
  await page.waitForTimeout(5000);
  const active = await measure(room);
  console.log("Animated", active);
  await room.screenshot({ path: "node_modules/mobile-room.png" });
  await click("Профиль");
  await page.getByLabel("Сократить анимации").check();
  await click("Мир");
  await room.waitFor();
  await page.waitForTimeout(600);
  const still = await measure(room);
  console.log("Still", still);
  await room.screenshot({ path: "node_modules/mobile-still.png" });
  await click("Обставить комнату");
  const editor = page.locator(".roomEditor canvas").first();
  await editor.waitFor();
  await page.waitForTimeout(600);
  const editing = await measure(editor);
  console.log("Editor", editing);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction(() => {
    const canvas = document.querySelector(".roomEditor canvas");
    if (!canvas || canvas.clientWidth <= 366) return false;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const ratio = Math.min(devicePixelRatio, Math.sqrt(1_800_000 / (w * h)));
    return (
      canvas.width === Math.floor(w * ratio) &&
      canvas.height === Math.floor(h * ratio)
    );
  });
  console.log("Landscape", await measure(editor));
  assert.deepEqual(errors, []);
  for (const size of [first, active, still, editing]) {
    assert.equal(size.width, size.cssWidth * size.density);
    assert.equal(size.height, size.cssHeight * size.density);
  }
} finally {
  await browser.close();
  server.httpServer.close();
}
