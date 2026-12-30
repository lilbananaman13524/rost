import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { preview } from "vite";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4294, strictPort: true },
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.setDefaultTimeout(22000);
const errors = [];
page.on("pageerror", (e) => {
  errors.push(e);
  console.error(e);
});
page.on("console", (m) => {
  if (m.type() === "error") console.error(m.text());
});
page.on("dialog", (d) => {
  console.log(d.message());
  d.accept();
});
const click = (text) => page.getByText(text, { exact: true }).first().click();
try {
  await page.goto("http://127.0.0.1:4294");
  await page.locator("canvas").nth(1).waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "node_modules/select.png" });
  await click("Женский");
  await page.locator(".stage canvas").waitFor();
  await page.locator("canvas").waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "node_modules/first.png" });
  await click("Цвет глаз");
  await page.getByLabel("Цвет глаз · Зелёные").click();
  await page
    .locator('[aria-label="Цвет глаз · Зелёные"][aria-pressed=true]')
    .waitFor();

  await page.getByLabel("Аксессуар · Очки").click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: "node_modules/glasses.png" });
  await click("Выбрать комнату");
  await click("Текстиль");
  await page.getByLabel("Текстиль · Лаванда").click();
  await click("Войти в мир");
  await click("Создать план");
  await click("Применить шаблон");
  await click("Утвердить план");
  await click("Мир");
  await page.getByLabel("Выполнить", { exact: true }).first().click();
  await click("Посмотреть мир");
  await click("Планы");
  await click("Завершить план");
  await click("Посмотреть мир");
  await page.waitForTimeout(500);
  await page.screenshot({ path: "node_modules/world.png" });
  await click("Профиль");
  const download = page.waitForEvent("download");
  await click("Скачать резервную копию");
  const path = await (await download).path();
  await click("Удалить данные");
  await page.getByText("Создай аватара").waitFor();
  await click("Мужской");
  await page.locator(".stage canvas").waitFor();
  await page.locator("canvas").waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: "node_modules/male.png" });
  await click("Выбрать комнату");
  await click("Войти в мир");
  await click("Профиль");
  await page.locator("input[type=file]").first().setInputFiles(path);
  await page.getByText(/Мой мир/).waitFor();
  await page.locator("canvas").waitFor();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  page.on("requestfailed", (r) => console.log(r.url(), r.failure()));
  console.log(
    await page.evaluate(async () => [
      navigator.serviceWorker.controller?.scriptURL,
      ...(await (await caches.open((await caches.keys())[0])).keys()).map(
        (r) => r.url,
      ),
    ]),
  );
  await click("Профиль");
  await click("Аватар");
  await click("Цвет глаз");
  await page
    .locator('[aria-label="Цвет глаз · Зелёные"][aria-pressed=true]')
    .waitFor();
  await click("Готово");
  await click("Комната");
  await click("Текстиль");
  await page
    .locator('[aria-label="Текстиль · Лаванда"][aria-pressed=true]')
    .waitFor();
  await page.context().setOffline(true);
  await page.reload();
  await page.locator("canvas").waitFor();
  await click("Добавить действие");
  await page.getByLabel("Название квеста").fill("Читать книгу");
  await page.getByLabel("Объём").fill("10");
  await click("Оценить · ИИ-демо");
  await page.getByText(/^Сохранить ·/).click();
  await click("Подробности");
  page.removeAllListeners("dialog");
  page.on("dialog", (d) => d.accept("5"));
  await click("Частично");
  await click("Посмотреть мир");
  await page.locator('button[aria-label="Выполнить"]:enabled').first().click();
  await click("Посмотреть мир");
  await click("Как самочувствие? · Отметить");
  await click("4");
  await click("Сохранить");
  await click("Прогресс");
  await click("История пути");
  assert.equal(await page.getByText(/Читать книгу · .*10 раз/).count(), 2);
  await page
    .getByText(/Завершён план/)
    .first()
    .waitFor();
  await click("Профиль");
  await page.getByLabel("Облегчённый режим").click();
  await page.locator("input[type=checkbox]:checked").first().waitFor();
  await click("Мир");
  await page.getByText(/Облегчённый режим ·/).waitFor();
  await click("Планы");
  await click("+ Создать план");
  await page.getByLabel("Название плана").fill("Изучить Python");
  await click("Составить · ИИ-демо");
  await click("Исправить");
  await click("Скорректировать · ИИ-демо");
  await click("Утвердить план");
  await click("Пауза");
  await click("Возобновить");
  await page.getByText("Пауза", { exact: true }).waitFor();
  assert.equal(errors.length, 0);
  console.log("offline history OK");
} finally {
  console.log((await page.locator("body").innerText()).slice(0, 400));
  await browser.close();
  server.httpServer.close();
}


