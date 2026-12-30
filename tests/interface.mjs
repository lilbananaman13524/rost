import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
process.env.AI_API_KEY = "";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4197, strictPort: true },
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 320, height: 568 } });
page.setDefaultTimeout(9000);
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});
const click = (t) => page.getByText(t, { exact: true }).first().click();
const close = () => page.getByLabel("Закрыть", { exact: true }).click();
const shot = async (name, width = 320) => {
  await page.setViewportSize({ width, height: width === 320 ? 568 : 850 });
  await page.waitForTimeout(210);
  await page.screenshot({
    path: "node_modules/ui-" + name + width + ".png",
    animations: "disabled",
    fullPage: true,
  });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - innerWidth,
  );
  if (overflow > 0) errors.push([name, width, overflow]);
};
try {
  await page.goto("http://127.0.0.1:4197/");
  await page.locator(".install button").waitFor();
  await page.locator("canvas").nth(1).waitFor();
  await page.waitForTimeout(550);
  for (const w of [320, 390, 1280]) await shot("choice", w);
  await click("Мужской");
  await page.locator(".stage canvas").waitFor();
  await shot("edit", 1280);
  await click("Выбрать комнату");
  await page.getByText("Войти в мир").waitFor();
  await page.locator(".roomChoice canvas").waitFor();
  await shot("rooms");
  await click("Войти в мир");
  await page.locator(".roomView canvas").waitFor();
  await page.locator(".install button").waitFor();
  for (const [i, t] of [
    "Мир",
    "Задачи",
    "Планы",
    "Прогресс",
    "Профиль",
  ].entries()) {
    await page.locator("nav").getByText(t, { exact: true }).click();
    for (const w of [320, 768, 920, 1280]) await shot("tab" + i, w);
  }
  await click("Задачи");
  await page.getByLabel("Календарь", { exact: true }).click();
  await shot("calendar");
  await page.getByLabel("Настроить задачу").click();
  await shot("task");
  await page.getByText(/^Сохранить ·/).click();
  await page.locator(".validation").first().waitFor();
  await close();
  await click("Планы");
  // Abort exactly one draft read in the isolated browser profile.
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (key) {
      const request = original.call(this, key);
      if (key === "drafts") {
        IDBObjectStore.prototype.get = original;
        this.transaction.abort();
      }
      return request;
    };
  });
  await click("+ Создать план");
  await click("Попробовать снова");
  assert.equal(await page.getByText("Применить шаблон").count(), 0);
  await shot("plan");
  await page.getByLabel("Название плана").fill("Основы Python");
  await click("Составить по правилам");
  await shot("preview");
  await click("Утвердить план");
  await shot("saved");
  await click("Задачи плана");
  await page.locator(".taskRow").first().waitFor();
  await shot("list");
  await page
    .locator(".taskRow")
    .filter({ hasText: "Написать программу с вводом и условием" })
    .locator(".check")
    .click();
  await shot("reward");
  const bottom = await page
    .locator(".xpNotice")
    .evaluate((el) => el.getBoundingClientRect().bottom);
  assert.ok(bottom < (await page.locator("nav").boundingBox()).y);
  await page.locator(".board").waitFor();
  assert.match(
    await page.locator(".xpNotice").innerText(),
    /Дисциплина \+5 XP/,
  );
  await page.getByLabel("Скрыть сообщение").click();
  await click("Планы");
  page.once("dialog", (dialog) => dialog.accept());
  await click("Завершить этап");
  await click("Продолжить");
  await click("Изменить");
  await click("+ Задача");
  await click("Новая задача");
  const stage = page.getByLabel("Этап", { exact: true }).last();
  assert.equal(await stage.inputValue(), "Структуры данных");
  await page
    .getByLabel("Название задачи", { exact: true })
    .last()
    .fill("Extra practice");
  await stage.fill("Синтаксис");
  const warning = page.waitForEvent("dialog");
  const preview = click("Предпросмотр");
  const dialog = await warning;
  assert.match(dialog.message(), /завершён/);
  await dialog.accept();
  await preview;
  await stage.fill("Структуры данных");
  await click("Предпросмотр");
  await click("Утвердить план");
  await page.getByText("Структуры данных · 0/2").waitFor();
  await page.reload();
  await click("Планы");
  await page.getByText("Структуры данных · 0/2").waitFor();
  await click("Задачи плана");
  await page.getByText("Extra practice", { exact: true }).waitFor();
  await click("Прогресс");
  await page.locator(".levels summary").first().click();
  await shot("detail");
  for (const [i, t] of [
    "Коллекция",
    "Награды впереди",
    "Самочувствие",
    "История пути",
  ].entries()) {
    await click(t);
    await shot("panel" + i);
    await close();
  }
  assert.deepEqual(errors, []);
  console.log("Responsive navigation and forms passed");
} finally {
  await browser.close();
  await server.httpServer.close();
}
