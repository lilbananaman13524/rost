import { footwear } from "./shoes";
import { createMotion } from "../room/motion";
import type { Resident } from "../room/behavior";
import { wardrobe } from "../wardrobe/runtime";
import { surface } from "./render";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { assetURL, choice, type Appearance } from "./library";
type Mesh = T.SkinnedMesh<T.BufferGeometry, T.MeshStandardMaterial>;
type Index = Record<string, Record<string, [number, number]>>;
const loader = new GLTFLoader();
const bases = new Map<string, ReturnType<typeof loadBase>>();
const cuts = new Map<string, Promise<Record<string, T.BufferGeometry>>>();
async function file(path: string) {
  const response = await fetch(assetURL(path));
  if (!response.ok) throw Error(path + " " + response.status);
  return response;
}
type Bodies = {
  slots: Record<string, number>;
  options: Record<
    string,
    {
      height: number;
      hip: number;
      offset: number;
      bones: Record<string, number[]>;
    }
  >;
};
async function loadBase(name: string) {
  const [asset, index, bytes, bodies, shapes] = await Promise.all([
    loader.loadAsync(assetURL(name + ".glb")),
    file(name + ".json").then((r) => r.json() as Promise<Index>),
    file(name + ".bin").then((r) => r.arrayBuffer()),
    file(name + ".body.json").then((r) => r.json() as Promise<Bodies>),
    file(name + ".body.bin").then((r) => r.arrayBuffer()),
  ]);
  return {
    bodies,
    shapes: new Int16Array(shapes),
    model: asset.scene,
    index,
    delta: new Int16Array(bytes),
  };
}
function base(name: string) {
  let p = bases.get(name);
  if (!p) {
    p = loadBase(name);
    bases.set(name, p);
    p.catch(() => bases.delete(name));
  }
  return p;
}
async function haircut(id: string) {
  let p = cuts.get(id);
  if (!p) {
    p = loader.loadAsync(assetURL(id + ".glb")).then(({ scene }) => {
      const geo: Record<string, T.BufferGeometry> = {};
      scene.traverse((o) => {
        if (o instanceof T.SkinnedMesh) {
          geo[o.userData.slot] = o.geometry;
          if (
            o.skeleton.bones[19].name !== "Head" ||
            o.skeleton.bones[9].name !== "Chest"
          )
            throw Error("Несовместимая привязка " + id);
        }
      });
      if (!geo.locks) throw Error("Нет прядей " + id);
      return geo;
    });
    cuts.set(id, p);
    p.catch(() => cuts.delete(id));
  }
  return p;
}
const ids = [
  "eyes",
  "face",
  "head",
  "lips",
  "ears",
  "iris",
  "pupil_L",
  "pupil_R",
  "lids",
];
const pigment = (hex: string, reference: string) =>
  new T.Color("#" + hex).multiply(
    new T.Color().setRGB(
      ...(new T.Color("#" + reference).toArray().map((c) => 1 / c) as [
        number,
        number,
        number,
      ]),
    ),
  );
