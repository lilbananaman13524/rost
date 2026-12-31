import {
  assetOf,
  cabinetKey,
  placements,
  itemScale,
  type Spot,
  type Surface,
} from "./room/placement";
import { rewardModels, rewardZone, variantOf } from "./room/items";
import { colorKey } from "./room/colors";
import { assetNames, type ItemKey, type Zone } from "./room/items";
import { library } from "./room/assets";
import { sleepLetters } from "./room/sleep";
import { original, windowBounds } from "./room/decor";
import { paper as wallpaper, landscape } from "./room/surfaces";
import { Resident, layoutFor, greet, equipment, ease } from "./room/behavior";
import { Character } from "./avatars/engine";
import { finishColor } from "./room/colors";
import { color } from "./palettes";
import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { rewards, level, totals, unlocked } from "./domain";
import type { State } from "./model";
import { RotateCcw } from "lucide-react";
import { finishes } from "./room/materials";
import { preset, pieces } from "./room/layout";
import { enableDrag, type Controls } from "./room/drag";
type Props = {
  controls?: Controls;
  s: State;
  select: (name: string) => void;
};
function build(
  root: HTMLElement,
  { s, select, controls }: Props,
  fail: () => void,
  live: { current: ((state: State) => void) | null },
) {
  const renderer = new T.WebGLRenderer({
    canvas: root.querySelector("canvas") ?? undefined,
    antialias: true,
    alpha: true,
  });
  const canvas = renderer.domElement;
  root.append(canvas);
  canvas.addEventListener("webglcontextlost", fail);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-4, 4, 4, -4, 0.1, 80);
  const orbit = new OrbitControls(camera, canvas);
  orbit.enablePan = false;
  orbit.minZoom = 0.72;
  orbit.maxZoom = 2.3;
  orbit.minPolarAngle = 0.65;
  orbit.maxPolarAngle = 1.53;
  orbit.target.set(0, 1, 0);
  camera.position.set(6,7,9);
  if (controls) {
    orbit.minPolarAngle = 0.001;
    orbit.maxPolarAngle = 1.28;
    orbit.target.y = 1.05;
    const view = controls.camera.current;
    orbit.maxZoom = 3.6;
    orbit.enablePan = true;
    orbit.screenSpacePanning = true;
    view.center = (point) => {
      orbit.target.copy(point);
      camera.position.copy(point).add(new T.Vector3(3.2, 5.9, 9));
      camera.zoom = 3.1;
      camera.updateProjectionMatrix();
      orbit.update();
    };
    view.reset = () => {
      orbit.target.set(0, 1.05, 0);
      camera.position.set(6, 9, 9);
      camera.zoom = 1;
      camera.updateProjectionMatrix();
      orbit.update();
    };
    view.zoomBy = (amount) => {
      camera.zoom = T.MathUtils.clamp(
        camera.zoom * amount,
        orbit.minZoom,
        orbit.maxZoom,
      );
      camera.updateProjectionMatrix();
      orbit.update();
    };
    view.top = () => {
      orbit.target.set(0, 0.4, 0);
      camera.position.set(0, 13, 0.013);
      camera.zoom = 1;
      camera.updateProjectionMatrix();
      orbit.update();
    };
    if (view.target) orbit.target.fromArray(view.target);
    if (view.position) {
      camera.position.fromArray(view.position);
      camera.zoom = view.zoom ?? 1;
    } else camera.position.set(6, 9, 9);
    orbit.addEventListener("change", () => {
      view.target = orbit.target.toArray();
      view.position = camera.position.toArray();
      view.zoom = camera.zoom;
    });
  }
  orbit.update();
  const a = s.look;
  const hour = new Date().getHours();
  scene.add(new T.HemisphereLight(0xfffaff, 0xffddcb, 1.59));
  const sun = new T.DirectionalLight(
    [0xfff6ea, 0xffdca1, 0xeeeaff][a[14]],
    hour < 6 || hour > 19 ? 1.1 : 2.05,
  );
  sun.position.set(3, 8, 5);
  {
    const fill = new T.DirectionalLight(
      0xc5e4ff,
      hour < 6 || hour > 19 ? 0.48 : 0.93,
    );
    fill.position.set(-6, 4, 1);
    scene.add(fill);
  }
  scene.add(sun);
  const finish = finishes();
  const geometries = new Map<string, T.BufferGeometry>(),
    materials = new Map<string, T.MeshStandardMaterial>();
  function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }
  function shape(
    g: T.Object3D,
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    round = false,
    map?: T.Texture,
  ) {
    const key = round ? "sphere" : [w, h, d].join();
    if (!geometries.has(key))
      geometries.set(
        key,
        round
          ? new T.SphereGeometry(0.5, 18, 14)
          : new RoundedBoxGeometry(
              w,
              h,
              d,
              1,
              Math.min(0.065, w / 4, h / 4, d / 4),
            ),
      );
    const materialKey = c + (map?.uuid ?? "");
    if (!materials.has(materialKey))
      materials.set(
        materialKey,
        new T.MeshStandardMaterial({
          color: c,
          map: map ?? null,
          roughness: 0.82,
        }),
      );
    const mesh = new T.Mesh(geometries.get(key), materials.get(materialKey));
    mesh.position.set(x, y, z);
    if (round) mesh.scale.set(w, h, d);
    g.add(mesh);
    return mesh;
  }
  const cream = "#fff2dd",
    brown = "#6b4337",
    wood = "#c78956",
    leaf = "#468665",
    ink = "#303446",
    gold = "#ffbb46",
    red = "#de6849";
  const body = group(scene),
    pivot = group(body);
  const character = new Character(pivot);
  let resident: Resident | undefined;
  let ready = false;
  const still = s.reduce || controls;
  let closed = false;
  let pending: number | undefined;
  function invalidate() {
    if (!still || closed || document.hidden || pending !== undefined) return;
    pending = requestAnimationFrame((time) => {
      pending = undefined;
      render(time);
    });
  }
  orbit.addEventListener("change", invalidate);
  if (character && !controls)
    live.current = (state) => {
      const female = state.gender === "female";
      void character
        .apply(female, state.appearance ?? {}, !!state.slots.wear)
        .then((ok) => {
          if (ok) {
            headBone = body.getObjectByName("Head");
            ready = true;
            invalidate();
            canvas.dataset.ready = female ? "female" : "male";
          }
        })
        .catch((e) => {
          if (!closed) {
            console.error(e);
            fail();
          }
        });
    };
  const shade = group(scene);
  finish.contact(shade, 1.33, 0.91);
  const furniture = group(scene);
  const enlarged = level(totals(s)[6]).n >= 20;
  const layout = a[10],
    fabric = finishColor(s, "sofa");
  const base = preset(layout);
  const positions = s.room ?? base;
  const kit = s.roomKit ?? {};
  const hidden = kit.hidden ?? [];
  const plan = layoutFor(layout, positions, a[43] !== 3, kit);
  const { sign } = plan,
    deskX = base.desk.x;
  const groups = {
    bed: group(furniture),
    desk: group(furniture),
    sofa: group(furniture),
    plant: group(furniture),
    rug: group(furniture),
  };
  for (const id of pieces) {
    const p = positions[id];
    groups[id].visible = !hidden.includes(id);
    groups[id].position.set(p.x, 0, p.z);
    groups[id].rotation.y = (p.turn * Math.PI) / 2;
  }
  const gear = equipment(s.slots, hidden);
  const libraryBooks = new T.Group();
  const phoneDock = new T.Group();
  const supports = group(groups.desk);

  const sofa = groups.sofa,
    bed = groups.bed,
    desk = group(groups.desk, -deskX, 0, 1.74),
    chair = group(groups.desk, 0, 0, 1.45),
    rug = group(groups.rug, 0, 0, -0.64),
    greenery = groups.plant;
  rug.scale.y = 0.12;

  chair.visible = !hidden.includes("chair");
  const mounts = {} as Record<Surface, T.Group>;
  const materialsOwned: T.Material[] = [];
  function coat(node: T.Object3D, key: import("./room/items").DesignKey) {
    const type = kit.materials?.[key];
    if (!type || type === "matte") return;
    function tint(o: T.Object3D) {
      if (o !== node && (o.userData.itemKey || o === chair)) return;
      if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial) {
        const m = o.material.clone();
        m.roughness = type === "metal" ? 0.36 : 0.48;
        m.metalness = type === "metal" ? 0.38 : 0.04;
        materialsOwned.push(m);
        o.material = m;
      }
      o.children.forEach(tint);
    }
    tint(node);
  }
  const assets = library();

  const { batch } = assets;
  const items = new Map<ItemKey, T.Group>();
  const zones = new Map<T.Object3D, Zone>([
    [sofa, "sofa"],
    [greenery, "plant"],
  ]);
  function place(...args: Parameters<typeof assets.place>) {
    const [parent, id, x, y, z, scale, yaw, style] = args;
    const zone = zones.get(parent) ?? "desk";
    const key: ItemKey = parent.userData.placementKey ?? `${zone}.${id}`;
    if (hidden.includes(key)) return;
    for (let o: T.Object3D | null = parent; o; o = o.parent) {
      if (
        !o.visible &&
        (o === chair || Object.values(groups).includes(o as T.Group))
      )
        return;
    }
    const accent = s.roomColors?.[colorKey(s, key)] ?? style?.accent;
    const node = assets.place(parent, id, x, y, z, scale, yaw, {
      ...style,
      variant: variantOf(s, key),
      accent,
    });
    if (controls || kit.materials?.[key] || parent.userData.placementKey) {
      node.userData.itemKey = key;
      items.set(key, node);
      batch(node);
      coat(node, key);
    }
    return node;
  }

  const surfaces: T.Texture[] = [];
  {
    const decor = s.decor ?? original;
    finish.contact(bed, 3.54, 1.8);
    finish.contact(sofa, 2.52, 1.48);
    finish.contact(groups.desk, 2.92, 1.57);
    finish.contact(chair, 0.92, 0.82);
    if (a[43] !== 3) finish.contact(groups.plant, 1, 0.88);
    shape(furniture, wood, 0, -0.17, 0, enlarged ? 7.92 : 6.84, 0.3, 6);
    for (let i = 0; i < 15; i++)
      shape(
        furniture,
        ["#e7b078", "#f1d0a1", "#b8815b", "#d99c67"][a[12]],
        0,
        -0.035,
        (i - 7) * 0.4,
        enlarged ? 7.9 : 6.82,
        0.07,
        0.396,
        false,
        finish.wood,
      );
    const rear = group(furniture, 0, 0, -0.495);
    const left = group(furniture, -0.57);
    zones.set(rear, "rear");
    zones.set(left, "left");
    const lights = group(furniture);
    if (controls) {
      const updateVisibility = () => {
        rear.visible = camera.position.z >= -0.05;
        left.visible = camera.position.x >= -0.05;
        lights.visible = orbit.getPolarAngle() > 0.35;
      };
      updateVisibility();
      orbit.addEventListener("change", updateVisibility);
    }
    const rearMap = wallpaper(decor.rear, 6.84),
      leftMap = wallpaper(decor.left, 6);
    if (rearMap) surfaces.push(rearMap);
    if (leftMap) surfaces.push(leftMap);
    shape(
      rear,
      finishColor(s, "rear"),
      0,
      1.55,
      -2.43,
      6.84,
      3.15,
      0.15,
      false,
      rearMap,
    );
    shape(
      left,
      finishColor(s, "left"),
      -2.78,
      1.55,
      0,
      0.15,
      3.15,
      6,
      false,
      leftMap,
    );
    const cloth = color(a, 35),
      timber = color(a, 39);
    if (a[34] !== 3) {
      const width = a[34] === 2 ? 2.45 : 3.37;
      shape(rug, cream, 0, 0.026, 0.64, width, 0.04, 2.38, a[34] !== 1);
      shape(
        rug,
        finishColor(s, "rug"),
        0,
        0.041,
        0.64,
        width - 0.18,
        0.039,
        2.19,
        a[34] !== 1,
      );
      for (const k of [-1, 1])
        for (let i = -3; i <= 3; i++)
          shape(
            rug,
            cream,
            i * 0.223,
            0.062,
            0.64 + k * (0.856 - 0.014 * i * i),
            i % 2 ? 0.052 : 0.118,
            0.009,
            i % 2 ? 0.052 : 0.118,
          ).rotation.y = 0.785;
    }
    const night = hour < 6 || hour > 19;
    const { w, h, y, z } = windowBounds(decor);
    const trim = finishColor(s, "trim");
    const glass = landscape(decor, night, a[37], a[13], trim);
    surfaces.push(glass);
    const pane = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: glass, alphaTest: 0.5 }),
    );
    pane.userData.unique = true;
    pane.rotation.y = Math.PI / 2;
    pane.position.set(-2.6, y, z);
    left.add(pane);
    if (decor.shape !== "oval")
      shape(left, trim, -2.54, y - h / 2, z, 0.33, 0.1, w + 0.17);
    if (a[36] === 2) {
      for (let j = 0; j < 5; j++)
        shape(
          left,
          trim,
          -2.53,
          y + h / 2 - 0.05 - j * 0.09,
          z,
          0.065,
          0.067,
          w + 0.04,
        );
    } else if (a[36] < 2) {
      shape(left, timber, -2.49, y + h / 2 + 0.065, z, 0.07, 0.07, w + 0.68);
      for (const side of [-1, 1])
        for (let j = 0; j < 4; j++)
          shape(
            left,
            finishColor(s, "curtain"),
            -2.49 + 0.035 * (j % 2),
            y - 0.055,
            z + side * (w / 2 - 0.09 + 0.097 * j),
            0.11,
            h + 0.24,
            0.14,
          );
    }

    // Keep the gallery clear of the adjustable window and curtains.
    const edge = z + w / 2 + 0.32;
    if (edge < 1.29 && a[41] !== 3) {
      place(left, "photo", -2.599, 1.596, 2.331, 1.65, Math.PI / 2, {
        accent: timber,
      });
      zones.set(left, "gallery");
      place(left, "photo", -2.597, 1.313, 1.587, 1.067, Math.PI / 2, {
        accent: cloth,
      });
    }
    if (layout === 0) {
      shape(rear, timber, 0, 3, -2.3, 6.82, 0.2, 0.19);
      shape(left, timber, -2.64, 3, 0, 0.17, 0.2, 6);
      for (const x of [-3.1, 3.16])
        shape(rear, timber, x, 2.6, -2.27, 0.14, 1.04, 0.15).rotation.z =
          x < 0 ? -0.75 : 0.75;
    } else if (layout === 1) {
      for (const x of [-3.12, -2.65, 2.65, 3.12])
        shape(rear, ink, x, 1.57, -2.32, 0.055, 3.1, 0.07);
      for (const y of [2.78, 2.89])
        shape(rear, ink, 0, y, -2.31, 6.8, 0.046, 0.057);
    } else {
      shape(rear, timber, 2.52, 1.98, -2.28, 1.42, 1.53, 0.1);
      for (let i = 0; i < 5; i++) {
        const x = 2.02 + i * 0.25;
        shape(
          rear,
          [red, gold, leaf, ink, "#548db8"][i],
          x,
          2.27,
          -2.2,
          0.18,
          0.49,
          0.07,
        );
        shape(rear, brown, x, 1.69, -2.19, 0.06, 0.47, 0.06);
        shape(rear, cream, x, 1.93, -2.19, 0.12, 0.15, 0.07);
      }
      shape(rear, wood, 2.52, 1.4, -2.17, 1.45, 0.09, 0.28);
    }
    shape(rear, cream, 0, 0.108, -2.31, 6.65, 0.19, 0.076);
    shape(left, cream, -2.66, 0.108, 0, 0.077, 0.19, 5.78);
    if (a[38] !== 2) {
      const count = a[38] ? 7 : 22;
      for (let j = 0; j < count; j++)
        shape(
          rear,
          a[38] ? cream : timber,
          -3.16 + (j * 6.32) / (count - 1),
          0.54,
          -2.319,
          0.046,
          0.83,
          0.035,
        );
      shape(rear, timber, 0, 0.963, -2.32, 6.65, 0.063, 0.071);
    }
    if (a[41] !== 3) {
      const art = group(rear, layout === 1 ? 1.22 : -1.23, 1.56, -2.246);
      shape(art, timber, 0, 0, 0, 1.117, 0.931, 0.069);
      shape(art, cream, 0, 0, 0.042, 1.013, 0.825, 0.033);
      if (!a[41]) {
        for (let j = -2; j <= 2; j++)
          shape(
            art,
            j % 2 ? leaf : cloth,
            j * 0.121,
            0.03 * Math.cos(j),
            0.068,
            0.15,
            0.489,
            0.028,
            true,
          ).rotation.z = -j * 0.4;
      } else {
        shape(art, red, 0.135, 0.098, 0.067, 0.354, 0.354, 0.029, true);
        for (const k of [-1, 1])
          shape(
            art,
            k === 1 ? cloth : gold,
            k * 0.163,
            -0.143,
            0.085 + k * 0.009,
            0.517,
            0.235,
            0.021,
            true,
          ).rotation.z = k * (a[41] === 1 ? 0.218 : 0.85);
      }
    }
    if (a[42] !== 3)
      for (let j = 0; j < (a[42] === 2 ? 2 : 1); j++) {
        const x = sign * (1.96 - j * 0.566);
        const lamp = new T.PointLight(0xffc073, night ? 5.4 : 1.75, 4, 1.65);
        lamp.position.set(x, 2.28, -1.25);
        scene.add(lamp);
        shape(lights, brown, x, 2.936, -1.25, 0.025, 0.66, 0.025);
        shape(lights, cream, x, 2.531, -1.25, 0.339, 0.339, 0.339, true);
        if (a[42] === 1)
          for (let i = 0; i < 4; i++)
            shape(
              lights,
              cloth,
              x,
              2.74 - i * 0.065,
              -1.25,
              0.21 + i * 0.093,
              0.088,
              0.21 + i * 0.093,
            );
        shape(lights, gold, x, 2.739, -1.25, 0.122, 0.106, 0.12);
      }
    shape(bed, finishColor(s, "frame"), 0, 0.137, 0, 2.52, 0.25, 1.14);
    shape(bed, cream, 0, 0.296, 0, 2.51, 0.112, 1.14);
    shape(
      bed,
      finishColor(s, "bed"),
      sign * 0.67,
      0.362,
      0,
      1.15,
      0.092,
      1.16,
      false,
      finish.linen,
    );
    shape(
      bed,
      finishColor(s, "stripe"),
      sign * 0.18,
      0.397,
      0,
      0.16,
      0.072,
      1.17,
      false,
      finish.linen,
    );
    shape(
      bed,
      finishColor(s, "pillow"),
      -sign * 0.82,
      0.391,
      0,
      0.69,
      0.15,
      0.91,
      true,
      finish.linen,
    );
    for (const side of [-1, 1]) {
      shape(
        bed,
        finishColor(s, "bed"),
        sign * 0.67,
        0.303,
        side * 0.569,
        1.14,
        0.186,
        0.056,
        false,
        finish.linen,
      );
      shape(bed, cream, sign * 0.67, 0.267, side * 0.597, 1.105, 0.014, 0.009);
    }
    for (let i = 0; i < 4; i++)
      shape(
        bed,
        finishColor(s, "bed"),
        sign * (0.34 + 0.236 * i),
        0.4,
        0,
        0.24,
        0.036,
        1.13,
        true,
        finish.linen,
      );
    shape(
      bed,
      finishColor(s, "frame"),
      -sign * 1.25,
      0.331,
      0,
      0.083,
      0.65,
      1.15,
    );

    for (const x of [0.292, 0.331, 1.067, 1.107]) {
      shape(bed, cream, sign * x, 0.417, 0, 0.019, 0.008, 1.135);
      for (const side of [-1, 1])
        shape(bed, cream, sign * x, 0.335, side * 0.599, 0.019, 0.133, 0.008);
    }
    const headboard = variantOf(s, "bed");
    if (headboard === 1) {
      shape(
        bed,
        finishColor(s, "frame"),
        -sign * 1.235,
        0.451,
        0,
        0.112,
        0.833,
        1.144,
        true,
      );
      for (const z of [-0.32, 0, 0.32])
        shape(bed, cream, -sign * 1.183, 0.61, z, 0.026, 0.057, 0.058, true);
    } else {
      if (headboard === 2)
        for (let i = -3; i <= 3; i++)
          shape(
            bed,
            finishColor(s, "frame"),
            -sign * 1.234,
            0.535,
            i * 0.135,
            0.069,
            0.432,
            0.073,
          );
      for (const z of [-0.54, 0.54]) {
        shape(
          bed,
          finishColor(s, "frame"),
          -sign * 1.235,
          0.359,
          z,
          0.105,
          0.718,
          0.099,
        );
        shape(bed, timber, -sign * 1.235, 0.72, z, 0.116, 0.082, 0.116, true);
      }
      shape(
        bed,
        finishColor(s, "frame"),
        -sign * 1.234,
        0.662,
        0,
        0.102,
        0.069,
        1.109,
      );
    }
    sofa.scale.x = a[40] === 1 ? 0.74 : 1;
    sofa.rotation.y += (sign * Math.PI) / 2;
    shape(sofa, fabric, 0, 0.32, 0, 1.85, 0.329, 0.93);
    for (const k of [-1, 1]) {
      shape(
        sofa,
        fabric,
        k * 0.392,
        0.544,
        0.077,
        0.77,
        0.169,
        0.79,
        false,
        finish.linen,
      );
      for (const j of [-1, 1])
        shape(
          sofa,
          finishColor(s, "feet"),
          k * 0.752,
          0.13,
          j * 0.314,
          0.105,
          0.26,
          0.115,
        );
    }
    shape(
      sofa,
      fabric,
      0,
      0.899,
      -0.37,
      1.85,
      0.99,
      0.24,
      false,
      finish.linen,
    );
    for (const side of [-1, 1]) {
      if (a[40] !== 2)
        shape(sofa, fabric, side * 0.83, 0.692, 0.02, 0.22, 0.535, 0.95);
      if (a[44] === 2 || (a[44] === 1 && side === 1)) continue;
      shape(
        sofa,
        side < 0 && !s.roomColors?.[colorKey(s, "cushions")]
          ? cream
          : finishColor(s, "cushions"),
        side * 0.5,
        0.936,
        -0.133,
        0.483,
        0.601,
        0.2,
      ).rotation.z = side * 0.19;
    }
    shape(
      desk,
      finishColor(s, "desk"),
      deskX,
      0.87,
      -1.74,
      2.1,
      0.14,
      0.94,
      false,
      finish.wood,
    );
    supports.position.set(-deskX, 0, 1.74);
    const deskStyle = variantOf(s, "desk");
    if (deskStyle === 1) {
      for (const x of [-0.87, 0.87])
        for (const z of [-0.297, 0.297])
          shape(
            supports,
            finishColor(s, "legs"),
            deskX + x,
            0.406,
            -1.74 + z,
            0.108,
            0.812,
            0.109,
          );
    } else {
      if (deskStyle === 2) {
        shape(
          supports,
          finishColor(s, "legs"),
          deskX,
          0.563,
          -2.059,
          1.748,
          0.399,
          0.085,
        );
        shape(desk, timber, deskX, 0.845, -1.27, 2.067, 0.049, 0.016);
      }
      for (const dx of [-0.87, 0.87])
        shape(
          supports,
          finishColor(s, "legs"),
          deskX + dx,
          0.405,
          -1.74,
          0.105,
          0.81,
          0.72,
        );
    }
    const seatStyle = variantOf(s, "chair");
    shape(chair, finishColor(s, "chair"), 0, 0.3, 0, 0.52, 0.104, 0.52);
    if (seatStyle) {
      for (const side of [-1, 1]) {
        for (const z of [-0.183, 0.183])
          shape(
            chair,
            finishColor(s, "base"),
            side * 0.192,
            0.132,
            z,
            0.048,
            0.264,
            0.05,
          );
        if (seatStyle === 2)
          shape(
            chair,
            finishColor(s, "base"),
            side * 0.192,
            0.023,
            0,
            0.061,
            0.046,
            0.508,
          );
      }
    } else {
      shape(chair, finishColor(s, "base"), 0, 0.15, 0, 0.115, 0.3, 0.115);
      shape(chair, finishColor(s, "base"), 0, 0.036, 0, 0.46, 0.072, 0.46);
    }
    place(chair, "backrest", 0, 0, 0, 1, 0, {
      accent: finishColor(s, "chair"),
    });
    place(supports, "drawers", deskX + 0.613, 0.055, -1.74, 1, 0, {
      accent: finishColor(s, "desk"),
    });

    desk.add(phoneDock);
    if (s.slots[4] !== rewards[4][2])
      place(phoneDock, "phone", deskX + 0.562, 0.94, -1.778, 0.847, -0.25);
    if (!s.slots[2]) place(desk, "computer", deskX, 0.94, -1.927);
    if (gear.items.has("computer")) place(desk, "keyboard", deskX, 0.94, -1.4);
    if (a[43] === 0)
      place(greenery, "palm", 0, 0, 0, 1.56, 0, {
        accent: finishColor(s, "plant"),
      });

    if (a[43] === 1 || a[43] === 2)
      place(greenery, a[43] === 1 ? "cactus" : "bouquet", 0, 0, 0, 1.55, 0, {
        accent: finishColor(s, "plant"),
      });
    place(rear, "shelf", 0, 2.215, -2.14, 1, 0, { accent: timber });

    mounts.desk = group(desk, deskX, 0.94, -1.74);
    mounts.shelf = group(rear, 0, 2.215, -2.14);
    mounts.wall = group(rear, 0, 0, -2.207);
    if (kit.cabinet) {
      const { x, z, turn } = kit.cabinet;
      const stand = group(furniture, x, 0, z);
      stand.rotation.y = (turn * Math.PI) / 2;
      zones.set(stand, "extra");
      place(stand, "drawers", 0, 0, 0, 1.02);
      shape(stand, timber, 0, 0.736, 0, 0.704, 0.058, 0.694);
      finish.contact(stand, 1.02, 0.92);
      stand.userData.itemKey = cabinetKey;
      items.set(cabinetKey, stand);
      mounts.cabinet = group(stand, 0, 0.765, 0);
    }
    const placed = placements(s);
    for (const [key, p] of Object.entries(placed) as [ItemKey, Spot][]) {
      const support = mounts[p.surface];
      const anchor = key === "rear.books" ? libraryBooks : new T.Group();
      support.add(anchor);
      anchor.userData.placementKey = key;
      anchor.position.set(
        p.x,
        p.surface === "wall" ? p.z : 0,
        p.surface === "wall" ? 0 : p.z,
      );
      anchor.rotation.y = (p.turn * Math.PI) / 2;
      place(anchor, assetOf(key), 0, 0, 0, itemScale(key));
      if (p.surface !== "wall") finish.contact(anchor, 0.39, 0.33);
    }
    if (s.slots.award && !hidden.includes("rear.shelf"))
      place(rear, "trophy", -1.829, 2.215, -2.132, 0.72);
    if (a[44] !== 2) place(sofa, "bear", 0.594, 0.63, 0.183, 1.02, -0.39);
    if (a[44] === 0)
      place(sofa, "bolster", -0.587, 0.782, 0.161, 0.84, Math.PI / 2);

    for (const [slot, item] of Object.entries(s.slots)) {
      if (["wear", "action"].includes(slot)) continue;
      const pos: Record<string, number[]> = {
        "0": [sign * 1.35, 0, 2.55],
        "1": [-sign * 1.28, 0, 2.75],
        "2": [deskX, 0.95, -1.8],
        "3": [0.99, 2.22, -2.12],
        "4": [-0.34, 2.22, -2.12],
        "5": [2.23, 1.68, -2.27],
        "6": [sign * 2.98, 0, 0.24],
        award: [0.34, 2.22, -2.12],
      };
      if (
        !pos[slot] ||
        (hidden.includes("rear.shelf") && ["3", "4", "award"].includes(slot))
      )
        continue;
      const g = group(
        slot === "2" ? desk : pos[slot][1] > 0 ? rear : furniture,
        ...(pos[slot] as [number, number, number]),
      );
      g.name = item;

      g.userData.rewardSlot = slot;
      const rank = rewards[+slot]?.indexOf(item) ?? 0;

      const model =
        slot === "1" && rank < 0
          ? "guitar"
          : rewardModels[slot][Math.max(rank, 0)];
      // Slots with a shared model must stay independently selectable.
      zones.set(g, rewardZone(slot, model));
      if (slot === "0" || slot === "1" || (slot === "6" && rank !== 1)) {
        const p = plan.floor[slot];
        g.userData.floorSlot = slot;
        g.position.set(p.x, 0, p.z);
        g.rotation.y = (p.turn * Math.PI) / 2;
      }
      if (slot === "6" && rank === 1) {
        rear.add(g);
        g.position.set(layout === 1 ? 2.54 : -2.569, 1.023, -2.209);
      }
      if (slot === "5")
        g.position.set(
          layout === 2 ? -2.41 : 2.5,
          layout === 1 ? 1.93 : 1.955,
          -2.184,
        );
      if (slot === "2")
        g.position.set(deskX, 0.94, rank === 0 ? -1.837 : -1.998);
      const scale =
        slot === "6"
          ? rank === 1
            ? 1.77
            : rank === 2
              ? 1
              : 1.55
          : model === "dualMonitors"
            ? 1.04
            : 1;
      place(g, model, 0, 0, 0, scale, 0, rank === 3 ? { accent: leaf } : {});
      if (slot === "3" && rank === 3) place(g, "stack", 0, 0.398, 0, 0.81);
      if (slot === "0" || slot === "1" || (slot === "6" && rank !== 1))
        finish.contact(
          g,
          slot === "0" ? 1.07 : 0.86,
          slot === "1" ? 0.49 : 0.84,
        );
      if (slot === "6" && rank === 2) {
        const bulb = new T.PointLight(0xffcc88, night ? 2 : 0.65, 2.9);
        bulb.position.y = 1.285;
        g.add(bulb);
      }
      batch(g);
    }
    for (const node of [
      supports,
      libraryBooks,
      phoneDock,
      bed,
      sofa,
      desk,
      chair,
      greenery,
      rug,
      rear,
      left,
      lights,
      furniture,
    ])
      batch(node);
    for (const id of pieces) coat(groups[id], id);
    coat(chair, "chair");
  }
  const book = group(pivot),
    page = group(book, 0, 0.03, 0);
  shape(book, "#285663", 0, -0.023, 0, 0.49, 0.052, 0.317);
  for (const side of [-1, 1]) {
    shape(book, cream, side * 0.116, 0.009, 0, 0.227, 0.036, 0.298);
    for (let i = 0; i < 4; i++)
      shape(
        book,
        "#bca28a",
        side * 0.116,
        0.028,
        i * 0.045 - 0.07,
        0.154,
        0.003,
        0.008,
      );
  }
  shape(page, cream, 0.112, 0, 0, 0.224, 0.009, 0.29);
  book.rotation.x = -0.58;
  const phone = group(pivot);
  shape(phone, "#274557", 0, 0, 0, 0.151, 0.277, 0.032);
  shape(phone, ink, -0.04, 0.096, 0.018, 0.052, 0.054, 0.009);
  shape(phone, "#90aec0", -0.04, 0.096, 0.024, 0.024, 0.024, 0.008, true);
  shape(phone, "#dff4ff", 0, 0, -0.018, 0.131, 0.241, 0.006);
  const feed = ["#4389bd", "#48a78c", "#cd705d", "#d09c47"].map((c, i) =>
    shape(phone, c, 0, 0, -0.023, i % 2 ? 0.079 : 0.11, 0.035, 0.005),
  );
  const dreams =
    controls || s.reduce ? undefined : sleepLetters(scene);
  let headBone: T.Object3D | undefined;
  const pencil = group(pivot);
  shape(pencil, gold, 0, 0, 0, 0.026, 0.267, 0.026).rotation.z = 0.42;
  const paper = group(desk, deskX, 0.999, -1.416);
  shape(paper, cream, 0, 0, 0, 0.535, 0.009, 0.248);
  book.visible = phone.visible = pencil.visible = paper.visible = false;
  const pointer = new T.Vector2();
  canvas.onpointerdown = (e) => pointer.set(e.clientX, e.clientY);
  canvas.onclick = (e) => {
    if (pointer.distanceTo(new T.Vector2(e.clientX, e.clientY)) > 6) return;
    const rect = canvas.getBoundingClientRect(),
      ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((e.clientY - rect.top) / rect.height) * 2,
      ),
      camera,
    );
    // Skinning changes the bounds after each pose. Refresh only on taps.
    const targets: T.Mesh[] = [];
    scene.traverseVisible((o) => {
      if (!(o instanceof T.Mesh)) return;
      if (o instanceof T.SkinnedMesh) o.computeBoundingSphere();
      targets.push(o);
    });
    const contact = ray.intersectObjects(targets, false)[0];
    let hit: T.Object3D | null = contact?.object;
    while (hit) {
      if (hit instanceof T.SkinnedMesh || hit === book || hit === phone) {
        if (!s.reduce) resident?.interact(performance.now());
        return;
      }
      if (!controls && !s.reduce && resident) {
        if (hit === bed) {
          resident.request(
            bed.worldToLocal(contact.point).x * sign > 0.36 ? "rest" : "sleep",
          );
          return;
        }
        if (hit === sofa || hit === libraryBooks) {
          resident.request("read");
          return;
        }
        if (hit === rug || hit === phoneDock) {
          resident.request(
            hit === rug && gear.items.has("stretch") ? "stretch" : "phone",
          );
          return;
        }
        if (hit === groups.desk) {
          if (gear.items.has("pencil")) resident.request("draw");
          else if (gear.items.has("computer")) resident.request("work");
          else if (s.slots[2]) select(s.slots[2]);
          else resident.request("phone");
          return;
        }
      }
      if (hit.name) {
        select(hit.name);
        break;
      }
      hit = hit.parent;
    }
  };
  if (controls) {
    body.visible = shade.visible = false;
    bed.scale.y = chair.scale.y = 1.35;
    sofa.scale.y = 0.76;
  }
  const stopDrag = controls
    ? enableDrag(
        canvas,
        camera,
        scene,
        groups,
        chair,
        items,
        mounts,
        s,
        positions,
        layout,
        a[43] !== 3,
        controls,
        invalidate,
      )
    : undefined;
  if (controls)
    controls.inventory(
      Array.from(items.keys(), (key) => ({
        key,
        zone: key.split(".")[0] as Zone,
        label: key === cabinetKey ? "Тумбочка" : assetNames[assetOf(key)],
      })),
    );
  function resize() {
    invalidate();
    const w = root.clientWidth,
      h = root.clientHeight;
    if (!w || !h) return;
    // Keep phone-sized rooms at display density and bound GPU memory on large screens.
    const ratio = Math.min(window.devicePixelRatio || 1, Math.sqrt(1_800_000 / (w * h)));
    const size = controls
        ? Math.max(
            3.75 + 0.65 * Math.sin(orbit.getPolarAngle()),
            ((3.7 + 1.25 * Math.abs(Math.sin(2 * orbit.getAzimuthalAngle()))) *
              h) /
              w,
          )
        : Math.max(3.86, (4.86 * h) / w);

    camera.top = size;
    camera.bottom = -size;
    camera.right = (size * w) / h;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    if (
      renderer.getPixelRatio() !== ratio ||
      canvas.width !== Math.floor(w * ratio) ||
      canvas.height !== Math.floor(h * ratio)
    ) {
      renderer.setDrawingBufferSize(w, h, ratio);
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
    }
  }
  if (controls) orbit.addEventListener("change", resize);
  const observer = new ResizeObserver(resize);
  observer.observe(root);
  window.addEventListener("resize", resize);
  resize();
  const viewer = new T.Vector3();
  let last = 0;
  const render = (time: number) => {
    if (!still && time - last < 30) return;
    const elapsed = last ? (time - last) / 1000 : 0;
    const dt = Math.min(0.1, elapsed);
    last = time;
    if (ready) {
      resident ??= new Resident(
        plan,
        gear,
        !s.reduce && greet(performance.now()),
        Math.random,
        character.hipDelta,
      );
      const r = resident;
      const active = !s.reduce;
      if (active) r.tick(dt, elapsed);
      camera.getWorldDirection(viewer).negate();
      const f = character.animate(r, active ? dt : 0, viewer)!;
      body.position.set(f.x, f.y + 0.006, f.z);
      body.rotation.set(f.tilt, f.yaw, 0, "YXZ");
      pivot.position.y = -f.hip;
      shade.position.set(f.x, 0, f.z);
      shade.scale.setScalar(1 - ease(f.lie, 0, 0.24));
      chair.position.z = 1.45 - 0.58 * f.slide;
      chair.scale.y = bed.scale.y = f.seat / 0.352;
      sofa.scale.y = f.seat / 0.6285;
      desk.position.y = f.seat - 0.48;
      supports.scale.y = 1 + desk.position.y / 0.8;
      phoneDock.visible = r.activity !== "phone" || f.grip <= 0.07;
      book.visible = r.activity === "read" && f.grip > 0.05;
      book.position.set(0, f.hip + 0.493, 0.442);
      book.scale.setScalar(ease(f.grip, 0.05, 0.68));
      page.rotation.z = Math.PI * f.page;
      phone.visible = r.activity === "phone" && f.grip > 0.07;
      phone.position.copy(f.phone);
      phone.quaternion.copy(f.phoneRotation);
      phone.scale.setScalar(ease(f.grip, 0.07, 0.26));
      if (phone.visible)
        feed.forEach((card, i) => {
          const y = (((i + f.scroll) % 4) - 2) * 0.066;
          card.position.y = y;
          card.scale.y = 1 - ease(Math.abs(y), 0.088, 0.118);
          card.visible = card.scale.y > 0;
        });
      dreams?.update(headBone, r.time, r.activity === "sleep" ? f.lie : 0);
      pencil.visible = paper.visible = r.activity === "draw" && f.grip > 0.07;
      pencil.position.set(
        -0.173 + 0.059 * Math.sin(r.time * 3),
        f.hip + 0.49,
        0.514 + 0.022 * Math.cos(4 * r.time - 1),
      );
      pencil.scale.setScalar(f.grip);
      const status = r.reaction
        ? "react-" + r.reaction
        : r.activity + "-" + r.phase;
      if (canvas.dataset.motion !== status) canvas.dataset.motion = status;
    }
    renderer.render(scene, camera);
  };
  function visibility() {
    last = 0;
    if (still) {
      if (pending !== undefined) cancelAnimationFrame(pending);
      pending = undefined;
      invalidate();
    } else renderer.setAnimationLoop(document.hidden ? null : render);
  }
  document.addEventListener("visibilitychange", visibility);
  visibility();
  return () => {
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("resize", resize);
    closed = true;
    if (pending !== undefined) cancelAnimationFrame(pending);
    live.current = null;
    character?.dispose();
    renderer.setAnimationLoop(null);
    observer.disconnect();
    stopDrag?.();
    orbit.dispose();
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    scene.traverse((o) => {
      if (o instanceof T.Mesh && o.userData.unique) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    dreams?.dispose();
    for (const m of materialsOwned) m.dispose();
    assets.dispose();
    surfaces.forEach((t) => t.dispose());
    finish.dispose();
    // The next renderer reuses this canvas and its WebGL context.
    const context = renderer.getContext();
    context.pixelStorei(context.UNPACK_FLIP_Y_WEBGL, false);
    context.pixelStorei(context.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    renderer.dispose();
    canvas.removeEventListener("webglcontextlost", fail);
  };
}
export default function Scene(props: Props) {
  const live = useRef<((state: State) => void) | null>(null);
  const root = useRef<HTMLDivElement>(null),
    [failed, fail] = useState(false),
    [reset, set] = useState(0);
  const { s } = props;
  useEffect(() => {
    if (failed) return;
    try {
      return build(root.current!, props, () => fail(true), live);
    } catch (error) {
      console.warn(error);
      fail(true);
    }
  }, [
    s.look.join(),
    JSON.stringify(s.room),
    JSON.stringify(s.roomColors),
    JSON.stringify(s.roomVariants),
    JSON.stringify(s.roomKit),
    JSON.stringify(s.decor),
    !!props.controls,
    JSON.stringify(s.slots),
    s.reduce,
    reset,
    failed,
  ]);
  useEffect(() => {
    live.current?.(s);
  }, [s, reset, failed]);
  return (
    <div className="scene">
      <div ref={root} hidden={failed} />
      {failed ? (
        <article>
          Облегчённый режим · {s.user}
          <p>
            {unlocked(s).map((i) => (
              <button key={i} onClick={() => props.select(i)}>
                {i}
              </button>
            ))}
          </p>
        </article>
      ) : props.controls ? null : (
        <button aria-label="Вернуть камеру" onClick={() => set(reset + 1)}>
          <RotateCcw size={17} />
        </button>
      )}
    </div>
  );
}
