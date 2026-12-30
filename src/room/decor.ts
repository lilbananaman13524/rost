import { z } from "zod";

const percent = z.int().min(0).max(100);
const paper = z.enum(["plain", "stripe", "leaf", "brick", "diamond"]);
export const decorSchema = z.object({
  rear: paper,
  left: paper,
  shape: z.enum(["rectangle", "arch", "oval"]),
  width: z.int().min(100).max(420),
  height: z.int().min(90).max(240),
  horizontal: percent,
  vertical: percent,
});
export type Decor = z.infer<typeof decorSchema>;
export const original: Decor = {
  rear: "plain",
  left: "plain",
  shape: "rectangle",
  width: 225,
  height: 180,
  horizontal: 38,
  vertical: 66,
};
export const styles: Decor[] = [
  { ...original, shape: "arch", left: "leaf", rear: "leaf" },
  {
    ...original,
    shape: "rectangle",
    width: 390,
    height: 205,
    horizontal: 50,
    left: "brick",
    rear: "brick",
  },
  {
    ...original,
    shape: "oval",
    width: 210,
    height: 210,
    left: "diamond",
    rear: "diamond",
  },
];
// Wall, floor, panes, light, upholstery, rug, accents, curtains, view,
// moulding, timber, seating, art, pendant, plant and cushions.
const indices = [
  11, 12, 13, 14, 15, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44,
];
const looks = [
  [0, 0, 1, 1, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [3, 2, 2, 0, 5, 1, 4, 2, 1, 2, 3, 2, 2, 1, 1, 1],
  [1, 1, 0, 2, 1, 2, 2, 3, 2, 1, 2, 1, 1, 2, 2, 0],
];
export function styleLook(look: number[]) {
  const result = [...look];
  indices.forEach((key, i) => (result[key] = looks[look[10]][i]));
  return result;
}
export function windowBounds(d: Decor) {
  const w = d.width / 100,
    h = d.height / 100;
  return {
    w,
    h,
    z: (d.horizontal / 100 - 0.5) * (5.04 - w) + 0.06,
    y: 0.35 + h / 2 + (d.vertical / 100) * (2.58 - h),
  };
}
