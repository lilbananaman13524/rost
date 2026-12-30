import { createServer } from "vite";
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const out = "avatar-lab/wardrobe";
const server = await createServer({
  optimizeDeps: { include: ["three/addons/exporters/GLTFExporter.js"] },
  server: { host: "127.0.0.1", port: 4342, hmr: false },
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
    else if (m.type() === "log") console.log(m.text());
  });
  await page.exposeFunction("saveAsset", (name, data) => {
    if (!/^[a-zA-Z0-9_-]+\.(webp|png|glb|json)$/.test(name)) throw Error(name);
    const dir = name.endsWith(".webp") ? "public/avatars/thumb" : out;
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, name),
      data.startsWith("data:")
        ? Buffer.from(data.split(",")[1], "base64")
        : data,
    );
  });
  await page.goto(server.resolvedUrls.local[0]);
  await page.evaluate(
    async (mode) => (await import("/tools/wardrobe/render.ts")).run(mode),
    process.argv[2] ?? "all",
  );
  if (errors.length) throw Error(errors.join("\n"));
} finally {
  await browser.close();
  await server.close();
}
