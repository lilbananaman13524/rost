import { createServer } from "vite";
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const server = await createServer({
  server: { host: "127.0.0.1", port: 4497 },
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0]);
  const images = await page.evaluate(async () => {
    const T = await import("/node_modules/three/build/three.module.js");
    const { Character } = await import("/src/avatars/engine.ts");
    const scene = new T.Scene(),
      camera = new T.OrthographicCamera(-0.335, 0.335, 0.335, -0.335, 0.01, 10);
    camera.position.set(0.9, 0.65, 1.3);
    camera.lookAt(0, 0.15, 0.045);
    const light = new T.DirectionalLight(0xfff1de, 2.4);
    light.position.set(1, 3, 2);
    scene.add(light, new T.HemisphereLight(0xfff9f1, 0xebd2bf, 1.8));
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(240, 240);
    const actor = new Character(scene),
      result = [];
    for (let i = 0; i < 6; i++) {
      await actor.apply(false, { shoes: "shoe" + i });
      renderer.render(scene, camera);
      result.push(
        renderer.domElement.toDataURL("image/webp", 0.96).split(",")[1],
      );
    }
    return result;
  });
  images.forEach((value, i) =>
    writeFileSync(
      "public/avatars/thumb/shoe" + i + ".webp",
      Buffer.from(value, "base64"),
    ),
  );
} finally {
  await browser.close();
  await server.close();
}
