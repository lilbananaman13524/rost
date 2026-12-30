import { Vector3, MathUtils } from "three";
import { proportions } from "./proportions";
export type Zone = "torso" | "arm" | "leg" | "head";
export const ramp = (x: number) => MathUtils.smoothstep(x, 0, 1);
const { lerp, clamp } = MathUtils;
function curve(y: number, ...points: number[]) {
  for (let i = 2; i < points.length; i += 2)
    if (y < points[i])
      return lerp(
        points[i - 1],
        points[i + 1],
        ramp((y - points[i - 2]) / (points[i] - points[i - 2])),
      );
  return points.at(-1)!;
}
export function weights({ x, y }: Vector3, zone: Zone): Record<string, number> {
  const side = x > 0 ? "L" : "R";
  if (zone === "head") return { Head: 1 };
  if (zone === "arm") {
    const arm = ramp((y - 1.063) / 0.143),
      hand = ramp((0.854 - y) / 0.079),
      clavicle = ramp((y - 1.365) / 0.11) * ramp((0.285 - Math.abs(x)) / 0.1);
    return {
      ["Arm" + side]: arm - clavicle,
      ["Clavicle" + side]: clavicle,
      ["Forearm" + side]: 1 - arm - hand,
      ["Hand" + side]: hand,
    };
  }
  if (zone === "leg") {
    const shin = ramp((0.56 - y) / 0.164),
      hip = Math.max(
        ramp((y - 0.699) / 0.124),
        ramp((0.075 - Math.abs(x)) / 0.057) *
          ramp((y - 0.615) / 0.111) *
          (1 - shin),
      );
    return { Hips: hip, ["Leg" + side]: 1 - shin - hip, ["Shin" + side]: shin };
  }
  const spine = ramp((y - 0.87) / 0.23),
    chest = ramp((y - 1.11) / 0.25);
  return { Hips: 1 - spine, Spine: spine - chest, Chest: chest };
}
// Target in neutral world space. Subtract the weighted joint motion before binding.
export function deform(p: Vector3, zone: Zone, body: number): Vector3 {
  if (!body || zone === "head") return p;
  const { x, y, z } = p,
    side = x < 0 ? -1 : 1;
  const [legs, torso, S, C, W, H, A, G, R] = proportions[body];
  if (zone === "arm") {
    const arm = 0.227 * (S - 1),
      clearance = Math.max(arm, 0.204 * (Math.max(W, H) - 1) + 0.064 * (A - 1));
    const ax = curve(y, 0.8, 0.322, 1.13, 0.299, 1.45, 0.235),
      az = 0.057 * ramp((1.13 - y) / 0.32);
    const a = 1 + (A - 1) * (0.19 + 0.81 * ramp((y - 0.79) / 0.23));
    return p.set(
      side * (ax + lerp(arm, clearance, ramp((1.42 - y) / 0.51))) +
        (x - side * ax) * a,
      y + (legs + torso - R * clamp((1.421 - y) / 0.612, 0, 1)) / 100,
      az + (z - az) * a,
    );
  }
  const height =
    y +
    (legs * clamp((y - 0.14) / 0.63, 0, 1) +
      torso * clamp((y - 0.77) / 0.66, 0, 1)) /
      100;
  if (zone === "leg") {
    // The hidden waistband transitions to the torso map where hip and waist ratios diverge.
    const tuck = ramp((y - 0.793) / 0.079);
    const mid = 0.144 - 0.025 * ramp((y - 0.32) / 0.44),
      a = 1 + (G - 1) * (0.57 + 0.43 * ramp((y - 0.21) / 0.39)),
      blend = ramp((y - 0.63) / 0.16);
    const legX = lerp(
      side * (mid + 0.135 * (H - 1)) + (x - side * mid) * a,
      x * H,
      blend,
    );
    const legZ = z * lerp(a, H, blend);
    if (!tuck) return p.set(legX, height, legZ);
    const waist = deform(p, "torso", body);
    return p.set(lerp(legX, waist.x, tuck), height, lerp(legZ, waist.z, tuck));
  }
  return p.set(
    x * curve(y, 0.84, H, 1.026, W, 1.253, C, 1.414, S, 1.53, 1),
    height,
    z * curve(y, 0.84, H, 1.033, W, 1.28, C, 1.47, 1) +
      0.037 * (W - 1) * Math.exp(-(((y - 1.04) / 0.16) ** 2)),
  );
}
export function offsets(
  bones: Record<string, number[]>,
  parents: Record<string, string>,
) {
  const result: Record<string, Vector3> = {};
  function get(k: string): Vector3 {
    if (result[k]) return result[k];
    const v = new Vector3().fromArray(bones[k]);
    if (bones[parents[k]]) v.add(get(parents[k]));
    return (result[k] = v);
  }
  Object.keys(bones).forEach(get);
  return result;
}
