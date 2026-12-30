import { createServer } from "vite";
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const server = await createServer({
  server: { host: "127.0.0.1", port: 4330, hmr: false },
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage();
  p.on("pageerror", console.error);
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  await p.goto(server.resolvedUrls.local[0] + "avatar-lab/v11/review.html");
  await p.waitForFunction(() => window.make);
  const library = await p.evaluate(() => window.library);
  const dir = "avatar-lab/v11/proofs/";
  mkdirSync(dir, { recursive: true });
  writeFileSync(dir + "library.json", JSON.stringify(library));
  for (const f of [false, true])
    for (const k of [
      "hair",
      "face",
      "eyes",
      "nose",
      "brows",
      "lips",
      "dye",
      "skin",
      "iris",
    ]) {
      if (process.argv.length > 2 && !process.argv.slice(2).includes(k))
        continue;
      const items = library[k].items,
        urls = [];
      for (const [i, o] of items.entries()) {
        const a = { [k]: o.id };
        if (k === "face" || k === "brows") a.hair = "hair8";
        if (k === "dye") a.hair = "hair0";
        const url = await p.evaluate(
          (args) => window.make(...args),
          [
            f,
            k,
            a,
            k === "hair" && [9, 14, 18, 15].includes(i) ? 68 : undefined,
          ],
        );
        urls.push(url);
        const name = (f ? "f" : "m") + "-" + o.id + ".webp";
        writeFileSync(
          (o.color ? dir : "public/avatars/thumb/") + name,
          Buffer.from(url.split(",")[1], "base64"),
        );
      }
      const sheet = await p.evaluate(async (urls) => {
        const c = document.createElement("canvas");
        c.width = 800;
        c.height = Math.ceil(urls.length / 5) * 160;
        const g = c.getContext("2d");
        for (const [i, u] of urls.entries()) {
          const img = new Image();
          img.src = u;
          await img.decode();
          g.drawImage(img, (i % 5) * 160, Math.floor(i / 5) * 160, 160, 160);
        }
        return c.toDataURL();
      }, urls);
      writeFileSync(
        dir + (f ? "f" : "m") + k + ".png",
        Buffer.from(sheet.split(",")[1], "base64"),
      );
      console.log(f, k);
    }
} finally {
  await browser.close();
  await server.close();
}
