import * as T from "three";
import { library } from "../../src/avatars/library";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { studio } from "../../src/avatars/render";
import { Character } from "../../src/avatars/engine";
import {
  slots,
  pieces,
  type Outfit,
  type Piece,
} from "../../src/wardrobe/catalog";
declare function saveAsset(name: string, data: string): Promise<void>;
const scene = new T.Scene(),
  group = new T.Group(),
  actor = new Character(group);
scene.add(group);
const renderer = new T.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.setClearColor(0xfaf3e7);
studio(renderer, scene);
const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
function frame(w: number, h: number, y: number, height: number, angle = 0) {
  if (renderer.domElement.width !== w || renderer.domElement.height !== h)
    renderer.setSize(w, h);
  cam.top = height / 2;
  cam.bottom = -cam.top;
  cam.right = (cam.top * w) / h;
  cam.left = -cam.right;
  cam.position.set(Math.sin(angle) * 6, y + 0.37, Math.cos(angle) * 6);
  cam.lookAt(0, y, 0);
  cam.updateProjectionMatrix();
  renderer.render(scene, cam);
  return renderer.domElement;
}
const legs = [new T.Group(), new T.Group()],
  arms = [new T.Group(), new T.Group()];
const poses = [
  "idle",
  "stride",
  "sit",
  "read",
  "wave",
  "stretch",
  "draw",
  "work",
];
function pose(n: number) {
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    legs[i].rotation.x = [0, s * 0.5, -1.45, 0, 0, 0, -1.45, -1.45][n];
    arms[i].rotation.x = [
      0,
      -s * 0.5,
      1.12,
      1.35,
      0,
      2,
      1.12 + 0.35 * s,
      1.12 + 0.14 * s,
    ][n];
    arms[i].rotation.z = s * (n === 4 ? 1.9 + 0.3 * s : n === 0 ? 0 : 0.19);
  }
  actor.pose(n ? 0.13 : 0, 0, legs, arms, [2, 6, 7].includes(n));
  group.updateMatrixWorld(true);
}
const select = (items: Piece[]): Outfit =>
  Object.fromEntries(items.map((p) => [p.slot, { id: p.id, color: p.color }]));
