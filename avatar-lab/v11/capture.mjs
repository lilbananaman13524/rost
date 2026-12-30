import { chromium } from "playwright-core";
import { createServer } from "vite";
const server = await createServer({
  server: { host: "127.0.0.1", port: 4336, hmr: false },
});
await server.listen();
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const p = await b.newPage({
  viewport: { width: 580, height: 1100 },
  deviceScaleFactor: 1.5,
});
p.on("pageerror", console.error);
p.on("console", (m) => {
  if (m.type() === "error") console.error(m.text());
});
const [name, url] = process.argv.slice(2);
await p.goto(url || server.resolvedUrls.local[0]);
const click = (t) => p.getByText(t, { exact: true }).first().click();
await click("Мужской");
const c = p.locator(".stage canvas");
await p.locator("[data-ready=male]").waitFor();
const box = await c.boundingBox();
console.log(box);
const turn = async (n) => {
  await p.mouse.move(box.x + box.width / 2, box.y + 150);
  await p.mouse.down();
  await p.mouse.move(box.x + box.width / 2 + n, box.y + 150);
  await p.mouse.up();
};
const shot = async (n) => {
  await p.waitForTimeout(380);
  await c.screenshot({ path: "avatar-lab/v11/" + name + n + ".png" });
};
await turn(5);
await shot(0);
await turn(-43);
await shot(1);
await turn(43);
await click("Женский");
await p.locator("[data-ready=female]").waitFor();
await shot(2);
for (const [i, s, h] of [
  [3, 19, 0],
  [4, 0, 9],
  [5, 13, 12],
]) {
  for (const [t, j] of [
    ["Оттенок кожи", s],
    ["Цвет волос", h],
  ]) {
    await click(t);
    await p.locator(".variants button").nth(j).click();
  }
  await shot(i);
}
await click("В полный рост");
await shot(6);
await click("Выбрать комнату");
await p.locator("[data-ready=female]").waitFor();
await shot(7);
await b.close();
await server.close();
