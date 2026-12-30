import * as T from "three";
import { ease } from "./behavior";

export function sleepLetters(scene: T.Scene) {
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = 128;
  const ctx = sheet.getContext("2d")!;
  ctx.font = "italic 900 96px Arial";
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.lineWidth = 12;
  ctx.strokeStyle = "#2a3c62";
  ctx.fillStyle = "#fff7cf";
  ctx.strokeText("Z", 61, 98);
  ctx.fillText("Z", 61, 98);
  const map = new T.CanvasTexture(sheet);
  map.colorSpace = T.SRGBColorSpace;
  const group = new T.Group();
  const letters = Array.from(
    { length: 3 },
    () =>
      new T.Sprite(
        new T.SpriteMaterial({
          map,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
        }),
      ),
  );
  group.add(...letters);
  scene.add(group);
  group.visible = false;
  return {
    update(head: T.Object3D | undefined, time: number, amount: number) {
      group.visible = !!head && amount > 0.85;
      if (!group.visible) return;
      head!.getWorldPosition(group.position);
      letters.forEach((glyph, i) => {
        const u = (time / 3 + i / 3) % 1;
        glyph.position.set(0.13 * Math.sin(u * 4), 0.27 + 0.82 * u, 0.07);
        glyph.scale.setScalar(0.21 + 0.21 * u);
        glyph.material.opacity =
          ease(amount, 0.85, 1) * ease(u, 0, 0.15) * (1 - ease(u, 0.72, 1));
      });
    },
    dispose() {
      group.removeFromParent();
      map.dispose();
      letters.forEach((g) => g.material.dispose());
    },
  };
}
