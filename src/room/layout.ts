import { z } from "zod";

export const pieces = ["bed", "desk", "sofa", "plant", "rug"] as const;
export type Piece = (typeof pieces)[number];
export const pose = z.object({
  x: z.number().finite(),
  z: z.number().finite(),
  turn: z.number().int().min(0).max(3),
});
export const roomSchema = z.object({
  bed: pose,
  desk: pose,
  sofa: pose,
  plant: pose,
  rug: pose,
});
export type Arrangement = z.infer<typeof roomSchema>;
export type Position = Arrangement[Piece];
type XY = Pick<Position, "x" | "z">;
const quarter = Math.PI / 2;
const floorBounds = { left: -3.08, right: 3.39, top: -2.77, bottom: 2.99 };
const walkBounds = { left: -2.85, right: 3.04, top: -2.48, bottom: 2.48 };
export function preset(layout: number): Arrangement {
  const sign = layout === 1 ? -1 : 1;
  return {
    // Keep the original edge gaps, allowing for the left wall trim.
    bed: { x: sign === 1 ? -1.77 : 1.86, z: -2.175, turn: 0 },
    desk: { x: sign * 1.96, z: -2.235, turn: 0 },
    sofa: { x: -sign * 2.57, z: layout === 2 ? 1.7 : 1.49, turn: 0 },
    plant: { x: sign === 1 ? 2.78 : -2.72, z: 2.17, turn: 0 },
    rug: { x: 0, z: 0.64, turn: 0 },
  };
}
function offset(p: Position, x: number, z: number, yaw = 0) {
  const angle = p.turn * quarter,
    c = Math.cos(angle),
    s = Math.sin(angle);
  return { x: p.x + x * c + z * s, z: p.z + z * c - x * s, yaw: yaw + angle };
}
function box(p: Position, width: number, depth: number, x = 0, z = 0) {
  const center = offset(p, x, z);
  const w = (p.turn % 2 ? depth : width) / 2,
    d = (p.turn % 2 ? width : depth) / 2;
  return {
    left: center.x - w,
    right: center.x + w,
    top: center.z - d,
    bottom: center.z + d,
  };
}
type Box = ReturnType<typeof box>;
export function footprint(id: Piece, p: Position) {
  switch (id) {
    case "bed":
      return box(p, 2.6, 1.16);
    case "desk":
      return box(p, 2.1, 2.19, 0, 0.625);
    case "sofa":
      return box(p, 1, 1.9);
    case "plant":
      return box(p, 0.7, 0.7);
    case "rug":
      return box(p, 3.37, 2.38);
  }
}
export function snap(id: Piece, p: Position) {
  const b = footprint(id, p);
  const near = (a: number, b: number) =>
    Math.abs(a) < 0.14 ? a : Math.abs(b) < 0.14 ? b : 0;
  return {
    ...p,
    x: p.x + near(-3.06 - b.left, 3.37 - b.right),
    z: p.z + near(-2.75 - b.top, 2.97 - b.bottom),
  };
}
// Keep the pivot in place unless a wall would cut through the rotated piece.
export function rotatePiece(
  id: Piece,
  position: Position,
  layout: number,
): Position {
  const next = { ...position, turn: (position.turn + 1) % 4 };
  const b = footprint(id, next);
  next.x +=
    Math.max(0, floorBounds.left - b.left) +
    Math.min(0, floorBounds.right - b.right);
  next.z +=
    Math.max(0, floorBounds.top - b.top) +
    Math.min(0, floorBounds.bottom - b.bottom);
  // A desk chair and a sofa need standing room on their front edge.
  const approach =
    id === "desk"
      ? offset(next, 0, 1.45)
      : id === "sofa"
        ? offset(next, (layout === 1 ? -1 : 1) * 0.96, 0)
        : null;
  if (approach) {
    next.x +=
      Math.max(
        walkBounds.left + 0.1,
        Math.min(walkBounds.right - 0.1, approach.x),
      ) - approach.x;
    next.z +=
      Math.max(
        walkBounds.top + 0.1,
        Math.min(walkBounds.bottom - 0.1, approach.z),
      ) - approach.z;
  }
  return next;
}
function overlap(a: Box, b: Box) {
  return (
    a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
  );
}
function expand(b: Box, r: number) {
  return {
    left: b.left - r,
    right: b.right + r,
    top: b.top - r,
    bottom: b.bottom + r,
  };
}
// Clip the entire segment against the clearance rectangle, including thin obstacles.
function crosses(a: XY, b: XY, r: Box) {
  let lo = 0,
    hi = 1;
  for (const [start, end, min, max] of [
    [a.x, b.x, r.left, r.right],
    [a.z, b.z, r.top, r.bottom],
  ]) {
    if (start === end) {
      if (start < min || start > max) return false;
      continue;
    }
    const u = (min - start) / (end - start),
      v = (max - start) / (end - start);
    lo = Math.max(lo, Math.min(u, v));
    hi = Math.min(hi, Math.max(u, v));
  }
  return lo <= hi;
}
export const floorSlots = ["0", "1", "6"] as const;
export type FloorSlot = (typeof floorSlots)[number];
export type RewardPositions = Partial<Record<FloorSlot, Position>>;
export function floorDefaults(layout: number): Record<FloorSlot, Position> {
  const sign = layout === 1 ? -1 : 1;
  return {
    "0": { x: sign * 1.35, z: 2.55, turn: 0 },
    "1": { x: -sign * 1.28, z: 2.75, turn: 0 },
    "6": { x: sign === 1 ? 2.98 : -2.72, z: 0.24, turn: 0 },
  };
}
function outsideRoom(b: Box) {
  const epsilon = 1e-8;
  return (
    b.left < floorBounds.left - epsilon ||
    b.right > floorBounds.right + epsilon ||
    b.top < floorBounds.top - epsilon ||
    b.bottom > floorBounds.bottom + epsilon
  );
}
export function layoutFor(
  layout: number,
  positions = preset(layout),
  plant = true,
  kit?: {
    hidden?: readonly string[];
    cabinet?: Position;
    floor?: RewardPositions;
  },
) {
  const sign = layout === 1 ? -1 : 1;
  const { bed, desk, sofa } = positions;
  const present = (id: Piece) =>
    !kit?.hidden?.includes(id) && (id !== "plant" || plant);
  const ids = pieces.filter(present);
  const bounds = ids.map((id) => footprint(id, positions[id]));
  const invalid = new Set<Piece>();
  bounds.forEach((b, i) => {
    if (outsideRoom(b)) invalid.add(ids[i]);
  });
  let outside = invalid.size > 0;
  // Reserve the three floor reward positions even before the rewards unlock.
  const floor = { ...floorDefaults(layout), ...kit?.floor };
  const rewards = [
    box(floor[0], 0.86, 0.8),
    box(floor[1], 0.66, 0.35),
    box(floor[6], 0.7, 0.7),
  ];
  let occupied = false,
    reserved = false;
  rewards.forEach((b, i) => {
    if (outsideRoom(b)) outside = true;
    if (rewards.slice(0, i).some((other) => overlap(b, other))) occupied = true;
  });
  ids.forEach((id, i) => {
    if (id === "rug") return;
    if (rewards.some((other) => overlap(bounds[i], other))) {
      invalid.add(id);
      reserved = true;
    }
    for (let j = 0; j < i; j++) {
      if (ids[j] !== "rug" && overlap(bounds[i], bounds[j])) {
        occupied = true;
        invalid.add(id);
        invalid.add(ids[j]);
      }
    }
  });
  const obstacles = [...rewards];
  if (present("bed")) obstacles.push(footprint("bed", bed));
  if (present("sofa")) obstacles.push(footprint("sofa", sofa));
  if (present("desk")) {
    obstacles.push(box(desk, 2.1, 0.94));
    if (!kit?.hidden?.includes("chair"))
      obstacles.push(box(desk, 0.54, 1.12, 0, 1.16));
  }
  if (present("plant")) obstacles.push(footprint("plant", positions.plant));
  if (kit?.cabinet) {
    const cabinet = box(kit.cabinet, 0.72, 0.72);
    if (outsideRoom(cabinet) || obstacles.some((b) => overlap(cabinet, b)))
      occupied = true;
    for (const id of ids)
      if (id !== "rug" && overlap(cabinet, footprint(id, positions[id]))) {
        occupied = true;
        invalid.add(id);
      }
    obstacles.push(cabinet);
  }
  const walls = obstacles.map((b) => expand(b, 0.32));
  const clear = (a: XY, b: XY) => !walls.some((w) => crosses(a, b, w));
  const inside = (a: XY) =>
    a.x >= walkBounds.left &&
    a.x <= walkBounds.right &&
    a.z >= walkBounds.top &&
    a.z <= walkBounds.bottom &&
    clear(a, a);
  const corners = walls
    .flatMap((b) =>
      [b.left - 0.015, b.right + 0.015].flatMap((x) =>
        [b.top - 0.015, b.bottom + 0.015].map((z) => ({ x, z })),
      ),
    )
    .filter(inside);
  function route(a: XY, b: XY): XY[] | null {
    if (clear(a, b)) return [b];
    const nodes = [a, b, ...corners],
      dist = nodes.map(() => Infinity),
      prev: number[] = [],
      seen = new Set<number>();
    dist[0] = 0;
    while (true) {
      let i = -1;
      dist.forEach((v, k) => {
        if (!seen.has(k) && v < (dist[i] ?? Infinity)) i = k;
      });
      if (i < 0) return null;
      if (i === 1) break;
      seen.add(i);
      const p = nodes[i];
      nodes.forEach((q, k) => {
        const cost = dist[i] + Math.hypot(p.x - q.x, p.z - q.z);
        if (cost < dist[k] && clear(p, q)) {
          dist[k] = cost;
          prev[k] = i;
        }
      });
    }
    const path: XY[] = [];
    for (let i = 1; i !== 0; i = prev[i]) path.unshift(nodes[i]);
    return path;
  }
  const spawn = { x: 0, z: 0.65 };
  const reachable = (point: XY) => inside(point) && !!route(spawn, point);
  const sofaTarget = offset(sofa, sign * 0.96, 0, sign * quarter);
  // Mirror the sit-down turn, not the pillow or the desk itself.
  const bedEntry = (side: number) =>
    offset(bed, sign * 0.23, side * 1.25, side === 1 ? 0 : Math.PI);
  const deskEntry = (side: number) =>
    offset(desk, -side * 0.66, 1.45, -side * quarter);
  const bedSide = present("bed") && !reachable(bedEntry(1)) ? -1 : 1;
  const deskSide =
    present("desk") && !reachable(deskEntry(sign)) ? -sign : sign;
  const bedTarget = bedEntry(bedSide);
  const deskTarget = deskEntry(deskSide);
  const blocked =
    !inside(spawn) ||
    (present("bed") && !reachable(bedTarget)) ||
    (present("desk") && !reachable(deskTarget)) ||
    (present("sofa") && !reachable(sofaTarget));
  const issue = outside
    ? "Верни предмет в границы комнаты"
    : occupied
      ? "Здесь уже стоит мебель"
      : reserved
        ? "Оставь место для напольной награды"
        : blocked
          ? "Освободи проход от центра к кровати, столу и дивану"
          : "";
  return {
    sign,
    floor,
    bed: bedTarget,
    desk: deskTarget,
    sofa: sofaTarget,
    bedSide,
    deskSide,
    route,
    inside,
    issue,
    rewards,
    invalid,
    outside,
  };
}
