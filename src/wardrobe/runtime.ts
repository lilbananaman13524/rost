import * as T from "three";
import { surface } from "../avatars/render";
import { byId, slots, type Slot, type Outfit, type Piece } from "./catalog";
import { Pattern, type Fit } from "./mesh";
import { offsets, ramp } from "./fit";
import { top } from "./tops";
import { bottom } from "./bottoms";
import { beanie, frames } from "./accessories";
type Mesh = T.SkinnedMesh<T.BufferGeometry, T.MeshStandardMaterial>;
export function compile(piece: Piece, fit: Fit) {
  const m = new Pattern(fit);
  switch (piece.slot) {
    case "top":
      top(m, piece);
      break;
    case "bottom":
      bottom(m, piece);
      break;
    case "hat":
      beanie(m, piece);
      break;
    case "eyewear":
      frames(m, piece);
      break;
  }
  return m.finish();
}
function hairFit(
  source: T.BufferGeometry,
  width: number,
  rise: number,
  hood: boolean,
) {
  const g = source.clone(),
    p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      x = p.getX(i),
      z = p.getZ(i);
    // Sweep the lower locks around the raised collar, leaving the crown and
    // the original shared haircut geometry intact.
    if (hood && y < 1.705) {
      const blend = ramp((1.705 - y) / 0.145);
      const back = ramp((0.02 - z) / 0.105);
      const clearance = 0.197 + 0.069 * back;
      const radius = Math.hypot(x, z);
      if (radius > 0.04 && radius < clearance + 0.055) {
        const excess = clearance + 0.055 - radius;
        const lift = (blend * excess * 0.78) / radius;
        p.setXYZ(i, x * (1 + lift), y, z * (1 + lift));
      }
    }
    // The brim slopes down at the back. Tuck strands in before the seam,
    // including the long faces that bridge the nape and crown.
    const edge = 1.936 + (0.032 * z) / Math.max(0.001, Math.hypot(x, z));
    const t = ramp((y - edge + 0.135) / 0.105);
    if (!t || !rise) continue;
    const h = Math.min(0.76, Math.max(0, (y - 1.936) / rise));
    const radius = 0.944 * Math.sqrt(1 - h * h),
      scale = Math.min(1, radius / Math.hypot(x / (0.247 * width), z / 0.265));
    p.setXYZ(
      i,
      x * (1 + (scale - 1) * t) - 0.036 * h * h,
      Math.min(y, 1.936 + 0.76 * rise),
      z * (1 + (scale - 1) * t) - 0.028 * h,
    );
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
export function wardrobe(part: Record<string, Mesh>, female: boolean) {
  const base = part.tee,
    skeleton = base.skeleton;
  const joints = new Map(skeleton.bones.map((b, i) => [b.name, i]));
  const parents = Object.fromEntries(
    skeleton.bones.map((b) => [b.name, b.parent!.name]),
  );
  const active = new Map<
    Slot,
    {
      mesh: Mesh;
      key: string;
      paint: (color: string, tone: string) => void;
      colors: string;
      roughness: number;
    }
  >();
  const armIndex = part.arms.geometry.index!;
  const armRest = part.arms.geometry.getAttribute("position").clone();
  const hair = new Map<
    Mesh,
    { source: T.BufferGeometry; copy: T.BufferGeometry; key: string }
  >();
  let lastHeadVersion = -1,
    width = 1,
    depth = 0.205;
  let sleeveHeight = 0;
  function maskArms(height: number) {
    if (height === sleeveHeight) return;
    sleeveHeight = height;
    const mesh = part.arms,
      g = mesh.geometry;
    if (!height) {
      g.setIndex(armIndex);
      g.computeVertexNormals();
      return;
    }
    const y = armRest,
      idx = armIndex.array,
      keep = [];
    for (let i = 0; i < idx.length; i += 3) {
      if (
        (y.getY(idx[i]) + y.getY(idx[i + 1]) + y.getY(idx[i + 2])) / 3 <
        height + 0.021
      )
        keep.push(idx[i], idx[i + 1], idx[i + 2]);
    }
    g.setIndex(keep);
  }
  function remove(slot: Slot) {
    const prev = active.get(slot);
    if (!prev) return;
    prev.mesh.removeFromParent();
    prev.mesh.geometry.dispose();
    prev.mesh.material.dispose();
    active.delete(slot);
  }
  function apply(
    outfit: Outfit = {},
    body: number,
    bones: Record<string, number[]>,
    tone: string,
    reward: boolean,
  ) {
    const shirt = byId.get(outfit.top?.id ?? "");
    for (const k of ["tee", "vest", "quilt", "sleeves"])
      part[k].visible = !shirt;
    part.jeans.visible = !outfit.bottom;
    part.shades.visible = reward && !outfit.eyewear;
    maskArms(shirt?.slot === "top" && shirt.sleeve < 1 ? shirt.sleeve : 0);
    const head = part.head.geometry.getAttribute(
      "position",
    ) as T.BufferAttribute;
    if (lastHeadVersion !== head.version) {
      lastHeadVersion = head.version;
      width = 0.165;
      depth = 0.17;
      for (let i = 0; i < head.count; i++) {
        const y = head.getY(i);
        if (y > 1.76 && y < 1.918) {
          width = Math.max(width, Math.abs(head.getX(i)));
          if (Math.abs(head.getX(i)) < 0.055)
            depth = Math.max(depth, head.getZ(i));
        }
      }
      width = T.MathUtils.clamp(width / 0.187, 0.94, 1.09);
      depth = Math.max(depth + 0.012, 0.205);
    }
    const hat = byId.get(outfit.hat?.id ?? "");
    const hood = shirt?.slot === "top" && shirt.collar === "hood";
    for (const mesh of [part.hair, part.locks]) {
      const prev = hair.get(mesh),
        key = [hat?.id, width, hood].join(":");
      if (prev) {
        if (mesh.geometry === prev.copy && prev.key === key) continue;
        if (mesh.geometry === prev.copy) {
          mesh.geometry = prev.source;
          mesh.computeBoundingSphere();
        }
        prev.copy.dispose();
        hair.delete(mesh);
      }
      if (
        mesh.visible &&
        (hat?.slot === "hat" || (hood && mesh === part.locks))
      ) {
        const source = mesh.geometry,
          copy = hairFit(
            source,
            width,
            hat?.slot === "hat" ? hat.rise : 0,
            hood,
          );
        mesh.geometry = copy;
        mesh.computeBoundingSphere();
        hair.set(mesh, { source, copy, key });
      }
    }
    for (const slot of slots) {
      const choice = outfit[slot],
        piece = choice && byId.get(choice.id);
      if (!choice || !piece) {
        remove(slot);
        continue;
      }
      const key =
        piece.id +
        ":" +
        (slot === "hat" || slot === "eyewear" ? width + ":" + depth : body);
      let entry = active.get(slot);
      if (entry?.key !== key) {
        const { geometry, paint } = compile(piece, {
          female,
          body,
          joints,
          motion: offsets(bones, parents),
          width,
          depth,
        });
        const material = new T.MeshStandardMaterial({
          vertexColors: true,
          roughness:
            slot === "eyewear"
              ? piece.unlock
                ? 0.5
                : 0.58
              : piece.unlock && piece.style === "Спортивный"
                ? 0.72
                : 0.93,
          side: T.DoubleSide,
        });
        surface("fabric", material);
        const mesh = new T.SkinnedMesh(geometry, material);
        mesh.name = "wardrobe_" + piece.id;
        mesh.userData.wardrobe = slot;
        mesh.frustumCulled = false;
        mesh.bind(skeleton, base.bindMatrix);
        remove(slot);
        base.parent!.add(mesh);
        entry = { mesh, key, paint, colors: "", roughness: material.roughness };
        active.set(slot, entry);
      }
      entry.mesh.material.roughness = {
        original: entry.roughness,
        matte: 1,
        satin: 0.52,
        gloss: 0.225,
      }[choice.finish ?? "original"];
      if (entry.colors !== choice.color + tone) {
        entry.paint(choice.color, tone);
        entry.colors = choice.color + tone;
      }
    }
  }
  return {
    apply,
    restoreArms: () => maskArms(0),
    dispose() {
      slots.forEach(remove);
      hair.forEach((v) => v.copy.dispose());
      hair.clear();
    },
  };
}