function meshes() {
  const list: T.SkinnedMesh[] = [];
  group.traverse((o) => {
    if (o instanceof T.SkinnedMesh && o.userData.wardrobe) list.push(o);
  });
  return list;
}
async function exportItem(piece: Piece, female: boolean) {
  await actor.apply(female, { outfit: select([piece]) });
  pose(0);
  const [mesh] = meshes(),
    hidden: T.Mesh[] = [];
  group.traverse((o) => {
    if (o instanceof T.Mesh && o.visible && o !== mesh) {
      hidden.push(o);
      o.visible = false;
    }
  });
  if (!female) {
    const index = mesh.geometry.index!;
    if (piece.template === "shorts") {
      const pos = mesh.geometry.getAttribute("position"),
        keep = [];
      for (let i = 0; i < index.count; i += 3) {
        const a = index.getX(i),
          b = index.getX(i + 1),
          c = index.getX(i + 2);
        if (
          Math.min(pos.getY(a), pos.getY(b), pos.getY(c)) >=
            piece.hem - 0.005 &&
          Math.max(pos.getY(a), pos.getY(b), pos.getY(c)) > piece.hem - 0.005
        )
          keep.push(a, b, c);
      }
      mesh.geometry.setIndex(keep);
    }
    const [y, height] = {
      top: [1.2, 0.98],
      bottom: piece.template === "shorts" ? [0.722, 0.72] : [0.52, 1.02],
      eyewear: [1.82, 0.505],
      hat: [2.097, 0.76],
    }[piece.slot];
    const canvas = frame(
      192,
      192,
      y,
      height,
      piece.slot === "eyewear" ? 0.08 : 0.235,
    );
    await saveAsset(
      "wear-" + piece.id + ".webp",
      canvas.toDataURL("image/webp", 0.95),
    );
    mesh.geometry.setIndex(index);
  }
  const raw = (await new GLTFExporter().parseAsync(group, {
    binary: true,
    onlyVisible: true,
  })) as ArrayBuffer;
  const roundtrip = await new GLTFLoader().parseAsync(raw, "");
  const check = roundtrip.scene.getObjectByName(mesh.name);
  if (!(check instanceof T.SkinnedMesh) || check.skeleton.bones.length !== 20)
    throw Error("Bad GLB " + piece.id);
  const data = await new Promise<string>((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.readAsDataURL(new Blob([raw]));
  });
  await saveAsset((female ? "Lina-" : "Mika-") + piece.id + ".glb", data);
  hidden.forEach((o) => (o.visible = true));
}
function sheet(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext("2d")!;
}
async function review() {
  for (const [slot, items] of groups.entries()) {
    const cols = 5,
      w = 216,
      h = 246;
    const c = sheet(cols * w, Math.ceil(items.length / cols) * h);
    c.fillStyle = "#faf3e7";
    c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    for (const [i, p] of items.entries()) {
      await actor.apply(false, { outfit: select([p]) });
      pose(0);
      const [y, height] = {
        top: [1.18, 1.012],
        bottom: [0.52, 1.02],
        eyewear: [1.821, 0.484],
        hat: [2.08, 0.786],
      }[p.slot];
      const x = (i % cols) * w,
        dy = Math.floor(i / cols) * h;
      c.drawImage(
        frame(w, h - 24, y, height, p.slot === "eyewear" ? 0.05 : 0.17),
        x,
        dy,
      );
      c.fillStyle = "#3b2e25";
      c.font = "15px Arial";
      c.fillText(p.title, x + 9, dy + h - 7);
    }
    await saveAsset("review-" + slots[slot] + ".png", c.canvas.toDataURL());
  }
}
async function looks() {
  for (let page = 0; page * 10 < outfits.length; page++) {
    const c = sheet(1200, 1200);
    c.fillStyle = "#faf3e7";
    c.fillRect(0, 0, 1200, 1200);
    for (const [j, outfit] of outfits
      .slice(page * 10, page * 10 + 10)
      .entries()) {
      const n = page * 10 + j;
      for (const female of [false, true]) {
        await actor.apply(female, {
          outfit,
          body: "body" + (female ? 9 - (n % 10) : n % 10),
          hair: "hair" + (n % 20),
          skin: library.skin.items[n % 20].id,
        });
        pose(female ? 1 : 0);
        const x = (j % 5) * 240,
          y = Math.floor(j / 5) * 600 + (female ? 300 : 0);
        c.drawImage(
          frame(
            240,
            300,
            1.12 + actor.heightDelta / 2,
            2.52 + actor.heightDelta,
            female ? -0.39 : 0.13,
          ),
          x,
          y,
        );
      }
    }
    await saveAsset("looks-" + page + ".png", c.canvas.toDataURL());
  }
}
const groups = slots.map((slot) => pieces.filter((p) => p.slot === slot));
if (groups.some((group) => group.length === 0))
  throw Error("Missing wardrobe slot");
