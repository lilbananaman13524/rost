import { drawPaper, drawLandscape } from "./drawing";
import * as T from "three";
import type { Decor } from "./decor";

function map(ctx: CanvasRenderingContext2D) {
  const texture = new T.CanvasTexture(ctx.canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
export function paper(pattern: Decor["rear"], length: number) {
  const c = drawPaper(pattern);
  if (!c) return;
  const texture = map(c);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(length / 0.88, 3.15 / 0.88);
  return texture;
}

export function landscape(...args: Parameters<typeof drawLandscape>) {
  return map(drawLandscape(...args));
}
