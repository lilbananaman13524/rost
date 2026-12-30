import { importJWK } from "jose";
import { seal, random } from "./unlock.mjs";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { preview } from "vite";
import { chromium } from "playwright-core";

const calls = [];
const questionReplies = [
  { questions: [42] },
  [],
  { questions: ["Что хочешь написать?"] },
];
const token = crypto.randomUUID();
const admin = crypto.randomUUID();
process.env.AI_ADMIN_TOKEN = admin;
const provider = createServer(async (req, res) => {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  assert.equal(req.url, "/v1/chat/completions");
  assert.equal(req.headers.authorization, "Bearer " + token);
  const { messages, model } = JSON.parse(raw);
  assert.equal(model, "test");
  const input = JSON.parse(messages[1].content);
  calls.push(input);
  let result;
  if (Array.isArray(input)) {
    assert.deepEqual(Object.keys(input[0]).sort(), [
      "description",
      ...(input[0].steps ? ["steps"] : []),
      "target",
      "title",
      "unit",
    ]);
    result = {
      ratings: input.map((item) => ({
        scale: 3,
        difficulty: 2,
        weights: [0, 0, 80, 20, 0],
        preliminary: false,
      })),
    };
    if (input[0].title === "invalid") result.ratings[0].weights[0] = 10;
    if (input[0].title === "slow")
      await new Promise((resolve) => setTimeout(resolve, 2000));
  } else if (messages[0].content.includes('"summary"')) {
    assert.deepEqual(Object.keys(input).sort(), ["completed", "total"]);
    result = { summary: "Есть результат.", next: "Запланируй отдых." };
  } else if (messages[0].content.includes('"steps"')) {
    result = { steps: ["Составить список", "Проверить итог"] };
  } else if (messages[0].content.includes('"questions"')) {
    assert.ok(messages[0].content.includes('{"questions":[]}'));
    result = questionReplies.shift();
  } else {
    if (input.minutes === 67) {
      assert.deepEqual(input.answers, []);
      assert.deepEqual(input.days, [0, 2, 5]);
      assert.equal(input.sessions, 16);
    } else if (!input.tasks) assert.equal(input.answers[0].answer, "Трекер");
    result = {
      tasks: [
        {
          title: input.tasks ? "Сложить числа" : "Сложить расходы",
          description: "Вывести итог двух покупок",
          stage: "Ввод",
          skill: "Python",
          activity: "Код",
          target: 1,
          unit: "раз",
        },
      ],
    };
  }
  res.end(
    JSON.stringify({
      choices: [{ message: { content: JSON.stringify(result) } }],
    }),
  );
});
provider.listen(0, "127.0.0.1");
await once(provider, "listening");
process.env.AI_BASE_URL = "http://127.0.0.1:" + provider.address().port + "/v1";
process.env.AI_DB = ":memory:";
process.env.AI_ENABLED = "1";
process.env.AI_TOTAL_USD = "1";
process.env.AI_PRICES = '{"test":[1,2]}';
process.env.AI_RETRIES = "0";
process.env.AI_CACHE = "1";
const vectors = process.env.AI_TEST_EMBEDDINGS === "1";
process.env.AI_SHADOW = vectors ? "1" : "0";
process.env.AI_SHADOW_SAMPLE = "100";
process.env.AI_THRESHOLD = "0.95";
process.env.AI_DAY_USD = "1";
process.env.AI_MONTH_USD = "1";
process.env.AI_DAY_REQUESTS = "100";
process.env.AI_RPM = "60";
for (const op of [
  "SCORE",
  "QUESTIONS",
  "PLAN",
  "REVISE",
  "DECOMPOSE",
  "PROGRESS",
]) {
  process.env["AI_" + op + "_ENABLED"] = "1";
  process.env["AI_" + op + "_MODEL"] = "test";
}
process.env.AI_MODEL = "test";
process.env.AI_API_KEY = token;
const server = await preview({
  mode: "ai-test",
  preview: { host: "127.0.0.1", port: 4198, strictPort: true },
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});
page.setDefaultTimeout(12000);
const click = (text) => page.getByText(text, { exact: true }).first().click();
const origin = "http://127.0.0.1:4198";
const api = origin + "/api/v1/ai/";
try {
  assert.deepEqual(await (await fetch(api + "status")).json(), {
    enabled: true,
  });
  const denied = await fetch(api + "metrics", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
  });
  assert.equal(denied.status, 403);
  const jwk = await (await fetch(api + "public-key")).json();
  assert.equal(jwk.d, undefined);
  const key = await importJWK(jwk, "ECDH-ES");
  const plain = await fetch(api + "classify-quest", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ title: "Plaintext", target: 1, unit: "раз" }),
  });
  assert.equal(plain.status, 400);
  const send = async (title, site = origin) =>
    fetch(api + "classify-quest", {
      method: "POST",
      headers: { origin: site, "content-type": "application/json" },
      body: JSON.stringify(
        await seal(
          key,
          "request-classify-quest",
          { reply: random(32), input: { title, target: 1, unit: "раз" } },
          "ECDH-ES",
        ),
      ),
    });
  assert.equal((await send("blocked", "https://example.com")).status, 403);
  assert.equal((await send("")).status, 400);
  assert.equal(calls.length, 0);
  if (vectors) {
    assert.equal((await send("Прочитать 10 страниц книги")).status, 200);
    assert.equal((await send("Прочесть 10 страниц книги")).status, 200);
  }
  const invalid = await send("invalid");
  assert.equal(invalid.status, 502);
  assert.deepEqual(await invalid.json(), { error: "ratings" });
  page.on("request", (request) => {
    if (request.method() === "POST") {
      assert.equal(JSON.parse(request.postData()).split(".").length, 5);
      assert.ok(!request.postData().includes("Пример"));
      assert.ok(!JSON.stringify(request.headers()).includes(token));
    }
  });
  await page.goto(origin);
  await page.locator("canvas").nth(1).waitFor();
  await click("Мужской");
  await page.locator(".stage canvas").waitFor();
  await click("Выбрать комнату");
  await click("Войти в мир");
  await click("Задачи");
  const quick = page.getByLabel("Новая задача", { exact: true });
  await quick.fill("Пример");
  await quick.press("Enter");
  await page
    .locator(".taskRow strong")
    .getByText("+100 XP", { exact: true })
    .waitFor();
  const count = calls.length;
  assert.equal((await send("Пример")).status, 200);
  assert.equal(calls.length, count);
  const example = page.locator(".taskRow").filter({ hasText: "Пример" });
  await example.locator("summary").click();
  await example.getByText("Изменить / перенести").click();
  await page.getByLabel("Описание", { exact: true }).fill("Подготовить отчёт");
  const evaluated = page.waitForResponse(
    (response) => response.url() === api + "classify-quest",
  );
  await click("Оценить с ИИ");
  assert.ok((await evaluated).ok());
  assert.equal((await (await evaluated).json()).split(".").length, 5);
  await page.getByText("Оценить с ИИ", { exact: true }).waitFor();
  assert.equal(calls.at(-1)[0].description, "Подготовить отчёт");
  await page.getByRole("button", { name: "Да", exact: true }).click();
  await page.getByText("Отзыв сохранён").waitFor();
  await page.getByText(/^Сохранить ·/).click();
  await example.getByText("Подготовить отчёт", { exact: true }).waitFor();
  if (!(await example.locator("details").evaluate((el) => el.open)))
    await example.locator("summary").click();
  await example.getByText("Изменить / перенести").click();
  await click("Разбить на шаги с ИИ");
  await page.getByLabel("Подзадача 1", { exact: true }).waitFor();
  assert.equal(
    await page.getByLabel("Подзадача 2", { exact: true }).inputValue(),
    "Проверить итог",
  );
  const auto = page.waitForResponse((r) => r.url() === api + "classify-quest");
  await click("Оценить и сохранить");
  assert.ok((await auto).ok());
  assert.deepEqual(calls.at(-1)[0].steps, [
    { title: "Составить список" },
    { title: "Проверить итог" },
  ]);
  await quick.fill("slow");
  await quick.press("Enter");
  const slow = page.locator(".taskRow").filter({ hasText: "slow" });
  await slow.getByText(/^≈/).waitFor();
  await slow.locator(".check").click();
  await slow.waitFor({ state: "detached" });
  await page.waitForTimeout(2100);
  await click("Готово");
  await slow.getByText("+50 XP", { exact: true }).waitFor();
  await click("Повторы");
  const prior = calls.length;
  const habit = page.waitForResponse((r) => r.url() === api + "classify-quest");
  await quick.fill("Ежедневная разминка");
  await quick.press("Enter");
  assert.ok((await habit).ok());
  await page
    .locator(".taskRow")
    .filter({ hasText: "Ежедневная разминка" })
    .first()
    .getByText("+100 XP", { exact: true })
    .waitFor();
  assert.equal(calls.length, prior + 1);
  await click("Планы");
  await click("+ Создать план");
  await page.getByLabel("Название плана").fill("Python");
  const minutes = page.getByLabel("Минут за занятие");
  await minutes.fill("67");
  for (const day of ["Пн", "Ср", "Сб"])
    await page.getByRole("button", { name: day, exact: true }).first().click();
  const failedQuestions = page.waitForResponse((response) =>
    response.url().endsWith("/api/v1/ai/questions"),
  );
  await click("Составить с ИИ");
  assert.equal((await failedQuestions).status(), 502);
  await page.getByText(/ИИ вернул уточняющие вопросы/).waitFor();
  assert.deepEqual(errors, [
    "Failed to load resource: the server responded with a status of 502 (Bad Gateway)",
  ]);
  errors.length = 0;
  assert.equal(await minutes.inputValue(), "67");
  assert.equal(await page.getByLabel("Название плана").inputValue(), "Python");
  await click("Составить с ИИ");
  await page.getByText("Вывести итог двух покупок", { exact: true }).waitFor();
  await click("Исправить");
  await minutes.fill("45");
  await click("Составить с ИИ");
  await page.getByLabel("Что хочешь написать?").fill("Трекер");
  await click("Составить по ответам");
  await page.getByText("Вывести итог двух покупок", { exact: true }).waitFor();
  await click("Исправить");
  await click("Скорректировать с ИИ");
  await page.getByText("Сложить числа", { exact: true }).waitFor();
  await click("Утвердить план");
  await page.getByText("Пауза", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  await click("Прогресс");
  await click("Получить совет с ИИ");
  await page.getByText("Есть результат. Запланируй отдых.").waitFor();
  const stats = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  stats.on("pageerror", (error) => errors.push(error.message));
  await stats.goto(origin + "/ai-admin");
  await stats.getByLabel("Токен разработчика").fill(admin);
  const report = stats.waitForResponse((r) => r.url() === api + "metrics");
  await stats.getByText("Открыть", { exact: true }).click();
  const data = await (await report).json();
  assert.equal(data.totals.calls, calls.length);
  assert.ok(data.counts.exact > 0);
  assert.equal(data.counts.useful, 1);
  if (vectors) {
    assert.ok(data.counts.match > 0);
    assert.ok(!data.counts["embedding-error"]);
  }
  for (const secret of [token, admin, "Пример", "Python", "Трекер"])
    assert.ok(!JSON.stringify(data).includes(secret));
  await stats.getByText("Скорость и токены").waitFor();
  assert.ok(
    await stats.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await stats.getByText("Выйти").click();
  assert.equal(await stats.getByLabel("Токен разработчика").inputValue(), "");
  assert.deepEqual(errors, []);
  console.log("AI preview and provider contract OK");
} finally {
  console.log((await page.locator("body").innerText()).slice(-600), errors);
  await browser.close();
  server.httpServer.close();
  provider.close();
}