function buildOutfits(groups: Piece[][]) {
  return Array.from(
    { length: Math.max(...groups.map((g) => g.length)) },
    (_, i) => select(groups.map((g) => g[i % g.length])),
  );
}
const outfits = buildOutfits(groups);
async function preview() {
  const c = sheet(1200, 1100);
  for (let i = 0; i < 8; i++) {
    await actor.apply(i >= 4, {
      outfit: select(
        groups.map((g) => {
          const original = g.filter((p) => pieces.indexOf(p) < 8);
          return original[i % original.length];
        }),
      ),
      hair: "hair" + (i >= 4 ? 10 : 0),
    });
    pose(0);
    c.drawImage(
      frame(300, 550, 1.12, 2.38, i % 2 ? 0.32 : -0.11),
      (i % 4) * 300,
      Math.floor(i / 4) * 550,
    );
  }
  await saveAsset("references.png", c.canvas.toDataURL());
}
export async function run(mode: string) {
  try {
    if (new Set(pieces.map((p) => p.id)).size !== pieces.length)
      throw Error("Duplicate item ID");
    for (const p of pieces) {
      if (!/^[a-z][a-z0-9-]*$/.test(p.id) || !/^#[a-f0-9]{6}$/i.test(p.color))
        throw Error("Invalid piece " + p.id);
    }
    if (mode === "editions") {
      for (const female of [false, true])
        for (const piece of pieces)
          if (piece.unlock) await exportItem(piece, female);
      await validate(true);
      return;
    }
    if (mode !== "preview" && mode !== "qa") {
      await saveAsset(
        "manifest.json",
        JSON.stringify(
          pieces.map((p) => ({
            ...p,
            thumbnail: "/avatars/thumb/wear-" + p.id + ".webp",
            exports: ["Mika-" + p.id + ".glb", "Lina-" + p.id + ".glb"],
          })),
          null,
          2,
        ),
      );
      for (const female of [false, true])
        for (const p of pieces) await exportItem(p, female);
      console.log("GLB round trips complete");
    }
    await review();
    await looks();
    await preview();
    await actor.apply(true, { body: "body7", outfit: outfits[3] });
    pose(0);
    await saveAsset(
      "detail.png",
      frame(600, 540, 1.08, 0.7, 0.095).toDataURL(),
    );
    const mixed = sheet(1200, 820);
    for (let i = 0; i < 12; i++) {
      const j = i % 6;
      await actor.apply(i >= 6, {
        outfit: select([pieces[j]]),
        body: i < 6 ? "body3" : "body2",
      });
      pose(0);
      mixed.drawImage(
        frame(200, 410, 1.05, 2.4, -0.23),
        j * 200,
        i >= 6 ? 410 : 0,
      );
    }
    await saveAsset("mixed.png", mixed.canvas.toDataURL());
    if (mode === "qa" || mode === "all") await validate();
  } finally {
    actor.dispose();
    renderer.dispose();
  }
}
async function validate(editionOnly = false) {
  const groups = slots.map((slot) =>
    pieces.filter((p) => p.slot === slot && (!editionOnly || p.unlock)),
  );
  const outfits = buildOutfits(groups);
  const results = {
    items: pieces.length,
    outfits,
    uniqueShapes: 0,
    poses,
    frames: 0,
    hairFits: 0,
    vertices: 0,
    maxDraws: 0,
    maxTriangles: 0,
    elapsedMs: 0,
    benchmarks: [] as object[],
  };
  const shapes = new Map<string, string>();
  // Compare neutral meshes before varying facial dimensions or body proportions.
  for (const piece of pieces) {
    await actor.apply(false, { outfit: select([piece]) });
    const [mesh] = meshes();
    const position = mesh.geometry.getAttribute("position");
    let hash = 2166136261;
    for (const value of position.array)
      hash = Math.imul(hash ^ Math.round(value * 100000), 16777619);
    const key = position.count + "-" + hash;
    if (shapes.has(key))
      throw Error("Duplicate geometry " + piece.id + " / " + shapes.get(key));
    shapes.set(key, piece.id);
  }
  const start = performance.now();
  const point = new T.Vector3();
  for (const female of [false, true]) {
    // Recoloring must not replace the geometry, material, or skeleton.
    await actor.apply(female, { outfit: outfits[0] });
    const shirt = meshes().find((o) => o.userData.wardrobe === "top")!;
    const before = shirt.geometry.getAttribute("color").getX(0);
    await actor.apply(female, {
      outfit: {
        ...outfits[0],
        top: {
          ...outfits[0].top!,
          color: before === 0 ? "#ff00ff" : "#0000ff",
        },
      },
    });
    if (
      !meshes().includes(shirt) ||
      shirt.geometry.getAttribute("color").getX(0) === before
    )
      throw Error("Color invalidation");
    for (const [hatIndex, hat] of groups[2].entries()) {
      const hairSheet = sheet(5 * 212, 4 * 228);
      for (let i = 0; i < 20; i++) {
        const hair = "hair" + i;
        await actor.apply(female, {
          hair,
          face: "face" + (i % 10),
          outfit: select([hat, groups[3][(i + hatIndex) % groups[3].length]]),
        });
        pose(0);
        hairSheet.drawImage(
          frame(212, 228, 1.906, 0.756, i % 2 ? 0.58 : -0.32),
          (i % 5) * 212,
          Math.floor(i / 5) * 228,
        );

        group.traverse((o) => {
          if (
            o instanceof T.SkinnedMesh &&
            o.visible &&
            ["locks", "hair"].includes(o.userData.slot)
          ) {
            const pos = o.geometry.getAttribute("position");
            for (let j = 0; j < pos.count; j++)
              if (
                pos.getY(j) >
                1.937 + (hat.slot === "hat" ? hat.rise * 0.76 : 0)
              )
                throw Error("Hair above crown " + hair);
          }
        });
        results.hairFits++;
      }
      await saveAsset(
        (female ? "Lina" : "Mika") + "-hair-" + hat.id + ".png",
        hairSheet.canvas.toDataURL(),
      );
    }
    for (let body = 0; body < 10; body++) {
      const rows = 8;
      const c = sheet(8 * 192, rows * 288);
      for (const [row, outfit] of outfits.entries()) {
        await actor.apply(female, {
          outfit,
          body: "body" + body,
          hair: "hair" + ((body + row + (female ? 10 : 0)) % 20),
          skin: library.skin.items[(body + row) % library.skin.items.length].id,
          dye: library.dye.items[(body + row) % library.dye.items.length].id,
          eyes: library.eyes.items[(body + row) % library.eyes.items.length].id,
          face: "face" + body,
          nose: "nose" + (body % 5),
        });
        const parts = meshes();

        if (row % rows === 0)
          c.clearRect(0, 0, c.canvas.width, c.canvas.height);
        if (parts.length !== groups.length) throw Error("Missing garment");
        for (const mesh of parts) {
          const g = mesh.geometry,
            w = g.getAttribute("skinWeight"),
            idx = g.getAttribute("skinIndex");
          for (const attribute of ["position", "normal", "color"]) {
            const values = g.getAttribute(attribute);
            if (
              values.count !== w.count ||
              !values.array.every(Number.isFinite)
            )
              throw Error("Bad " + attribute + " " + mesh.name);
          }
          if (
            !g.index ||
            g.index.count % 3 ||
            g.index.array.some((index) => index >= w.count)
          )
            throw Error("Bad topology " + mesh.name);
          if (
            mesh.skeleton !== parts[0].skeleton ||
            !(mesh.material instanceof T.MeshStandardMaterial) ||
            mesh.material.roughness < 0.5
          )
            throw Error("Rig or fabric mismatch");
          for (let i = 0; i < w.count; i++) {
            let sum = 0;
            for (let j = 0; j < 4; j++) {
              const weight = w.getComponent(i, j);
              if (weight < 0 || idx.getComponent(i, j) >= 20)
                throw Error("Bad joint");
              sum += weight;
            }
            if (Math.abs(sum - 1) > 1e-5) throw Error("Unnormalized skin");
          }
        }
        for (const [i, name] of poses.entries()) {
          pose(i);
          const renderPose =
            !editionOnly || i === body % poses.length || body === 0;
          if (renderPose) {
            const view = frame(
              192,
              288,
              1.12 + actor.heightDelta / 2,
              2.52 + actor.heightDelta,
              [0, 0.77, 1.32, -0.56, 0, Math.PI, 0.27, -1.7][i],
            );
            c.drawImage(view, i * 192, (row % rows) * 288);
            results.frames++;
            results.maxDraws = Math.max(
              results.maxDraws,
              renderer.info.render.calls,
            );
            results.maxTriangles = Math.max(
              results.maxTriangles,
              renderer.info.render.triangles,
            );
          }
          for (const mesh of parts) {
            const count = mesh.geometry.getAttribute("position").count;
            for (let v = 0; v < count; v++) {
              mesh.getVertexPosition(v, point);
              if (!(point.lengthSq() < 9))
                throw Error(mesh.name + " " + name + " " + body);
            }
            results.vertices += count;
          }
        }
        if (
          (!editionOnly || body === 0) &&
          ((row + 1) % rows === 0 || row === outfits.length - 1)
        ) {
          const key =
            (female ? "Lina" : "Mika") +
            "-" +
            body +
            "-set" +
            Math.floor(row / rows);
          await saveAsset(
            (editionOnly ? "editions-" : "") + key + ".png",
            c.canvas.toDataURL("image/png"),
          );
        }
      }
      const key = (female ? "Lina" : "Mika") + "-" + body;
      console.log(key, results.frames);
    }
  }
  results.uniqueShapes = shapes.size;
  if (shapes.size !== pieces.length)
    throw Error("Incomplete geometry coverage");
  for (const outfit of [{}, outfits.at(-1)!]) {
    await actor.apply(true, { outfit });
    pose(0);
    frame(390, 400, 1.1, 2.6);
    const gl = renderer.getContext(),
      pixel = new Uint8Array(4),
      times = [];
    for (let i = 0; i < 24; i++) {
      const t = performance.now();
      pose(i % 8);
      renderer.render(scene, cam);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      times.push(performance.now() - t);
    }
    times.sort((a, b) => a - b);
    results.benchmarks.push({
      outfit,
      medianMs: times[12],
      draws: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
    });
  }
  const gl = renderer.getContext();
  if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR)
    throw Error("WebGL error");
  results.elapsedMs = performance.now() - start;
  await saveAsset(
    editionOnly ? "qa-editions.json" : "qa.json",
    JSON.stringify(results, null, 2),
  );
  console.log(JSON.stringify({ ...results, outfits: outfits.length }));
}
