import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4194, strictPort: true },
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
});
const errors = [];
page.on("pageerror", (e) => errors.push(e));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const click = (t) => page.getByText(t, { exact: true }).first().click();
const button = (t) =>
  page.getByRole("button", { name: t, exact: true }).first();
const shot = async (n) => {
  await page.waitForTimeout(330);
  await page.screenshot({ path: "node_modules/decor-" + n + ".png" });
};
page.setDefaultTimeout(5800);
try {
  await page.goto("http://127.0.0.1:4194");
  await click("Мужской");
  await click("Выбрать комнату");
  await click("Изменить обстановку");
  await page.locator(".roomEditor canvas").waitFor();
  await click("Коллекция");
  assert.equal(await page.locator(".catalog .furnCard:disabled").count(), 30);
  assert.equal(
    await page.locator(".catalog").getByText("Золотые очки").count(),
    0,
  );
  await shot("collection-empty");
  await click("Мебель");
  await shot("catalog");
  await click("Добавить");
  await button("Добавить · Кружка").first().click();
  await click("К комнате");
  await click("Сверху");
  const box = await page.locator(".roomEditor canvas").boundingBox();
  const unit = Math.min(box.width / 7.4, box.height / 7.5);
  const x = box.x + box.width / 2 + 1.167 * unit,
    y = box.y + box.height / 2 - 2.075 * unit * 0.953;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + unit, { steps: 5 });
  await page.mouse.up();
  await page.getByText("Здесь предмет не помещается").waitFor();
  await click("К комнате");
  await page.touchscreen.tap(x, y);
  await page.getByRole("region", { name: "Кружка" }).waitFor();
  await click("К комнате");
  await button("Общий вид").click();
  await click("Кружка");
  await shot("mug");
  await button("Приблизить предмет").click();
  await shot("focus");
  await click("Полка");
  await button("Общий вид").click();
  await shot("shelf");
  await click("Палитра");
  await click("Сатин");
  await click("К комнате");
  await click("Добавить");
  await shot("add");
  await button("Добавить · Тумбочка").click();
  await shot("cabinet");
  await click("К комнате");
  await click("Кружка");
  await click("Тумбочка");
  await click("90°");
  await shot("stand");
  await button("Отменить изменение").click();
  await button("Повторить изменение").click();
  await click("К комнате");
  await click("Добавить");
  await button("Добавить · Фоторамка").click();
  await button("Вправо").click();
  await shot("wall");
  await click("К комнате");
  await click("Диван");
  await click("Убрать");
  await click("Добавить");
  await button("Добавить · Диван").click();
  await click("К комнате");
  await click("Награды");
  const catalog = page.locator(".catalog");
  await catalog
    .getByText("Два монитора", { exact: true })
    .scrollIntoViewIfNeeded();
  await shot("monitors");
  await catalog.getByText("Радио", { exact: true }).scrollIntoViewIfNeeded();
  await shot("radio");
  await catalog.evaluate((el) => (el.closest(".choices").scrollTop = 0));
  await shot("rewards");
  await click("Сохранить");
  await page.getByText("Мир", { exact: true }).first().waitFor();
  await page.reload();
  await page.locator("canvas[data-motion]").waitFor();
  await shot("world");
  await click("Обставить комнату");
  await click("Мебель");
  await click("Кружка");
  assert.equal(await button("Тумбочка").getAttribute("aria-pressed"), "true");
  await click("Палитра");
  assert.equal(await button("Сатин").getAttribute("aria-pressed"), "true");
  await page.setViewportSize({ width: 320, height: 680 });
  await shot("small");
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.setViewportSize({ width: 1280, height: 820 });
  await click("К комнате");
  await click("Кружка");
  await shot("wide");
  assert.deepEqual(errors, []);
  console.log("Surface, catalog, camera, undo, persistence and materials OK");
} finally {
  if (errors.length) console.log(errors);
  await shot("end");
  await browser.close();
  server.httpServer.close();
}
