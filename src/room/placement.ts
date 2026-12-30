import { z } from "zod";
import { designKey, itemKey, type ItemKey, type Asset } from "./items";
import { pose, layoutFor, preset, floorSlots } from "./layout";
import type { State } from "../model";

export const surfaces = {
  desk: "Стол",
  shelf: "Полка",
  cabinet: "Тумбочка",
  wall: "Стена",
};
const spot = z.object({
  surface: z.enum(["desk", "shelf", "cabinet", "wall"]),
  x: z.number().min(-3.4).max(3.4),
  z: z.number().min(-3).max(3),
  turn: z.int().min(0).max(3),
});
export type Spot = z.infer<typeof spot>;
export type Surface = Spot["surface"];
export const cabinetKey = "extra.drawers";
export const kitSchema = z.object({
  hidden: z.array(designKey).optional(),
  cabinet: pose.optional(),
  floor: z.partialRecord(z.enum(floorSlots), pose).optional(),
  spots: z.partialRecord(itemKey, spot).optional(),
  materials: z
    .partialRecord(designKey, z.enum(["matte", "satin", "metal"]))
    .optional(),
});
export type Kit = z.infer<typeof kitSchema>;
export const extras = [
  "mug",
  "succulent",
  "books",
  "vase",
  "radio",
  "bear",
  "cactus",
  "lantern",
  "photo",
  "clock",
  "deskLamp",
  "diary",
  "pencils",
  "stack",
  "bouquet",
] as const;
// Stock accessories replaced by progression remain independent once repositioned.
const replaceable = new Set<ItemKey>([
  "rear.radio",
  "rear.lantern",
  "rear.rocket",
  "rear.stack",
  "rear.clock",
]);
export type Placed = Partial<Record<ItemKey, Spot>>;
export function assetOf(key: ItemKey) {
  return key.split(".")[1] as Asset;
}
export function defaults(s: State): Placed {
  const at = (surface: Surface, x: number, z = 0): Spot => ({
    surface,
    x,
    z,
    turn: 0,
  });
  const list: Placed = {
    "desk.mug": at("desk", -0.793, 0.258),
    "desk.mouse": at("desk", 0.455, 0.314),
    "desk.pencils": at("desk", -0.883, -0.236),
    "desk.speaker": at("desk", -0.596, -0.267),
    "desk.succulent": at("desk", 0.825, 0.187),
    "desk.diary": at("desk", -0.65, -0.016),
    "desk.deskLamp": at("desk", 0.817, -0.275),
    "rear.books": at("shelf", s.slots.award ? -1.35 : -1.49),
    "rear.cactus": at("shelf", s.slots.award ? -0.88 : -1.002),
    "rear.vase": at("shelf", 1.56),
  };
  if (!s.slots[4]) {
    list["rear.radio"] = at("shelf", -0.427);
    if (s.look[42] !== 3 && s.slots.award)
      list["rear.lantern"] = at("shelf", -0.048);
  }
  if (!s.slots.award) list["rear.rocket"] = at("shelf", 0.431);
  if (!s.slots[3] && !s.slots.award && s.look[42] !== 3)
    list["rear.lantern"] = at("shelf", 1.276);
  if (!s.slots[3]) list["rear.stack"] = at("shelf", 0.909);
  if (!s.slots[5] && s.look[10] !== 2)
    list["rear.clock"] = at("wall", 2.5, 1.9);
  return list;
}
export function available(s: State, surface: Surface) {
  const hidden = s.roomKit?.hidden;
  if (surface === "desk") return !hidden?.includes("desk");
  if (surface === "cabinet") return !!s.roomKit?.cabinet;
  if (surface === "shelf") return !hidden?.includes("rear.shelf");
  return true;
}
export function placements(s: State): Placed {
  const base = defaults(s);
  const result: Placed = {};
  const displaced: [ItemKey, Spot][] = [];
  for (const [key, p] of Object.entries({ ...base, ...s.roomKit?.spots }) as [
    ItemKey,
    Spot,
  ][]) {
    if (
      (base[key] ||
        replaceable.has(key) ||
        (key.startsWith("extra.") &&
          extras.some((id) => id === assetOf(key)))) &&
      !s.roomKit?.hidden?.includes(key) &&
      available(s, p.surface)
    ) {
      if (fits(s, key, p, result)) result[key] = p;
      else displaced.push([key, p]);
    }
  }
  // Rewards and wall presets can change outside the editor. Keep the saved anchor for when it becomes available again.
  for (const [key, p] of displaced) {
    const next =
      freeSpot(s, key, p.surface, p.turn, result) ??
      supports(key)
        .filter((id) => id !== p.surface && available(s, id))
        .map((id) => freeSpot(s, key, id, p.turn, result))
        .find(Boolean);
    if (next) result[key] = next;
  }
  return result;
}
const sizes: Partial<Record<Asset, [number, number]>> = {
  mug: [0.31, 0.3],
  mouse: [0.16, 0.193],
  pencils: [0.22, 0.19],
  speaker: [0.224, 0.208],
  diary: [0.393, 0.27],
  deskLamp: [0.36, 0.32],
  succulent: [0.316, 0.316],
  radio: [0.466, 0.24],
  books: [0.606, 0.28],
  stack: [0.51, 0.366],
  vase: [0.29, 0.29],
  cactus: [0.301, 0.301],
  bouquet: [0.394, 0.32],
  bear: [0.353, 0.301],
  lantern: [0.26, 0.26],
  rocket: [0.36, 0.255],
  clock: [0.66, 0.714],
  photo: [0.52, 0.51],
};
export function itemScale(key: ItemKey) {
  if (key === "rear.cactus") return 0.91;
  if (key === "rear.lantern") return 0.8;
  if (key === "rear.vase") return 1.18;
  if (key === "desk.diary") return 0.91;
  if (key === "desk.deskLamp") return 0.95;
  if (key.startsWith("extra.")) return assetOf(key) === "photo" ? 1.24 : 0.88;
  return 1;
}
export function supports(key: ItemKey): Surface[] {
  const id = assetOf(key);
  if (id === "photo" || id === "clock") return ["wall"];
  return sizes[id] ? ["desk", "shelf", "cabinet"] : [];
}
function rect(key: ItemKey, p: Spot) {
  const [w, d] = sizes[assetOf(key)] ?? [0.35, 0.35];
  const scale = itemScale(key);
  const width = (p.turn % 2 ? d : w) * scale,
    depth = (p.turn % 2 ? w : d) * scale;
  return {
    x: p.x,
    z: p.z + (p.surface === "wall" ? depth / 2 : 0),
    width,
    depth,
  };
}
export function fits(s: State, key: ItemKey, p: Spot, all = placements(s)) {
  if (!supports(key).includes(p.surface) || !available(s, p.surface))
    return false;
  const { x, z, width, depth } = rect(key, p);
  const hits = (cx: number, cz: number, w: number, d: number) =>
    Math.abs(x - cx) < (width + w) / 2 - 0.003 &&
    Math.abs(z - cz) < (depth + d) / 2 - 0.003;
  const inside = (w: number, d: number) =>
    Math.abs(x) + width / 2 <= w / 2 + 0.001 &&
    Math.abs(z) + depth / 2 <= d / 2 + 0.001;
  if (p.surface === "desk") {
    if (
      !inside(2.1, 0.94) ||
      hits(0, 0.248, 0.696, 0.448) ||
      hits(0, -0.222, 0.874, 0.367) ||
      hits(0.561, -0.04, 0.199, 0.158)
    )
      return false;
  } else if (p.surface === "shelf") {
    if (!inside(3.72, 0.41)) return false;
    if (
      (s.slots.award && hits(-1.78, 0, 0.24, 0.41)) ||
      (s.slots[4] && hits(-0.34, 0, 0.49, 0.41)) ||
      (s.slots[3] && hits(0.99, 0, 0.648, 0.41)) ||
      (s.slots.award && hits(0.34, 0, 0.5, 0.41))
    )
      return false;
  } else if (p.surface === "cabinet") {
    if (!inside(0.69, 0.667)) return false;
  } else {
    if (
      p.turn ||
      Math.abs(x) + width / 2 > 3.01 ||
      p.z < 1.035 ||
      p.z + depth > 2.771
    )
      return false;
    const layout = s.look[10];
    if (
      (available(s, "shelf") && hits(0, 2.52, 3.91, 0.826)) ||
      (s.look[41] !== 3 &&
        hits(layout === 1 ? 1.22 : -1.23, 1.56, 1.13, 0.955)) ||
      (layout === 2 && hits(2.52, 1.98, 1.49, 1.58)) ||
      (s.slots[5] && hits(layout === 2 ? -2.41 : 2.5, 2.21, 0.69, 0.76)) ||
      (s.slots[6] === "Картина" &&
        hits(layout === 1 ? 2.54 : -2.569, 1.43, 0.93, 0.825))
    )
      return false;
  }
  for (const [id, other] of Object.entries(all) as [ItemKey, Spot][]) {
    if (id === key || p.surface !== other.surface) continue;
    const r = rect(id, other);
    if (hits(r.x, r.z, r.width, r.depth)) return false;
  }
  return true;
}
export function freeSpot(
  s: State,
  key: ItemKey,
  surface: Surface,
  turn = 0,
  all: Placed = placements(s),
) {
  const [w, d] =
    surface === "desk"
      ? [1, 0.44]
      : surface === "shelf"
        ? [1.82, 0.16]
        : surface === "cabinet"
          ? [0.33, 0.32]
          : [2.97, 1.7];
  const center = surface === "wall" ? 1.05 : 0;
  for (let j = 0; j <= Math.ceil(d / 0.04); j++)
    for (const dz of j ? [j, -j] : [0]) {
      if (surface === "wall" && dz < 0) continue;
      for (let i = 0; i <= Math.ceil(w / 0.02); i++)
        for (const dx of i ? [i, -i] : [0]) {
          const p = { surface, x: dx * 0.02, z: center + dz * 0.04, turn };
          if (fits(s, key, p, all)) return p;
        }
    }
}
export function cabinetSpot(s: State) {
  const layout = s.look[10],
    room = s.room ?? preset(layout);
  for (const z of [-2.27, -1.2, -0.4, 0.48, 1.37, 2.3])
    for (const x of [
      layout === 1 ? -0.05 : 0.05,
      -2.62,
      2.85,
      -1.65,
      1.68,
      -0.91,
      0.94,
    ]) {
      const cabinet = { x, z, turn: 0 };
      if (
        !layoutFor(layout, room, s.look[43] !== 3, { ...s.roomKit, cabinet })
          .issue
      )
        return cabinet;
    }
}
