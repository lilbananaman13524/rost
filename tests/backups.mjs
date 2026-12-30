import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { preview } from "vite";
import { chromium } from "playwright-core";
import { onRequest } from "../functions/api/backup.js";

const db = new DatabaseSync(":memory:");
db.exec(readFileSync("migrations/0001_backups.sql", "utf8"));
const env = {
  BACKUPS: {
    prepare(sql) {
      const statement = db.prepare(sql);
      return { bind: (...args) => ({ first: () => statement.get(...args) }) };
    },
  },
};
const origin = "http://127.0.0.1:4299";
const uploads = [];
let loseResponse = false;
const server = await preview({
  preview: { host: "127.0.0.1", port: 4299, strictPort: true },
  plugins: [
    {
      name: "backup-integration",
      enforce: "pre",
      configurePreviewServer(server) {
        server.middlewares.use("/api/backup", async (req, res) => {
          let body = "";
          for await (const chunk of req) body += chunk;
          const request = new Request(origin + "/api/backup", {
            method: "POST",
            headers: req.headers,
            body,
          });
          const response = await onRequest({ request, env });
          if (JSON.parse(body).action === "save") {
            uploads.push({
              body,
              headers: req.headers,
              status: response.status,
            });
            if (loseResponse) {
              loseResponse = false;
              res.writeHead(503).end();
              return;
            }
          }
          res.writeHead(response.status, Object.fromEntries(response.headers));
          res.end(await response.text());
        });
      },
    },
  ],
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
async function device() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(12000);
  page.on("pageerror", (error) => errors.push(error));
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto(origin);
  await page.getByText("Создай аватара").waitFor();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  return page;
}
const click = (page, text) =>
  page.getByText(text, { exact: true }).first().click();
try {
  const first = await device();
  await click(first, "Мужской");
  await click(first, "Выбрать комнату");
  await click(first, "Войти в мир");
  await click(first, "Профиль");
  await click(first, "Показать код восстановления");
  assert.ok(await first.getByRole("switch", { name: "Автокопии" }).isChecked());
  const code = await first.locator(".backups input[readonly]").inputValue();
  assert.equal(code.length, 43);
  const idle = first.locator(".backups [role=status]:empty");
  await first.getByText(/Последняя отправка/).waitFor();
  await idle.waitFor({ state: "attached" });
  assert.equal(uploads.length, 1);
  assert.equal(uploads[0].status, 200);
  assert.ok(!JSON.stringify(uploads).includes(code));
  await first.context().setOffline(true);
  await first.getByLabel("Тёмная тема").check();
  await first.getByText("Ожидает подключения").waitFor();
  await click(first, "Задачи");
  const task = first.getByLabel("Новая задача", { exact: true });
  await task.fill("Прогулка без сети");
  await task.press("Enter");
  await first.getByLabel("Выполнить", { exact: true }).first().click();
  await first
    .getByRole("status")
    .filter({ hasText: /Выполнено.*XP/ })
    .waitFor();
  await click(first, "Планы");
  await click(first, "+ Создать план");
  await first.getByLabel("Название плана").fill("Изучить Python");
  await click(first, "Составить по правилам");
  await click(first, "Утвердить план");
  await first.getByText("Пауза", { exact: true }).waitFor();
  await first.reload();
  await click(first, "Профиль");
  await first.getByText("Ожидает подключения").waitFor();
  assert.equal(uploads.length, 1);
  loseResponse = true;
  await first.context().setOffline(false);
  await first.getByText(/Ошибка отправки/).waitFor();
  await first.getByLabel("Звуки наград").uncheck();
  await idle.waitFor({ state: "attached" });
  assert.equal(uploads.length, 4);
  assert.equal(JSON.parse(uploads[1].body).id, JSON.parse(uploads[2].body).id);
  await first.getByLabel("Сократить анимации").check();
  await idle.waitFor({ state: "detached" });
  await idle.waitFor({ state: "attached" });
  assert.equal(db.prepare("SELECT count(*) AS n FROM copies").get().n, 3);
  const stale = await onRequest({
    env,
    request: new Request(origin + "/api/backup", {
      method: "POST",
      headers: uploads[0].headers,
      body: uploads[0].body,
    }),
  });
  assert.equal(stale.status, 409);
  const second = await device();
  await click(second, "Восстановить из облака");
  await second.getByLabel("Код восстановления").fill(code);
  await click(second, "Загрузить последнюю копию");
  await click(second, "Профиль");
  assert.ok(await second.getByLabel("Тёмная тема").isChecked());
  assert.ok(!(await second.getByLabel("Звуки наград").isChecked()));
  assert.ok(await second.getByLabel("Сократить анимации").isChecked());
  await click(second, "Задачи");
  await click(second, "Готово");
  await second
    .locator(".taskRow")
    .filter({ hasText: "Прогулка без сети" })
    .getByText(/\+[1-9]\d* XP/)
    .first()
    .waitFor();
  await click(second, "Планы");
  await second.getByText("Изучить Python", { exact: true }).first().waitFor();
  assert.ok(!JSON.stringify(uploads).includes("Прогулка без сети"));
  await click(second, "Профиль");
  const toggle = second.getByRole("switch", { name: "Автокопии" });
  await toggle.click();
  await second.getByText("Восстановить из облака").waitFor();
  await second.reload();
  await click(second, "Профиль");
  assert.ok(!(await toggle.isChecked()));
  await toggle.click();
  await second.locator(".backups input[readonly]").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Offline restart, lost acknowledgement, history, conflict and recovery OK",
  );
} finally {
  await browser.close();
  server.httpServer.close();
  db.close();
}
