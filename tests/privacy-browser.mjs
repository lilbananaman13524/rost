import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright-core";
const password = "former local test password";

const secret = crypto.randomUUID();
process.env.AI_API_KEY = secret;
process.env.OPENROUTER_API_KEY = secret;
process.env.VITE_AI_API_KEY = secret;
process.env.AI_BASE_URL = "";
const server = await createServer({
  server: { host: "127.0.0.1", port: 4297, strictPort: true },
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const url = "http://127.0.0.1:4297";
  assert.equal((await fetch(url + "/.env.local")).status, 403);
  for (const path of [
    "/.rost-private/ai.sqlite",
    "/.rost-private/backups.sqlite",
    "/.rost-private/models/Xenova/multilingual-e5-small/config.json",
  ]) {
    const response = await fetch(url + path);
    assert.ok(
      response.status === 403 ||
        response.status === 404 ||
        response.headers.get("content-type")?.includes("text/html"),
    );
  }
  assert.ok(
    !(await (await fetch(url + "/src/main.tsx")).text()).includes(secret),
  );
  await page.goto(url);

  const ready = async () => {
    await page.getByText("Создай аватара").waitFor();
    assert.equal(await page.locator("input[type=password]:visible").count(), 0);
  };
  await ready();
  const marker = crypto.randomUUID();
  async function seed(legacy) {
    await page.evaluate(
      async ({ marker, password, legacy }) => {
        const { fresh } = await import("/src/model.ts");
        const { derive, random, seal } = await import("/src/privacy.ts");
        const state = fresh();
        state.user = marker;
        const salt = random(16);
        const key = await derive(password, salt);
        const draft = { title: marker };
        const records = legacy
          ? {
              profile: await seal(key, "rost-1-profile", state),
              drafts: await seal(key, "rost-1-drafts", {
                ["draft-" + marker]: draft,
              }),
              salt,
            }
          : { profile: state, ["draft-" + marker]: draft };
        const db = await new Promise((resolve, reject) => {
          const req = indexedDB.open("rost-v1");
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
        const tx = db.transaction("data", "readwrite");
        const store = tx.objectStore("data");
        store.clear();
        for (const [id, value] of Object.entries(records)) store.put(value, id);
        await new Promise((resolve, reject) => {
          tx.oncomplete = resolve;
          tx.onabort = reject;
        });
        db.close();
      },
      { marker, password, legacy },
    );
    await page.reload();
  }
  const inspect = () =>
    page.evaluate(async () => {
      const db = await new Promise((resolve, reject) => {
        const req = indexedDB.open("rost-v1");
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      const tx = db.transaction("data");
      const table = tx.objectStore("data");
      const keys = table.getAllKeys(),
        values = table.getAll();
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onabort = reject;
      });
      db.close();
      return {
        records: Object.fromEntries(
          keys.result.map((key, i) => [key, values.result[i]]),
        ),
        local: { ...localStorage },
        session: { ...sessionStorage },
      };
    });

  for (const legacy of [false, true]) {
    await seed(legacy);
    if (legacy) {
      await page.locator(".vault input").waitFor();
      const before = await inspect();
      await page.locator(".vault input").fill("wrong test password");
      await page.locator(".vault button").click();
      await page.getByRole("alert").waitFor();
      assert.deepEqual((await inspect()).records, before.records);
      await page.locator(".vault input").fill(password);
      await page.locator(".vault button").click();
    }
    await ready();
    const snapshot = await inspect();
    assert.deepEqual(Object.keys(snapshot.records), [
      "device",
      "drafts",
      "profile",
      "salt",
    ]);
    for (const text of [marker, password, secret])
      assert.ok(!JSON.stringify(snapshot).includes(text));
    await page.reload();
    await ready();
    assert.equal(
      await page.evaluate(async (marker) => {
        const { draft, backup, restore } = await import("/src/storage.ts");
        const { file } = await backup();
        const copy = await restore(JSON.parse(file), "");
        return (
          copy.user === marker &&
          (await draft("draft-" + marker)).title === marker
        );
      }, marker),
      true,
    );
  }
  const writer = await page.context().newPage();
  writer.on("pageerror", (error) => errors.push(error.message));
  await writer.goto(url);
  await writer.getByText("Создай аватара").waitFor();
  await writer.evaluate(async () => {
    const { modify } = await import("/src/storage.ts");
    const { task } = await import("/src/model.ts");
    const { scheduleTask, complete } = await import("/src/domain.ts");
    await modify((state) => {
      const quest = scheduleTask(
        state,
        { ...task(), title: "Report" },
        false,
        false,
      );
      complete(state, quest.key, 1);
    });
  });
  assert.deepEqual(
    await page.evaluate(async () => {
      const { backup, restore } = await import("/src/storage.ts");
      const { totals } = await import("/src/domain.ts");
      const { file, code } = await backup();
      const copy = await restore(JSON.parse(file), code);
      return [copy.quests.length, copy.events.length, totals(copy)[6]];
    }),
    [1, 2, 50],
  );
  assert.deepEqual(errors, []);
  console.log(
    "Automatic startup, both migrations, offline keys and backups OK",
  );
} finally {
  await browser.close();
  await server.close();
}
