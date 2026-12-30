import { createServer } from "vite";
import { chromium } from "playwright-core";
import { writeFile } from "node:fs/promises";
const server = await createServer({
  plugins: [
    {
      name: "extract-room-models",
      enforce: "pre",
      transform(code, id) {
        if (!id.endsWith("/Scene.tsx")) return;
        return code
          .replace("function build(", "export function build(")
          .replace(
            "const stopDrag = controls",
            `
      if(pending!==undefined)cancelAnimationFrame(pending);
      orbit.dispose();
      renderer.dispose();
      chair.removeFromParent();
      for(const [key,item] of items)if(key.startsWith("desk.")&&key!=="desk.drawers"&&key!=="desk.backrest")item.removeFromParent();
      return {...groups,chair};
      const stopDrag = controls`,
          );
      },
    },
  ],
  server: { host: "127.0.0.1", port: 4224, strictPort: true },
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:4224");
  const data = await page.evaluate(async () => {
    const { library, catalog } = await import("/src/room/assets.ts");
    const T = await import("/node_modules/.vite/deps/three.js");
    const { build } = await import("/src/Scene.tsx");
    const { fresh } = await import("/src/model.ts");
    const { furniture, lookIndex } = await import("/src/room/items.ts");
    const { styleLook } = await import("/src/room/decor.ts");
    const rows = [0, 1, 2].map((variant) => {
      const s = fresh();
      s.look = styleLook(s.look);
      for (const index of Object.values(lookIndex)) s.look[index] = variant;
      s.roomVariants = { desk: variant, chair: variant, bed: variant };
      return build(
        document.createElement("div"),
        { s, controls: { camera: { current: {} } } },
        () => {
          throw Error("WebGL context lost");
        },
        { current: null },
      );
    });
    const count = catalog.length + furniture.length;
    const lib = library();
    const renderer = new T.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(128, 128);
    const canvas = document.createElement("canvas");
    canvas.width = 128 * 9;
    canvas.height = 128 * Math.ceil(count / 3);
    const ctx = canvas.getContext("2d");
    const scene = new T.Scene(),
      camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 100);
    scene.add(new T.HemisphereLight(0xfffaf3, 0xffded0, 1.9));
    const light = new T.DirectionalLight(0xfff5e1, 2.1);
    light.position.set(-4, 7, 5);
    scene.add(light);
    for (let i = 0; i < count; i++)
      for (let variant = 0; variant < 3; variant++) {
        const o =
          i < catalog.length
            ? lib.create(catalog[i], { variant })
            : rows[variant][furniture[i - catalog.length]];
        o.position.set(0, 0, 0);
        scene.add(o);
        const bounds = new T.Box3().setFromObject(o, true),
          center = bounds.getCenter(new T.Vector3());
        camera.position.set(3.2, 3.8, 7).add(center);
        camera.lookAt(center);
        camera.updateMatrixWorld();
        const projected = new T.Box3();
        o.traverse((m) => {
          if (m.isMesh) {
            const p = m.geometry.attributes.position;
            const v = new T.Vector3();
            for (let j = 0; j < p.count; j++)
              projected.expandByPoint(
                v
                  .fromBufferAttribute(p, j)
                  .applyMatrix4(m.matrixWorld)
                  .applyMatrix4(camera.matrixWorldInverse),
              );
          }
        });
        camera.zoom =
          0.84 /
          Math.max(
            ...[projected.min, projected.max].flatMap((p) => [
              Math.abs(p.x),
              Math.abs(p.y),
            ]),
          );
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
        ctx.drawImage(
          renderer.domElement,
          ((i % 3) * 3 + variant) * 128,
          Math.floor(i / 3) * 128,
        );
        scene.remove(o);
      }
    renderer.dispose();
    lib.dispose();
    return canvas.toDataURL("image/webp", 0.92);
  });
  await writeFile(
    "src/room/previews.webp",
    Buffer.from(data.split(",")[1], "base64"),
  );
} finally {
  await browser.close();
  await server.close();
}
