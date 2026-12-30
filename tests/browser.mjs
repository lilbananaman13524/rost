import { derive, unseal } from "./unlock.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { preview } from "vite";
process.env.AI_API_KEY = "";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4191, strictPort: true },
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.setDefaultTimeout(6000);
const errors = [];
page.on("pageerror", (e) => {
  errors.push(e);
  console.error(e);
});
page.on("console", (m) => {
  if (m.type() === "error") {
    errors.push(m.text());
    console.error(m.text());
  }
});
page.on("dialog", (d) => {
  console.log(d.message());
  d.accept();
});
const click = (text) => page.getByText(text, { exact: true }).first().click();
const garment = (name, pressed) =>
  page.locator(".pieces").getByRole("button", { name, exact: true, pressed });
const category = (name) =>
  page
    .getByRole("group", { name: "Категории гардероба" })
    .getByRole("button", { name, exact: true })
    .click();
const undo = page.getByRole("button", { name: "Действие назад", exact: true });
const redo = page.getByRole("button", { name: "Действие вперёд", exact: true });
const pressed = async (name) =>
  page
    .getByRole("button", { name, exact: true })
    .and(page.locator("button:not(.rack button)"))
    .getAttribute("aria-pressed");
try {
  await page.goto("http://127.0.0.1:4191");
  const status = await page.request.get(
    "http://127.0.0.1:4191/api/v1/ai/status",
  );
  assert.equal(status.status(), 404);
  await page.locator("canvas").nth(1).waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "node_modules/select.png" });
  await click("Женский");
  await page.locator(".stage canvas").waitFor();
  await page.locator("canvas").waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "node_modules/first.png" });
  const portrait = await page.locator(".stage canvas").elementHandle();
  await click("Цвет глаз");
  await page.locator('canvas[data-focus="eyes"]').waitFor();
  await page.locator(".stage canvas").press("ArrowLeft");
  await page.getByLabel("Приблизить", { exact: true }).click();
  await page.getByLabel("Вернуть камеру", { exact: true }).click();
  await page.getByLabel("Цвет глаз · Зелёные").click();
  await page
    .locator('[aria-label="Цвет глаз · Зелёные"][aria-pressed=true]')
    .waitFor();

  for (const label of [
    "Очки",
    "Улыбка",
    "Классический редактор",
    "Редактор 3D",
  ]) {
    assert.equal(
      await page.getByRole("button", { name: label, exact: true }).count(),
      0,
    );
  }
  assert.equal(await page.getByLabel("Аксессуар · Очки").count(), 0);
  await click("Обувь");
  for (const name of [
    "Кроссовки",
    "Кеды",
    "Лоферы",
    "Ботинки",
    "Туфли",
    "Берцы",
  ]) {
    const button = page.getByLabel("Обувь · " + name, { exact: true });
    await button.click();
    await button.and(page.locator("[aria-pressed=true]")).waitFor();
  }
  await page.waitForTimeout(600);
  await page.screenshot({ path: "node_modules/shoes.png" });
  await click("Телосложение");
  assert.equal(await page.locator(".variants button").count(), 10);
  await page.locator(".variants button").nth(7).click();
  await click("Гардероб");
  await category("Худи");
  await garment("Худи").click();
  await page.getByLabel("Цвет #21857a", { exact: true }).click();
  await click("Материал");
  await click("Глянец");
  await category("Шорты");
  await page.locator('canvas[data-focus="bottom"]').waitFor();
  assert.ok(await portrait.evaluate((canvas) => canvas.isConnected));
  await garment("Шорты").click();
  await category("Шапки");
  await garment("Шапка").click();
  await category("Очки");
  await garment("Очки").click();
  await category("Худи");
  await garment("Худи", true).waitFor();
  await page.locator(".stage canvas[data-ready=female]").waitFor();
  await click("Выбрать комнату");
  for (const name of ["Студия", "Мастерская", "Мансарда"]) {
    await click(name);
    await page.waitForTimeout(450);
    await page
      .locator(".scene")
      .first()
      .screenshot({ path: "node_modules/room-" + name + ".png" });
  }
  await click("Изменить обстановку");
  await page.locator(".roomEditor canvas").waitFor();
  await click("Сверху");
  const floor = page.locator(".roomEditor canvas");
  async function dragRoomItem(x, z, dx, dz) {
    const rect = await floor.boundingBox();
    const scale = Math.min(rect.width / 7.4, rect.height / 7.5);
    const left = rect.x + rect.width / 2 + x * scale;
    const top = rect.y + rect.height / 2 + z * scale * 0.953;
    await page.mouse.move(left, top);
    await page.mouse.down();
    await page.mouse.move(left + dx * scale, top + dz * scale * 0.953, {
      steps: 5,
    });
    await page.mouse.up();
  }
  await dragRoomItem(2.78, 2.17, -2.78, -1.52);
  await page.getByText(/Освободи проход/).waitFor();
  await dragRoomItem(-2.57, 1.49, 0, 0);
  await page.locator(".itemMenu").waitFor();
  await dragRoomItem(-2.57, 1.49, 0, 0);
  await page.locator(".itemMenu").waitFor({ state: "detached" });
  await dragRoomItem(-2.57, 1.49, 0, 0);
  await page.getByLabel("Обивка #52967b").click();
  await click("90°");
  assert.ok(
    await page
      .getByRole("button", { name: "Сохранить", exact: true })
      .isEnabled(),
  );
  await page.getByLabel("Отменить изменение").click();
  await dragRoomItem(-2.57, 1.49, 0.71, 0);
  await click("90°");
  await page.getByLabel("Отменить изменение").click();
  await page.getByLabel("Повторить изменение").click();
  await click("К комнате");
  await click("Сверху");
  await click("Мебель");
  assert.equal(await page.getByText("Цвета по деталям").count(), 0);
  assert.ok(
    await page
      .locator(".categories")
      .evaluate((e) => e.scrollWidth <= e.clientWidth),
  );
  await click("Кровать");
  await click("Рейки");
  await click("К комнате");
  await click("Добавить");
  await page.getByLabel("Добавить · Кружка", { exact: true }).first().click();
  assert.equal(await page.locator(".itemMenu .dyes").count(), 0);
  assert.equal(
    await page.locator(".itemMenu .designChoices button").count(),
    3,
  );
  await click("Термокружка");
  await page.waitForTimeout(450);

  await dragRoomItem(1.167, -2.075, 0, 0);
  await page.getByLabel("Цвет предмета #9686bf").click();
  await click("К комнате");
  await click("Кружка");
  await click("Классика");
  await page.waitForTimeout(450);
  await dragRoomItem(1.167, -2.075, 0, 0);
  assert.equal(
    await page.getByLabel("Цвет предмета #9686bf").getAttribute("aria-pressed"),
    "false",
  );
  await page.getByLabel("Цвет предмета #52967b").click();
  await page.getByLabel("Сбросить цвет · Цвет предмета").click();
  await page.getByLabel("Отменить изменение").click();
  assert.equal(
    await page.getByLabel("Цвет предмета #52967b").getAttribute("aria-pressed"),
    "true",
  );
  await click("К комнате");
  await dragRoomItem(1.167, -2.075, 0, 0);
  await page.getByRole("region", { name: "Кружка" }).waitFor();
  await click("К комнате");
  await dragRoomItem(1.96, -2.235, 0, 0);
  await page.getByText("Столешница", { exact: true }).waitFor();
  assert.equal(await page.getByText("Сиденье стула").count(), 0);
  await dragRoomItem(1.96, -0.785, 0, 0);
  await page.getByText("Сиденье стула", { exact: true }).waitFor();
  assert.equal(await page.getByText("Столешница").count(), 0);
  assert.equal(await page.locator("input[type=color]").count(), 0);
  await click("К комнате");
  await click("Основа");
  assert.equal(await page.locator(".categories button").count(), 5);
  assert.equal(await page.getByText("Текстиль", { exact: true }).count(), 0);
  const rugShape = page.getByLabel("Ковер · Круг", { exact: true });
  await rugShape.click();
  assert.equal(await rugShape.getAttribute("aria-pressed"), "true");
  assert.equal(await page.locator(".roomPaint .dyes").count(), 1);
  await page.screenshot({
    path: "node_modules/walls.png",
    animations: "disabled",
  });
  await page.getByLabel("Цвет стен #a7cfe3").click();
  await page.getByLabel("Обои · Ромбы").click();
  await click("Окно");
  await click("Овал");
  await page.getByLabel("Ширина", { exact: true }).press("End");
  await page.getByRole("slider", { name: "По горизонтали" }).press("Home");
  await dragRoomItem(0, 1.3, 0, 0);
  await page.getByLabel("Цвет ковра #9686bf").click();
  await click("К комнате");
  await click("Сохранить");
  await click("Создать план");
  await page.getByLabel("Название плана").fill("Основы Python");
  await click("Составить по правилам");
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
  const { readFile } = await import("node:fs/promises");
  const file = JSON.parse(await readFile(path, "utf8"));
  assert.deepEqual(Object.keys(file), ["format", "salt", "token", "wrapped"]);
  const code = await page.getByLabel("Код последней копии").inputValue();
  const saved = await unseal(
    await derive(code, file.salt),
    "rost-1-backup",
    file.token,
  );
  assert.equal(saved.appearance.shoes, "shoe5");
  assert.equal(saved.appearance.outfit.top.finish, "gloss");
  assert.equal(saved.room.sofa.turn, 1);
  assert.equal(saved.roomVariants["desk.mug"], 0);
  assert.equal(saved.roomVariants.bed, 2);
  assert.deepEqual(saved.roomColors, {
    "desk.mug:2": "#9686bf",
    "desk.mug": "#52967b",
    sofa: "#52967b",
    "rug:2": "#9686bf",
    rear: "#a7cfe3",
    left: "#a7cfe3",
  });
  assert.equal(saved.look[34], 2);
  assert.equal(saved.decor.shape, "oval");
  assert.equal(saved.decor.width, 420);
  assert.equal(saved.decor.horizontal, 0);
  assert.equal(saved.decor.left, "diamond");
  assert.equal(saved.decor.rear, "diamond");
  assert.ok(Math.abs(saved.room.sofa.x + 1.86) < 0.015);
  assert.equal(saved.room.plant.x, 2.78);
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
  await page.getByLabel("Код копии или пароль старого файла").fill(code);
  await click("Восстановить копию");
  await page.getByText(/Мой мир/).waitFor();
  await page.locator("canvas").waitFor();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  // Simulate an older launch document in this isolated browser profile.
  const cachedHome = await page.evaluate(async () => {
    const key = (await caches.keys()).find((name) => name.startsWith("rost-"));
    const cache = await caches.open(key);
    const original = await cache.match("/", { ignoreVary: true });
    await cache.put(
      "/",
      new Response("<h1>Old build</h1>", {
        headers: { "Content-Type": "text/html" },
      }),
    );
    return original.text();
  });
  await page.reload();
  await page.getByText(/Мой мир/).waitFor();
  await page.evaluate(async (html) => {
    const key = (await caches.keys()).find((name) => name.startsWith("rost-"));
    const cache = await caches.open(key);
    await cache.put(
      "/",
      new Response(html, {
        headers: { "Content-Type": "text/html" },
      }),
    );
  }, cachedHome);
  page.on("requestfailed", (r) => console.log(r.url(), r.failure()));

  await click("Профиль");
  assert.equal(await page.getByText("Гардероб", { exact: true }).count(), 0);
  await click("Редактор аватара");
  assert.ok(await undo.isDisabled());
  assert.ok(await redo.isDisabled());
  await click("Сбросить образ");
  await undo.click();
  await page.getByLabel("Случайная внешность").click();
  await undo.click();
  assert.ok(await undo.isDisabled());
  await click("Гардероб");
  assert.equal(
    await page
      .locator(
        ".closet [role=combobox],.closet select,.closet small:not(.editionPiece small),.removeWear",
      )
      .count(),
    0,
  );
  assert.equal(await page.getByText(/Базовый образ|Исходный образ/).count(), 0);
  assert.equal(await page.locator(".editionPiece small").count(), 3);
  await page.locator(".editionPiece[aria-haspopup=dialog]").first().click();
  await page.locator(".editionDetail[open] progress").waitFor();
  await page.locator(".editionDetail button").click();
  assert.ok(await undo.isDisabled());
  assert.equal(await page.locator(".rack button").count(), 10);
  assert.ok(
    await page
      .locator(".rack")
      .evaluate((r) => r.scrollWidth <= r.clientWidth + 1),
  );
  assert.equal(await garment("Худи").count(), 1);
  assert.equal(await garment("Уличный").count(), 0);
  assert.equal(
    await page
      .locator(".closet")
      .getByText("Базовый образ", { exact: true })
      .count(),
    0,
  );
  const stage = await page.locator(".stage").boundingBox(),
    historyButton = await undo.boundingBox();
  assert.ok(
    historyButton.x - stage.x < 24 &&
      stage.y + stage.height - historyButton.y - historyButton.height < 30,
  );
  await page.getByLabel("Цвет #21857a", { exact: true }).click();
  assert.ok(await undo.isDisabled());
  await page.getByLabel("Цвет #7260a2", { exact: true }).click();
  await undo.click();
  assert.ok(await redo.isEnabled());
  await redo.click();
  assert.equal(await pressed("Цвет #7260a2"), "true");
  await undo.click();
  await category("Рубашки");
  assert.equal(await page.locator(".closet .dyes").count(), 0);
  await garment("Фланель").click();
  assert.ok(await redo.isDisabled());
  await undo.click();
  await category("Худи");
  await page.getByRole("button", { name: "Лицо крупно" }).waitFor();
  await page
    .locator('[aria-label="Цвет #21857a"][aria-pressed=true]')
    .waitFor();
  await page.locator(".stage canvas[data-ready=female]").waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "avatar-lab/wardrobe/editor.png" });
  await category("Шапки");
  await garment("Шапка").click();
  assert.equal(await page.locator(".pieces [aria-pressed=true]").count(), 0);
  await undo.click();
  assert.equal(await pressed("Шапка"), "true");
  await redo.click();
  assert.equal(await pressed("Шапка"), "false");
  await garment("Шапка").click();
  await category("Футболки");
  await garment("Футболка").click();
  await click("Внешность");
  await click("Цвет глаз");
  await page
    .locator('[aria-label="Цвет глаз · Зелёные"][aria-pressed=true]')
    .waitFor();
  await page.getByLabel("Цвет глаз · Голубые").click();
  await undo.click();
  assert.equal(await pressed("Цвет глаз · Зелёные"), "true");
  await click("Гардероб");
  await undo.click();
  await category("Худи");
  assert.equal(await pressed("Худи"), "true");
  await redo.click();
  await category("Футболки");
  assert.equal(await pressed("Футболка"), "true");
  await redo.click();
  await click("Внешность");
  assert.equal(await pressed("Цвет глаз · Голубые"), "true");
  await click("Сохранить");
  await click("Мир");
  await page.locator("canvas").waitFor();
  await page.reload();
  await click("Профиль");
  await click("Редактор аватара");
  await click("Гардероб");
  await garment("Футболка", true).waitFor();
  await category("Шорты");
  await garment("Шорты", true).waitFor();
  await click("Внешность");
  await click("Цвет глаз");
  await page
    .locator('[aria-label="Цвет глаз · Голубые"][aria-pressed=true]')
    .waitFor();
  await page.getByLabel("Цвет глаз · Зелёные").click();
  await page.getByRole("button", { name: "Закрыть", exact: true }).click();
  await click("Редактор аватара");
  await page.locator("canvas").waitFor();
  await page.waitForTimeout(800);
  await page.screenshot({ path: "node_modules/editor.png" });
  await click("Цвет глаз");
  await page
    .locator('[aria-label="Цвет глаз · Голубые"][aria-pressed=true]')
    .waitFor();
  await page.getByRole("button", { name: "Закрыть", exact: true }).click();
  assert.equal(
    await page.getByRole("button", { name: "Комната", exact: true }).count(),
    0,
  );
  await click("Переименовать мир");
  const world = page.getByLabel("Название мира");
  await world.fill("   ");
  assert.ok(await page.locator(".worldName button.primary").isDisabled());
  await world.fill("  Солнечный берег  ");
  await page.locator(".worldName button.primary").click();
  await page.getByText("Солнечный берег", { exact: true }).waitFor();
  await click("Мир");
  await page.getByRole("heading", { name: /Солнечный берег/ }).waitFor();
  await click("Обставить комнату");
  await floor.waitFor();
  await click("Сверху");
  await click("Мебель");
  await click("Кровать");
  assert.equal(
    await page.getByText("Рейки", { exact: true }).getAttribute("aria-pressed"),
    "true",
  );
  await click("К комнате");
  await click("Кружка");
  await click("Термокружка");
  await page
    .getByRole("button", { name: "Термокружка", pressed: true })
    .waitFor();
  await page.waitForTimeout(350);
  await dragRoomItem(1.167, -2.075, 0, 0);
  await page
    .locator('[aria-label="Цвет предмета #9686bf"][aria-pressed=true]')
    .waitFor();
  await click("К комнате");
  await dragRoomItem(0, 1.3, 0, 0);
  await page
    .locator('[aria-label="Цвет ковра #9686bf"][aria-pressed=true]')
    .waitFor();
  await page.context().setOffline(true);
  await page.reload();
  await page.locator("canvas").waitFor();
  const quick = page.getByLabel("Новая задача", { exact: true });
  const submit = page.getByLabel("Добавить задачу", { exact: true });
  await quick.fill("  ");
  assert.ok(await submit.isDisabled());
  await quick.fill("  Забрать заказ  ");
  await quick.press("Enter");
  const order = page.locator("article").filter({ hasText: "Забрать заказ" });
  await order.waitFor();
  await order.getByLabel("Важная задача").click();
  await order.locator("[aria-pressed=true]").waitFor();
  await page.reload();
  await order.waitFor();
  await click("Задачи");
  await click("Без даты");
  await order.waitFor();
  await click("Сегодня");
  await order.waitFor({ state: "detached" });
  await click("Важные");
  await order.waitFor();
  await page.screenshot({ path: "node_modules/tasks-mobile.png" });
  await page.getByLabel("Открыть поиск").click();
  await page.getByLabel("Поиск задач").fill("заКАЗ");
  await order.waitFor();
  await page.getByLabel("Закрыть поиск").click();
  await quick.fill("Купить тетрадь");
  await submit.click();
  await page
    .locator(".taskMenu [aria-pressed=true]")
    .filter({ hasText: "Важные" })
    .waitFor();
  await page.getByText("Купить тетрадь", { exact: true }).waitFor();
  await page
    .locator("article")
    .filter({ hasText: "Купить тетрадь" })
    .getByLabel("Выполнить", { exact: true })
    .click();
  await click("Посмотреть мир");
  await click("Задачи");
  await click("Готово");
  await page.getByText("Купить тетрадь", { exact: true }).waitFor();
  await click("Открытые");
  await order.locator("summary").click();
  await order.getByText("Изменить / перенести").click();
  await page.getByLabel("Без даты и оповещения").uncheck();
  await page
    .getByLabel("Описание", { exact: true })
    .fill("Получить посылку в пункте выдачи");
  await page.getByText(/^Сохранить ·/).click();
  await click("Сегодня");
  await order.waitFor();
  await page.getByLabel("Открыть поиск").click();
  const search = page.getByLabel("Поиск задач", { exact: true });
  await search.fill("ПоСыЛкУ");
  await order.waitFor();
  await search.fill("нет совпадений");
  await order.waitFor({ state: "detached" });
  await page.getByLabel("Закрыть поиск").click();
  await order.waitFor();
  async function addFromList(title) {
    await quick.fill(title);
    await submit.click();
    await page.getByText(title, { exact: true }).waitFor();
  }
  await addFromList("Яблоки");
  await click("С датой");
  await page.getByRole("button", { name: "Дата задачи", exact: true }).click();
  await page.getByLabel("Следующий месяц").click();
  await page.locator("dialog[open] [data-muted=false]").nth(10).click();
  await addFromList("Апельсины");
  const sortTasks = page.getByLabel("Сортировка задач");
  const firstTask = page.locator("article b").first();
  async function sortBy(text) {
    await sortTasks.click();
    await page.getByRole("option", { name: text, exact: true }).click();
  }
  await sortBy("По дате задачи");
  assert.equal(await page.locator("article b").last().innerText(), "Апельсины");
  await sortBy("По названию");
  assert.equal(await firstTask.innerText(), "Апельсины");
  await page.getByLabel("По возрастанию", { exact: true }).click();
  assert.equal(await firstTask.innerText(), "Яблоки");
  await sortBy("По времени добавления");
  assert.equal(await firstTask.innerText(), "Апельсины");
  await order.getByLabel("Важная задача").click();
  await order.locator("[aria-pressed=false]").waitFor();
  await sortBy("По последнему изменению");
  assert.equal(await firstTask.innerText(), "Забрать заказ");
  await click("Без даты");
  await addFromList("Проверить почту");
  await click("Готово");
  await addFromList("Зарядка");
  await page
    .getByText("Зарядка", { exact: true })
    .locator("xpath=ancestor::article")
    .locator("button.check:disabled")
    .waitFor();
  await click("Сегодня");
  await page.getByLabel("Календарь", { exact: true }).click();
  await order.waitFor();
  assert.equal(
    await page.getByText("Купить тетрадь", { exact: true }).count(),
    0,
  );
  await click("Мир");
  await quick.fill("Читать книгу");
  await page.getByLabel("Настроить задачу").click();
  assert.equal(
    await page.getByLabel("Название задачи").inputValue(),
    "Читать книгу",
  );
  assert.equal(await page.getByLabel("Объём").count(), 0);
  assert.equal(await page.getByLabel("Единица").count(), 0);
  await page.getByLabel("Описание", { exact: true }).fill("Тест черновика");
  await page.getByRole("button", { name: "Закрыть", exact: true }).click();
  assert.equal(await quick.inputValue(), "Читать книгу");
  await click("Задачи");
  assert.equal(await quick.inputValue(), "Читать книгу");
  await page.getByLabel("Настроить задачу").click();
  assert.equal(
    await page.getByLabel("Описание", { exact: true }).inputValue(),
    "Тест черновика",
  );
  await page.getByLabel("Описание", { exact: true }).clear();
  await page.getByLabel("Без XP", { exact: true }).uncheck();
  await click("Оценить по правилам");
  await page.getByText(/^Сохранить ·/).click();
  const reading = page.locator("article").filter({ hasText: "Читать книгу" });
  await reading.locator("summary").click();
  assert.equal(await reading.getByText("Частично").count(), 0);
  await reading.locator('button[aria-label="Выполнить"]:enabled').click();
  await click("Посмотреть мир");
  const xp = await page.locator(".xp").innerText();
  assert.ok(
    Number(await page.getByRole("progressbar").getAttribute("aria-valuenow")) >
      0,
  );
  await click("Как самочувствие?");
  await page.getByLabel("Настроение 4", { exact: true }).click();
  await page.getByLabel("Энергия 3", { exact: true }).click();
  await page.getByLabel("Физическое самочувствие 5", { exact: true }).click();
  await page
    .locator('.wellness button[aria-expanded="true"]')
    .filter({ hasText: "Физическое самочувствие 5/5" })
    .click();
  const savedMood = page
    .locator('.wellness button[aria-expanded="false"]')
    .filter({
      hasText: "Настроение 4/5 · Энергия 3/5 · Физическое самочувствие 5/5",
    });
  await savedMood.waitFor();
  await page.reload();
  await savedMood.waitFor();
  assert.equal(await page.locator(".xp").innerText(), xp);
  await page.getByRole("heading", { name: /Солнечный берег/ }).waitFor();
  await click("Задачи");
  await click("Готово");
  await reading.waitFor();
  await page.getByLabel("Фильтры задач").click();
  const plans = page.getByRole("combobox", { name: "План", exact: true });
  await plans.click();
  await plans.press("Escape");
  assert.equal(await page.getByRole("listbox").count(), 0);
  await plans.click();
  await page.locator("h1").click();
  assert.equal(await page.getByRole("listbox").count(), 0);
  await plans.press("Enter");
  await plans.press("ArrowDown");
  await plans.press("Enter");
  await page
    .getByText("Читать книгу", { exact: true })
    .waitFor({ state: "detached" });
  await page.reload();
  await click("Задачи");
  assert.equal(await plans.innerText(), "Основы Python");
  await click("Готово");
  await plans.click();
  await page.getByRole("option", { name: "Все планы" }).click();
  await page.getByText("Читать книгу", { exact: true }).waitFor();
  await click("Прогресс");
  assert.equal(await page.getByRole("progressbar").count(), 7);
  await click("История пути");
  assert.equal(await page.getByText(/Читать книгу · .*1 раз/).count(), 1);
  await page
    .getByText(/Завершён план/)
    .first()
    .waitFor();
  await click("Профиль");
  await page
    .locator(".setting")
    .filter({ hasText: "Тёмная тема" })
    .click({ position: { x: 12, y: 22 } });
  await page.locator("main.dark").waitFor();
  await page.getByLabel("Сократить анимации").press("Space");
  await page.locator("main.reduce").waitFor();
  // The switch reflects pending writes before the profile transaction commits.
  await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open("rost-v1");
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const store = db.transaction("data").objectStore("data");
          const profile = store.get("profile");
          store.transaction.oncomplete = () =>
            resolve(typeof profile.result === "string");
          db.close();
        };
      }),
  );
  await page.reload();
  await page.locator("main.dark.reduce canvas").waitFor();
  assert.equal(
    await page
      .locator(".track div")
      .evaluate((el) => getComputedStyle(el).animationName),
    "none",
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const tab of ["Мир", "Задачи", "Прогресс", "Профиль"]) {
    await click(tab);
    if (tab === "Задачи") await click("Открытые");
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page
      .locator(".shell")
      .screenshot({ path: "node_modules/wide" + tab + ".png" });
  }
  await click("Редактор аватара");
  await page.locator("canvas").waitFor();
  await click("Гардероб");
  await category("Все вещи");
  assert.equal(await page.locator(".pieces button").count(), 102);
  assert.ok(
    await page.locator(".pieces button").evaluateAll((buttons) =>
      buttons.every((button) => {
        const name = button.getAttribute("aria-label");
        return name?.trim() && !button.innerText.includes(name);
      }),
    ),
  );
  assert.equal(
    await page
      .locator('.closet input[type="color"],.closet [role=combobox]')
      .count(),
    0,
  );
  for (const [name, count] of Object.entries({
    Футболки: 10,
    Лонгсливы: 5,
    Свитеры: 15,
    Худи: 7,
    Штаны: 15,
    Шорты: 8,
    Шапки: 5,
    Очки: 5,
    Рубашки: 5,
  })) {
    await category(name);
    assert.equal(await page.locator(".pieces button").count(), count + 3);
  }
  await garment("Фланель").click();
  await garment("Фланель", true).waitFor();
  await category("Свитеры");
  await garment("Свитер").click();
  await garment("Свитер", true).waitFor();
  await page
    .locator(".shell")
    .screenshot({ path: "avatar-lab/wardrobe/editor-wide.png" });
  await click("Внешность");
  await page.getByLabel("Следующая категория").click();
  await page
    .locator(".features [aria-pressed=true]")
    .filter({ hasText: "Оттенок кожи" })
    .waitFor();
  await page.getByLabel("Предыдущая категория").click();
  await page.waitForTimeout(700);
  await page
    .locator(".shell")
    .screenshot({ path: "node_modules/editorWide.png" });
  await page.getByRole("button", { name: "Закрыть", exact: true }).click();
  await page.getByLabel("Облегчённый режим").click();
  await page
    .locator("#lite")
    .filter({ hasText: /вид сверху/ })
    .waitFor();
  await click("Мир");
  await page.getByText(/Облегчённый режим ·/).waitFor();
  await page.reload();
  await page.locator(".floorPlan").waitFor();
  assert.equal(await page.locator("canvas").count(), 0);
  await click("Обставить комнату");
  await click("Окно");
  await page.locator(".roomPaint canvas").waitFor();
  await page.getByRole("slider", { name: "По вертикали" }).press("End");
  const sofa = page.locator(".planPiece.sofa");
  await sofa.click();
  await page.locator(".itemMenu").waitFor();
  await sofa.click();
  await page.locator(".itemMenu").waitFor({ state: "detached" });
  const location = await sofa.boundingBox();
  await page.mouse.move(location.x + 12, location.y + 12);
  await page.mouse.down();
  await page.mouse.move(location.x + 26, location.y + 12, { steps: 4 });
  await page.mouse.up();
  assert.ok((await sofa.boundingBox()).x > location.x + 10);
  await click("Отмена");
  await click("Профиль");
  const lite = page.getByLabel("Облегчённый режим");
  await lite.uncheck();
  await lite.check();
  await lite.uncheck();
  await page
    .locator('.setting input[aria-describedby="lite"]:not(:checked)')
    .waitFor();
  await click("Мир");
  await page.locator('canvas[data-motion="idle-wait"]').waitFor();
  await click("Профиль");
  await page.getByLabel("Сократить анимации").uncheck();
  await page.locator("main:not(.reduce)").waitFor();
  await click("Мир");
  await page
    .locator('canvas[data-motion]:not([data-motion="idle-wait"])')
    .waitFor();
  await click("Планы");
  await click("+ Создать план");
  await page.getByLabel("Название плана").fill("Изучить Python");
  await click("Составить по правилам");
  await click("Исправить");
  await click("Скорректировать по правилам");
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
