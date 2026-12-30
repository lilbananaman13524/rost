import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
process.env.AI_API_KEY = "";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4296, strictPort: true },
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
let p;
try {
  p = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 320, height: 680 },
  });
  p.on("dialog", (d) => d.accept());
  p.on("pageerror", (e) => {
    console.log(e);
    process.exitCode = 1;
  });
  p.setDefaultTimeout(11000);
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  await p.goto("http://127.0.0.1:4296");
  await p.locator(".install button").waitFor();
  assert.equal(
    await p
      .locator("h1")
      .first()
      .evaluate((el) => getComputedStyle(el).userSelect),
    "none",
  );
  for (const t of ["Мужской", "Выбрать комнату", "Войти в мир", "Задачи"])
    await click(t);
  const shot = async (n) => {
    await p.waitForTimeout(300);
    await p.screenshot({ path: "node_modules/" + n + ".png" });
  };
  const btn = (t) => p.getByRole("button", { name: t, exact: true });
  const title = p.getByLabel("Название задачи", { exact: true });
  const q = p.locator(".taskRow").filter({ hasText: "Записать идею" }).first();
  await shot("boardQA");
  assert.equal(await p.getByText(/Шаблоны|Привычка/).count(), 0);
  await p.getByLabel("Новая задача", { exact: true }).fill("Вне матрицы");
  await p.getByLabel("Добавить задачу").click();
  await p.getByText("Вне матрицы", { exact: true }).waitFor();
  await p
    .getByLabel("Новая задача", { exact: true })
    .fill("Подготовить рюкзак");
  await p.getByLabel("Настроить задачу", { exact: true }).click();
  const toggle = p.getByLabel("Без XP", { exact: true });
  assert.ok(await toggle.isChecked());
  await toggle.uncheck();
  const matrixToggle = p.getByRole("switch", { name: "Матрица Эйзенхауэра" });
  assert.equal(await matrixToggle.isChecked(), false);
  await matrixToggle.check();
  const choices = p.locator(".priorityChoices button");
  assert.equal(await choices.count(), 4);
  for (const index of [1, 2, 3, 0]) {
    await choices.nth(index).click();
    assert.equal(await choices.nth(index).getAttribute("aria-pressed"), "true");
  }
  await p.locator(".priority").scrollIntoViewIfNeeded();
  await shot("priority");

  await p.getByRole("combobox", { name: "Навык" }).click();
  assert.equal(await p.getByRole("option").count(), 7);
  await p.getByRole("option", { name: "Обучение" }).click();
  assert.equal(await p.getByText("Активность").count(), 0);
  const sliders = p.locator(".weights input[type=range]");
  const allocation = () =>
    sliders.evaluateAll((list) => list.map((el) => el.valueAsNumber));
  await sliders.first().fill("37");
  assert.deepEqual(await allocation(), [37, 0, 63, 0, 0]);
  await click("Поровну");
  await sliders.nth(1).fill("33");
  assert.deepEqual(await allocation(), [17, 33, 17, 17, 16]);
  const noXP = p.getByRole("switch", { name: "Без XP", exact: true });
  await noXP.check();
  assert.equal(await sliders.count(), 0);
  await noXP.uncheck();
  assert.deepEqual(await allocation(), [17, 33, 17, 17, 16]);
  await p.locator(".xpSettings").scrollIntoViewIfNeeded();
  await shot("xp-weights");
  await noXP.check();
  await click("Сохранить · Без XP");
  const plain = p.locator(".taskRow").filter({ hasText: "Подготовить рюкзак" });
  await plain.locator("strong").getByText("Без XP").waitFor();
  await p.reload();
  await click("Задачи");
  await click("Матрица Эйзенхауэра");
  await p
    .locator(".quadrants section")
    .first()
    .getByText("Подготовить рюкзак", { exact: true })
    .first()
    .waitFor();
  await p.locator(".quadrants").scrollIntoViewIfNeeded();
  await shot("matrix");
  assert.equal(
    await p.locator(".quadrants").getByText("Вне матрицы").count(),
    0,
  );
  await click("Список задач");
  await plain.locator("summary").click();
  await plain.getByText("Изменить / перенести").click();
  assert.ok(await matrixToggle.isChecked());
  await matrixToggle.uncheck();
  assert.equal(await choices.count(), 0);
  await click("Сохранить · Без XP");
  await plain.waitFor();
  await p.reload();
  await click("Задачи");
  await click("Матрица Эйзенхауэра");
  await p.locator(".quadrants").waitFor();
  assert.equal(await p.locator(".quadrants details").count(), 0);
  await click("Список задач");
  await plain.getByLabel("Выполнить", { exact: true }).click();
  await p
    .getByRole("status")
    .filter({ hasText: "Выполнено · Без XP" })
    .waitFor();
  await click("Готово");
  await plain.locator("strong").getByText("Без XP").waitFor();
  await click("Открытые");
  await click("Повторы");
  await p.getByLabel("Настроить задачу", { exact: true }).click();
  await title.fill("Записать идею");
  await toggle.uncheck();
  await btn("Дата").click();
  await shot("dateQA");
  await p.locator("dialog[open]").getByText("Сегодня").click();
  await btn("Время").click();
  await p
    .locator(".clockColumns>div")
    .first()
    .getByText("09", { exact: true })
    .click();
  await p
    .locator(".clockColumns>div")
    .last()
    .getByText("30", { exact: true })
    .click();
  await shot("timeQA");
  await click("Готово · 09:30");
  await click("+ Подзадача");
  await p.getByLabel("Подзадача 1", { exact: true }).fill("Выбрать тему");
  await p.locator(".measureToggle").click();
  await p.getByLabel("Количество", { exact: true }).fill("3");
  await shot("advancedQA");
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
  );
  await p.getByText(/^Сохранить ·/).click();
  await q.waitFor();
  await q.locator("input[type=checkbox]").click();
  await p.locator(".taskSteps input:checked").waitFor();
  await q.locator("summary").click();
  await q.getByText("Частично").scrollIntoViewIfNeeded();
  await shot("actionsQA");
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
  );
  await q.locator("input[type=number]").fill("1");
  await q.getByText("Частично").click();
  await p.locator(".noticeLink").waitFor();
  await p.locator(".notice button").last().click();
  await shot("xpQA");

  await q.getByText("Пропустить").click();
  await click("Архив");
  await q.waitFor();
  await q.locator("summary").click();
  await q.getByText("Восстановить").click();
  await click("Сегодня");
  await q.waitFor();
  if (!(await q.locator("details").evaluate((el) => el.open)))
    await q.locator("summary").click();
  await q.getByText("Перенести", { exact: true }).click();
  await q.getByText("Завтра", { exact: true }).click();
  await q.waitFor({ state: "detached" });
  await click("Впереди");
  await q.waitFor();
  await p.reload();
  await click("Задачи");
  await click("Впереди");
  await p.locator(".taskRow").filter({ hasText: "1/3" }).first().waitFor();
  await p.setViewportSize({ width: 1280, height: 840 });
  await shot("boardWideQA");
  await click("Повторы");
  await p.locator(".routinePanel summary").click();
  await click("Остановить");
  await p.locator(".routinePanel").waitFor({ state: "detached" });
  await shot("stoppedQA");
  await click("Открытые");
  await p.getByLabel("Новая задача").fill("Проба");
  await p.locator(".quickDates button").nth(0).click();
  await p.getByLabel("Добавить задачу").click();
  await click("Сегодня");
  const row = p.locator(".taskRow").filter({ hasText: "Проба" }).first();
  await row.locator("summary").click();
  await row.getByText("Дублировать").click();
  await title.fill("Заменить лампу");
  await p.getByText(/^Сохранить ·/).click();
  await click("Сегодня");
  await row.getByLabel("Выполнить", { exact: true }).click();
  await p.locator(".noticeLink").waitFor();
  await shot("finishedQA");
  await click("Готово");
  await row.locator("summary").click();
  await row.getByText("Удалить").click();
  await row.waitFor({ state: "detached" });
  await click("Архив");
  await row.locator("summary").click();
  await row.getByText("Восстановить").click();
  await row.locator(".check:disabled").waitFor();
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
  );
  console.log("CHECKS OK");
} catch (e) {
  process.exitCode = 1;
  console.log(e.message);
  await p.screenshot({ path: "node_modules/errorQA.png" });
  console.log((await p.locator("body").innerText()).slice(-400));
} finally {
  await browser.close();
  server.httpServer.close();
}
