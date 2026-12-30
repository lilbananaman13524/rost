import {
  placements,
  fits,
  cabinetKey,
  type Spot,
  type Surface,
  type Kit,
} from "./placement";
import type { State } from "../model";
import { isItem, type ItemKey, type InteriorItem } from "./items";
import * as T from "three";
import {
  pieces,
  layoutFor,
  snap,
  type FloorSlot,
  type Arrangement,
  type Piece,
} from "./layout";

type Target = Piece | "chair" | ItemKey;
export type Controls = {
  camera: {
    current: {
      design?: boolean;
      target?: number[];
      reset?: () => void;
      zoomBy?: (amount: number) => void;
      center?: (point: T.Vector3) => void;
      floorSlot?: (key: ItemKey) => FloorSlot | undefined;
      rewardSlot?: (key: ItemKey) => string | undefined;
      inspect?: (id: Target) => void;
      top?: () => void;
      clear?: () => void;
      focusPiece?: (key: Piece | "chair") => void;
      focusItem?: (key: ItemKey) => void;
      position?: number[];
      zoom?: number;
    };
  };
  inventory: (items: InteriorItem[]) => void;
  invalid: Set<Piece>;
  selected: Target | null;
  select: (id: Target | null) => void;
  warn: (message: string) => void;
  updateKit: (kit: Kit) => void;
  move: (positions: Arrangement) => void;
};
export function enableDrag(
  canvas: HTMLCanvasElement,
  camera: T.Camera,
  scene: T.Scene,
  groups: Record<Piece, T.Group>,
  chair: T.Group,
  items: Map<ItemKey, T.Group>,
  mounts: Record<Surface, T.Group>,
  state: State,
  positions: Arrangement,
  layout: number,
  plant: boolean,
  controls: Controls,
  draw: () => void,
) {
  const ray = new T.Raycaster();
  const kit = state.roomKit ?? {};
  const placed = placements(state);
  const view = controls.camera.current;
  let active = controls.selected;
  const roots = new Map<T.Object3D, Target>();
  for (const id of pieces) roots.set(groups[id], id);
  roots.set(chair, "chair");
  for (const [key, node] of items) roots.set(node, key);
  const originals = new Map<T.Mesh, T.MeshStandardMaterial>();
  let animation: number | undefined;
  function restore() {
    if (animation !== undefined) cancelAnimationFrame(animation);
    for (const [mesh, material] of originals) {
      (mesh.material as T.Material).dispose();
      mesh.material = material;
    }
    originals.clear();
  }
  function rootFor(key: Target) {
    return isItem(key) ? items.get(key) : key === "chair" ? chair : groups[key];
  }
  // Only tint the selected object's own geometry. Children may be separate items.
  function highlight(key: Target | null, bad = false) {
    restore();
    function mark(node: T.Object3D, color: number) {
      if (
        node instanceof T.Mesh &&
        node.material instanceof T.MeshStandardMaterial
      ) {
        const m = node.material;
        originals.set(node, m);
        node.material = m.clone();
        node.material.emissive.setHex(color);
        node.material.emissiveIntensity = 0.59;
      }
      for (const child of node.children) {
        if (!roots.has(child) && !child.userData.placementKey)
          mark(child, color);
      }
    }
    for (const id of controls.invalid)
      if (id !== key) mark(groups[id], 0xeb4936);
    if (key) {
      const root = rootFor(key);
      if (root)
        mark(
          root,
          bad || (!isItem(key) && key !== "chair" && controls.invalid.has(key))
            ? 0xf04730
            : 0x36b487,
        );
    }
    draw();
    // Let the actual paint show after selection. While moving, keep placement feedback visible.
    if (key && !bad && !controls.invalid.size && !drag?.moved) {
      const started = performance.now();
      const fade = (now: number) => {
        const remaining = state.reduce
          ? 0
          : Math.min(1, 1 - (now - started - 220) / 460);
        if (remaining <= 0) restore();
        else {
          for (const mesh of originals.keys())
            (mesh.material as T.MeshStandardMaterial).emissiveIntensity =
              0.59 * remaining;
          animation = requestAnimationFrame(fade);
        }
        draw();
      };
      animation = requestAnimationFrame(fade);
    }
  }
  function focus(key: Target | null) {
    active = key;
    highlight(key);
  }
  view.rewardSlot = (key) => items.get(key)?.parent?.userData.rewardSlot;
  view.floorSlot = (key) => items.get(key)?.parent?.userData.floorSlot;
  view.clear = () => focus(null);
  view.focusItem = focus;
  view.focusPiece = focus;
  view.inspect = (key) => {
    const node = rootFor(key);
    if (!node) return;
    node.updateWorldMatrix(true, true);
    const bounds = new T.Box3().setFromObject(node, true);
    if (!bounds.isEmpty()) view.center?.(bounds.getCenter(new T.Vector3()));
  };
  scene.updateMatrixWorld(true);
  function aim(e: PointerEvent) {
    const b = canvas.getBoundingClientRect();
    camera.updateMatrixWorld(true);
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - b.left) * 2) / b.width - 1,
        1 - ((e.clientY - b.top) * 2) / b.height,
      ),
      camera,
    );
  }
  function pick(): Target | null {
    scene.updateMatrixWorld(true);
    const meshes: T.Mesh[] = [];
    scene.traverseVisible((o) => {
      if (o instanceof T.Mesh) meshes.push(o);
    });
    let hit: T.Object3D | null =
      ray.intersectObjects(meshes, false)[0]?.object ?? null;
    while (hit) {
      const key = roots.get(hit);
      if (key) return key;
      hit = hit.parent;
    }
    return null;
  }
  type Drag = {
    pointer: number;
    target: Target;
    floor?: FloorSlot;
    id?: Piece;
    start: T.Vector2;
    repeat: boolean;
    plane: T.Plane;
    from: T.Vector3;
    moved: boolean;
    next?: Arrangement;
    patch?: Kit;
    bad?: boolean;
    spot?: Spot;
    original: T.Vector3;
  };
  let drag: Drag | undefined;
  highlight(active);
  const touches = new Map<number, T.Vector2>();
  let pinch = 0;
  function distance() {
    const [a, b] = touches.values();
    return a.distanceTo(b);
  }
  function begin(e: PointerEvent) {
    if (e.pointerType === "touch") {
      touches.set(e.pointerId, new T.Vector2(e.clientX, e.clientY));
      if (drag || pinch) {
        // A second finger over furniture takes precedence over a pending move.
        if (drag) cancel();
        pinch = distance() || 1;
        canvas.setPointerCapture(e.pointerId);
        e.stopImmediatePropagation();
        return;
      }
    }
    if (e.button !== 0 || !e.isPrimary || drag) return;
    aim(e);
    const target = pick();
    if (!target) return;
    const spot = isItem(target) ? placed[target] : undefined;
    const id = isItem(target)
      ? spot
        ? undefined
        : target.startsWith("plant.")
          ? "plant"
          : target.startsWith("desk.")
            ? "desk"
            : target.startsWith("sofa.")
              ? "sofa"
              : undefined
      : target === "chair"
        ? "desk"
        : target;
    const mount = spot && mounts[spot.surface];
    const plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
    if (mount) {
      if (spot.surface === "wall") plane.normal.set(0, 0, 1);
      plane.applyMatrix4(mount.matrixWorld);
    }
    const from = ray.ray.intersectPlane(plane, new T.Vector3());
    if (!from) return;
    const floor = isItem(target) ? view.floorSlot?.(target) : undefined;
    const original = (
      spot || floor ? rootFor(target)!.parent! : rootFor(target)!
    ).position.clone();
    drag = {
      pointer: e.pointerId,
      target,
      id,
      spot,
      floor,
      plane,
      from,
      original,
      repeat: active === target && !view.design,
      start: new T.Vector2(e.clientX, e.clientY),
      moved: false,
    };
    e.stopImmediatePropagation();
    canvas.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    touches.get(e.pointerId)?.set(e.clientX, e.clientY);
    if (pinch && touches.size >= 2) {
      const size = distance() || 1;
      view.zoomBy?.(size / pinch);
      pinch = size;
      return;
    }
    if (!drag || drag.pointer !== e.pointerId) return;
    const d = drag;
    if (!d.moved && d.start.distanceTo(new T.Vector2(e.clientX, e.clientY)) < 5)
      return;
    if (!d.moved) {
      d.moved = true;
      active = d.target;
      controls.select(d.target);
    }
    aim(e);
    const point = ray.ray.intersectPlane(d.plane, new T.Vector3());
    if (!point) return;
    const delta = point.clone().sub(d.from);
    let issue = "";
    d.patch = undefined;
    d.next = undefined;
    if (d.spot && isItem(d.target)) {
      const mount = mounts[d.spot.surface];
      const local = mount
        .worldToLocal(point)
        .sub(mount.worldToLocal(d.from.clone()));
      const wall = d.spot.surface === "wall";
      const snap = (n: number) => Math.round(n * 50) / 50;
      const p = {
        ...d.spot,
        x: snap(d.spot.x + local.x),
        z: snap(d.spot.z + (wall ? local.y : local.z)),
      };
      const anchor = items.get(d.target)!.parent!;
      anchor.position.set(p.x, wall ? p.z : 0, wall ? 0 : p.z);
      if (fits(state, d.target, p, placed))
        d.patch = { ...kit, spots: { ...kit.spots, [d.target]: p } };
      else issue = "Здесь предмет не помещается";
    } else if (d.floor) {
      const key = d.floor;
      const p = {
        x: d.original.x + delta.x,
        z: d.original.z + delta.z,
        turn: kit.floor?.[key]?.turn ?? 0,
      };
      const next = { ...kit, floor: { ...kit.floor, [key]: p } };
      issue = layoutFor(layout, positions, plant, next).issue;
      rootFor(d.target)!.parent!.position.set(p.x, 0, p.z);
      if (!issue) d.patch = next;
    } else if (d.target === cabinetKey && kit.cabinet) {
      const cabinet = {
        ...kit.cabinet,
        x: kit.cabinet.x + delta.x,
        z: kit.cabinet.z + delta.z,
      };
      const next = { ...kit, cabinet };
      issue = layoutFor(layout, positions, plant, next).issue;
      items.get(cabinetKey)!.position.set(cabinet.x, 0, cabinet.z);
      if (!issue) d.patch = next;
    } else if (d.id) {
      const p = positions[d.id];
      const next = snap(d.id, { ...p, x: p.x + delta.x, z: p.z + delta.z });
      const candidate = { ...positions, [d.id]: next };
      const check = layoutFor(layout, candidate, plant, kit);
      issue = check.issue;
      if (!issue || (controls.invalid.size && !check.outside))
        d.next = candidate;
      groups[d.id].position.set(next.x, 0, next.z);
    } else issue = "Эта деталь закреплена";
    controls.warn(issue);
    if (d.bad !== !!issue) {
      d.bad = !!issue;
      highlight(d.target, d.bad);
    } else draw();
  }
  function cancel(keepWarning = false) {
    if (!drag) return;
    const d = drag;
    drag = undefined;
    if (d.id) {
      const p = positions[d.id];
      groups[d.id].position.set(p.x, 0, p.z);
    } else if (d.spot || d.floor)
      rootFor(d.target)!.parent!.position.copy(d.original);
    else if (d.target === cabinetKey)
      rootFor(d.target)!.position.copy(d.original);
    if (!keepWarning) controls.warn("");
    highlight(active);
  }
  function finish(e: PointerEvent) {
    touches.delete(e.pointerId);
    if (touches.size < 2) pinch = 0;
    if (!drag || drag.pointer !== e.pointerId) return;
    if (e.type !== "pointerup") {
      cancel();
      return;
    }
    const d = drag;
    if (!d.moved) {
      drag = undefined;
      const key = d.repeat ? null : d.target;
      focus(key);
      controls.select(key);
      return;
    }
    if (d.next) {
      drag = undefined;
      controls.move(d.next);
      highlight(active);
      return;
    }
    if (d.patch) {
      drag = undefined;
      controls.updateKit(d.patch);
      highlight(active);
      return;
    }
    const lastWarning = d.bad;
    cancel(!!lastWarning);
  }
  canvas.onclick = null;
  canvas.addEventListener("pointerdown", begin, true);
  canvas.onpointermove = move;
  canvas.onpointercancel =
    canvas.onlostpointercapture =
    canvas.onpointerup =
      finish;
  return () => {
    canvas.removeEventListener("pointerdown", begin, true);
    canvas.onpointercancel =
      canvas.onlostpointercapture =
      canvas.onpointerup =
      canvas.onpointermove =
        null;
    restore();
  };
}
