import { chromium } from "playwright-core";
import { createServer } from "vite";
import { writeFileSync } from "node:fs";
const root = "avatar-lab/v8/";
const server = await createServer({
  server: { host: "127.0.0.1", port: 4332, hmr: false },
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage();
  await p.goto(server.resolvedUrls.local[0] + "avatar-lab/v8/review.html");
  await p.waitForFunction(() => window.make);
  const url = await p.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 900;
    c.height = 600;
    const g = c.getContext("2d");
    for (const [i, h] of [10, 11, 0, 1, 2, 6].entries()) {
      const img = new Image();
      img.src = await make(
        true,
        i > 2 ? "face" : "dye",
        {
          hair: "hair" + h,
          dye: "e789a5",
          skin: "e9a47b",
          blink: i > 2 ? 1 : 0,
          eyes: "eyes" + i,
          lips: "lips" + i,
          smile: true,
        },
        i > 2 ? 0 : 145,
      );
      await img.decode();
      g.drawImage(img, (i % 3) * 300, Math.floor(i / 3) * 300);
    }
    return c.toDataURL();
  });
  writeFileSync(root + "Blink.png", Buffer.from(url.split(",")[1], "base64"));
} finally {
  await browser.close();
  await server.close();
}