function hairMaterial(src: T.MeshStandardMaterial) {
  const mat = src.clone();
  // Preserve the painted luminance profile from roots to highlights, including dyed and pale shades.
  mat.customProgramCacheKey = () => "dyed";
  mat.onBeforeCompile = (shader, renderer) => {
    src.onBeforeCompile(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
    float relief=dot(diffuseColor.rgb,vec3(.32,.54,.14));
    diffuseColor.rgb=diffuse * pow(max(.0002,relief / max(.0001,dot(diffuse,vec3(.32,.54,.14)))),.62);`,
    );
  };
  return mat;
}
type Instance = Awaited<ReturnType<typeof instantiate>>;
async function instantiate(female: boolean) {
  const { model, index, delta, bodies, shapes } = await base(
    female ? "Lina" : "Mika",
  );
  const root = clone(model);
  const part: Record<string, Mesh> = {},
    original: Record<string, T.BufferGeometry> = {};
  const bones: Record<string, T.Bone> = {},
    rest: Record<string, T.Quaternion> = {};
  const owned: T.BufferGeometry[] = [];
  const materials: T.Material[] = [];
  root.traverse((obj) => {
    if (obj instanceof T.Bone) {
      bones[obj.name] = obj;
      rest[obj.name] = obj.quaternion.clone();
    }
    if (!(obj instanceof T.SkinnedMesh)) return;
    const mesh = obj as Mesh,
      k = mesh.userData.slot;
    part[k] = mesh;
    original[k] = mesh.geometry;
    mesh.frustumCulled = false;
    if (ids.includes(k) || k in bodies.slots) {
      mesh.geometry = mesh.geometry.clone();
      owned.push(mesh.geometry);
    }
    mesh.material = mesh.material.clone();
    surface(k, mesh.material);
    materials.push(mesh.material);
  });
  root.updateMatrixWorld(true);
  const joints = Object.entries(bones).map(([name, bone]) => ({
    name,
    bone,
    rest: bone.position.clone(),
    inverse: new T.Matrix3().setFromMatrix4(bone.parent!.matrixWorld).invert(),
  }));
  const dimensions = { height: 0, hip: 0 };
  let activeBuild = "body0";
  function fit(id: string) {
    if (id === activeBuild) return;
    motion?.resetHands();
    clothes.restoreArms();
    const preset = bodies.options[id];
    for (const { name, bone, rest, inverse } of joints) {
      bone.position
        .copy(rest)
        .add(
          new T.Vector3().fromArray(preset.bones[name]).applyMatrix3(inverse),
        );
    }
    let i = preset.offset;
    for (const [slot, count] of Object.entries(bodies.slots)) {
      const g = part[slot].geometry,
        attr = g.getAttribute("position");
      if (attr.count !== count) throw Error("Несовместимая сетка " + slot);
      const source = original[slot].getAttribute("position").array;
      for (let j = 0; j < count * 3; j++)
        attr.array[j] = source[j] + (id === "body0" ? 0 : shapes[i++] / 100000);
      attr.needsUpdate = true;
      if (id === "body0")
        g.getAttribute("normal").array.set(
          original[slot].getAttribute("normal").array,
        );
      else g.computeVertexNormals();
      g.getAttribute("normal").needsUpdate = true;
      g.computeBoundingSphere();
    }
    dimensions.height = preset.height;
    dimensions.hip = preset.hip;
    activeBuild = id;
    motion?.refit();
  }
  const shoes = footwear(bones, part.kicks);
  const clothes = wardrobe(part, female);
  const colored = hairMaterial(part.locks.material);
  materials.push(colored);
  const stock = part.locks.material;
  let prev = "",
    style = "",
    closed = 0;
  let eyelids: Index[string] = {};
  // The imported blink already collapses the eye aperture. Fade out vertical
  // sculpt offsets during closure so the two rims meet at the same seam.
  function closure(amount: number) {
    if (amount === closed) return;
    for (const [k, [offset, count]] of Object.entries(eyelids)) {
      const attr = part[k].geometry.getAttribute("position");
      for (let i = offset / 2; i < offset / 2 + count * 4; i += 4) {
        const n = delta[i];
        attr.setY(
          n,
          attr.getY(n) + ((closed - amount) * delta[i + 2]) / 500000,
        );
      }
      attr.needsUpdate = true;
    }
    for (const k of ["iris", "eyes", "pupil_L", "pupil_R"])
      part[k].visible = amount < 0.93;
    closed = amount;
  }
  function update(a: Appearance, rewardGlasses = false) {
    fit(choice(a, "body", female).id);
    const signature = ["face", "nose", "eyes", "lips", "brows"]
      .map((k) => a[k as keyof Appearance])
      .join("|");
    if (signature !== prev) {
      closure(0);
      eyelids = index[choice(a, "eyes", female).id] ?? {};
      prev = signature;
      const modified = new Set<string>();
      for (const k of ids) {
        const geometry = part[k].geometry;
        const position = geometry.getAttribute("position") as T.BufferAttribute;
        position.copy(
          original[k].getAttribute("position") as T.BufferAttribute,
        );
        position.needsUpdate = true;
        (geometry.getAttribute("normal") as T.BufferAttribute).copy(
          original[k].getAttribute("normal") as T.BufferAttribute,
        );
        geometry.getAttribute("normal").needsUpdate = true;
      }
      for (const key of ["face", "nose", "eyes", "lips", "brows"] as const) {
        for (const [k, [offset, count]] of Object.entries(
          index[choice(a, key, female).id] ?? {},
        )) {
          const arr = part[k].geometry.getAttribute("position").array;
          for (let i = offset / 2; i < offset / 2 + count * 4; i += 4) {
            const n = delta[i] * 3;
            for (let j = 0; j < 3; j++) arr[n + j] += delta[i + j + 1] / 500000;
          }
          modified.add(k);
        }
      }
      for (const k of modified) {
        const g = part[k].geometry;
        g.computeVertexNormals();
        g.computeBoundingSphere();
      }
    }
    const tone = pigment(choice(a, "skin", female).id, "e9a47b");
    // Compensate for the painted highlights at the ends of the skin palette.
    tone.multiplyScalar(
      1 +
        0.38 * (1 - T.MathUtils.smoothstep(tone.r, 0.04, 0.32)) -
        0.13 * T.MathUtils.smoothstep(tone.g, 1.08, 1.88),
    );
    for (const key of ["arms", "skin", "ears", "head", "lids"])
      part[key].material.color.copy(tone);
    // Nose details and lips follow the tone more gently than skin.
    part.lips.material.color
      .setRGB(1, 1, 1)
      .lerp(tone, 0.32)
      .multiplyScalar(0.65 + 0.35 * Math.min(1, tone.r));
    part.face.material.color.setRGB(1, 1, 1).lerp(tone, 0.28);
    part.iris.material.color.set(choice(a, "iris", female).color!);
    const shade = choice(a, "dye", female).id;
    part.locks.material = shade === "553333" ? stock : colored;
    colored.color.set("#" + shade).multiplyScalar(5.3);
    const undercoat = part.hair.material;
    if (shade === "553333") undercoat.color.setRGB(1, 1, 1);
    else
      undercoat.color
        .set("#" + shade)
        .multiply(new T.Color().setRGB(21, 32, 20));
    undercoat.roughness = 0.74;
    shoes.apply(choice(a, "shoes", female).id);
    clothes.apply(
      a.outfit,
      Number(activeBuild.slice(4)),
      bodies.options[activeBuild].bones,
      choice(a, "skin", female).color!,
      rewardGlasses,
    );
    for (const k of ids) {
      const o = part[k];
      if (o.morphTargetDictionary?.Smile != null)
        o.morphTargetInfluences![o.morphTargetDictionary.Smile] = 0;
    }
  }
  function cut(id: string, g: Record<string, T.BufferGeometry>) {
    if (style === id) return;
    style = id;
    part.hair.visible = !!g.hair;
    for (const k of ["hair", "locks"])
      if (g[k]) {
        part[k].geometry = g[k];
        part[k].computeBoundingSphere();
      }
  }
  const q = new T.Quaternion(),
    world = new T.Quaternion(),
    axis = new T.Vector3();
  function rotate(k: string, x: number, y: number, z: number) {
    const bone = bones[k];
    bone.quaternion.copy(rest[k]);
    const parent = bone.parent!;
    parent
      .getWorldQuaternion(q)
      .invert()
      .multiply(root.getWorldQuaternion(world));
    const ax = axis.set(x, y, z),
      angle = ax.length();
    if (angle)
      bone.quaternion.premultiply(
        q.setFromAxisAngle(ax.normalize().applyQuaternion(q), angle),
      );
  }
  let motion: ReturnType<typeof createMotion> | undefined;
  function blinkEyes(blink: number) {
    closure(blink);

    for (const k of ids) {
      const o = part[k];
      if (o.morphTargetDictionary?.Blink != null)
        o.morphTargetInfluences![o.morphTargetDictionary.Blink] = blink;
    }
  }
  function pose(
    turn: number,
    blink: number,
    legs: T.Group[],
    arms: T.Group[],
    sit: boolean,
  ) {
    blinkEyes(blink);
    rotate("Head", 0, turn, 0);
    for (const [i, s] of ["R", "L"].entries()) {
      rotate("Leg" + s, legs[i].rotation.x, 0, 0);
      rotate("Shin" + s, sit ? 1.35 : 0, 0, 0);
      rotate(
        "Arm" + s,
        -arms[i].rotation.x * 0.72,
        0,
        arms[i].rotation.z * 0.87,
      );
      rotate("Forearm" + s, -Math.max(0, arms[i].rotation.x) * 0.5, 0, 0);
    }
  }
  return {
    root,
    dimensions,
    update,
    pose,
    idle(breath: number, blink: number, reaction: number) {
      blinkEyes(blink);
      rotate("Chest", 0.005 * breath, 0, 0);
      rotate("Head", -0.004 * breath + 0.043 * reaction, 0.018 * reaction, 0);
      for (const k of ids) {
        const o = part[k];
        const smile = o.morphTargetDictionary?.Smile;
        if (smile != null) o.morphTargetInfluences![smile] = reaction * 0.34;
      }
    },
    animate(r: Resident, dt: number, viewer?: T.Vector3) {
      motion ??= createMotion(root, bones, part.arms.geometry, blinkEyes);
      return motion.update(r, dt, viewer);
    },
    cut,
    female,
    dispose() {
      motion?.dispose();
      shoes.dispose();
      clothes.dispose();
      root.removeFromParent();
      owned.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      part.head.skeleton.dispose();
    },
  };
}
export class Character {
  private instance?: Instance;
  get heightDelta() {
    return this.instance?.dimensions.height ?? 0;
  }
  get hipDelta() {
    return this.instance?.dimensions.hip ?? 0;
  }
  private ticket = 0;
  constructor(private parent: T.Object3D) {}
  async apply(female: boolean, a: Appearance, rewardGlasses = false) {
    const token = ++this.ticket;
    const id = choice(a, "hair", female).id;

    // Resolve shared assets first. Only the latest selection needs a new rig.
    const reuse = this.instance?.female === female ? this.instance : undefined;
    const [geo] = await Promise.all([
      haircut(id),
      reuse ? undefined : base(female ? "Lina" : "Mika"),
    ]);
    if (token !== this.ticket) return false;
    const inst = reuse ?? (await instantiate(female));
    if (token !== this.ticket) {
      if (inst !== this.instance) inst.dispose();
      return false;
    }
    if (inst !== this.instance) {
      this.instance?.dispose();
      this.instance = inst;
      this.parent.add(inst.root);
    }
    inst.cut(id, geo);
    inst.update(a, rewardGlasses);
    return true;
  }
  idle(...args: Parameters<Instance["idle"]>) {
    this.instance?.idle(...args);
  }
  animate(r: Resident, dt: number, viewer?: T.Vector3) {
    return this.instance?.animate(r, dt, viewer);
  }
  pose(...args: Parameters<Instance["pose"]>) {
    this.instance?.pose(...args);
  }
  dispose() {
    this.ticket++;
    this.instance?.dispose();
    this.instance = undefined;
  }
}
