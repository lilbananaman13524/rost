import { chromium } from "playwright-core";
import { createServer } from "vite";
import {
  writeFileSync as write,
  mkdirSync,
  copyFileSync,
  readdirSync,
} from "node:fs";
const root = "avatar-lab/v9/",
  dir = root + "proofs/";
mkdirSync(dir, { recursive: true });
for (const f of readdirSync("avatar-lab/v8/proofs"))
  if (f.endsWith(".webp")) copyFileSync("avatar-lab/v8/proofs/" + f, dir + f);
const s = await createServer({
  server: { host: "127.0.0.1", port: 4335, hmr: false },
});
await s.listen();
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage();
  p.on("pageerror", console.error);
  await p.goto(s.resolvedUrls.local[0] + root + "review.html");
  await p.waitForFunction(() => window.make);
  write(
    dir + "library.json",
    JSON.stringify(await p.evaluate(() => window.library)),
  );
  for (const mode of ["Profiles", "Motion", "Side"]) {
    const result = await p.evaluate(async (mode) => {
      const c = document.createElement("canvas"),
        g = c.getContext("2d");
      c.width = 1000;
      c.height = 1230;
      g.fillStyle = "#e3ebe5";
      g.fillRect(0, 0, c.width, c.height);
      const frames = {};
      for (const f of [false, true]) {
        const y = f ? 610 : 0;
        g.fillStyle = "#173e36";
        g.font = "600 25px system-ui";
        g.fillText(
          (f ? "Лина" : "Мика") +
            "   /   " +
            { Profiles: "Телосложение", Motion: "Движение", Side: "Профиль" }[
              mode
            ],
          28,
          y + 43,
        );
        for (const [i, { id }] of library.body.items.entries()) {
          const m = mode === "Motion",
            img = new Image();
          img.src = await make(
            f,
            "full",
            {
              body: id,
              walk: m && i % 2 === 0,
              sit: m && i % 2 === 1,
              ...(m
                ? {
                    hair: "hair" + (i + (f ? 10 : 0)),
                    iris: "529663",
                    face: "face" + i,
                    smile: true,
                  }
                : {}),
            },
            mode === "Profiles" ? 6 : m ? 45 : 90,
          );
          await img.decode();
          frames[(f ? "f" : "m") + "-" + id] = img.src;
          const x = (i % 5) * 200,
            top = y + 60 + Math.floor(i / 5) * 270;
          g.drawImage(img, x + (m ? 1 : 30), top, m ? 198 : 141, 264);
          g.fillStyle = "#487069";
          g.font = "600 18px system-ui";
          g.fillText(String(i + 1).padStart(2, "0"), x + 10, top + 45);
        }
      }
      return { frames, sheet: c.toDataURL() };
    }, mode);
    for (const [name, url] of Object.entries(result.frames))
      if (mode === "Profiles")
        write(
          "public/avatars/thumb/" + name + ".webp",
          Buffer.from(url.split(",")[1], "base64"),
        );
    write(
      root + mode + ".png",
      Buffer.from(result.sheet.split(",")[1], "base64"),
    );
    console.log(mode);
  }
} finally {
  await b.close();
  await s.close();
}
