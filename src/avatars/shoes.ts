import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export function footwear(bones: Record<string, T.Bone>, original: T.Mesh) {
  const mounts = ["FootL", "FootR"].map((name) => {
    const bone = bones[name],
      mount = new T.Group();
    bone.getWorldQuaternion(mount.quaternion).invert();
    bone.add(mount);
    return mount;
  });
  let current = "";
  function clear() {
    const resources = new Set<T.BufferGeometry | T.Material>();
    for (const mount of mounts) {
      mount.traverse((o) => {
        if (o instanceof T.Mesh) {
          resources.add(o.geometry);
          resources.add(o.material);
        }
      });
      mount.clear();
    }
    resources.forEach((r) => r.dispose());
  }
  function apply(id: string) {
    original.visible = id === "shoe0";
    if (current === id) return;
    clear();
    current = id;
    if (original.visible) return;
    const n = Number(id.slice(4)),
      canvas = n === 1,
      loafer = n === 2,
      boot = n === 3,
      dress = n === 4,
      combat = n === 5;
    const leather = ["", "#9e4941", "#82472d", "#ba743c", "#422b35", "#333938"][
      n
    ];
    const trim = canvas ? "#fff1d8" : combat ? "#1b2022" : "#35272a";
    const shoe = new T.Group();
    const materials = new Map<string, T.MeshStandardMaterial>();
    function piece(
      color: string,
      w: number,
      h: number,
      d: number,
      y: number,
      z: number,
      r: number,
      angle = 0,
      x = 0,
    ) {
      if (!materials.has(color))
        materials.set(
          color,
          new T.MeshStandardMaterial({ color, roughness: dress ? 0.32 : 0.72 }),
        );
      const mesh = new T.Mesh(
        new RoundedBoxGeometry(w, h, d, 3, r),
        materials.get(color),
      );
      mesh.position.set(x, y - 0.139, z);
      mesh.rotation.x = angle;
      mesh.castShadow = true;
      shoe.add(mesh);
    }
    const width = dress ? 0.186 : 0.212;
    const sole = combat ? 0.051 : canvas ? 0.043 : 0.032;
    piece(trim, width + 0.01, sole, 0.345, sole / 2 + 0.004, 0.05, 0.019);
    piece(leather, width, 0.124, 0.248, 0.082, 0.002, 0.048);
    piece(
      leather,
      width,
      dress ? 0.088 : 0.104,
      0.23,
      sole + 0.031,
      0.102,
      0.042,
    );
    if (boot || combat) {
      const height = combat ? 0.248 : 0.188;
      piece(leather, 0.27, height, 0.276, height / 2 + 0.063, 0.001, 0.044);
      piece(
        combat ? "#232729" : "#724833",
        0.279,
        0.043,
        0.284,
        height + 0.046,
        0.001,
        0.016,
      );
      for (let i = 0; i < (combat ? 6 : 4); i++)
        piece(
          combat ? "#99947f" : "#f1cb88",
          0.12,
          0.011,
          0.014,
          0.134 + i * 0.026,
          0.144,
          0.04,
        );
      if (combat)
        for (let i = 0; i < 7; i++)
          piece(trim, 0.21, 0.019, 0.027, 0.01, -0.093 + i * 0.047, 0.005);
    } else if (canvas) {
      piece(trim, 0.211, 0.073, 0.091, 0.077, 0.179, 0.033);
      for (let i = 0; i < 4; i++)
        piece(
          trim,
          0.121,
          0.012,
          0.014,
          0.15 - i * 0.006,
          0.042 + i * 0.024,
          0.005,
        );
    } else if (loafer) {
      piece("#603628", 0.217, 0.035, 0.057, 0.154, 0.102, 0.013);
      piece("#dda964", 0.09, 0.016, 0.018, 0.174, 0.102, 0.006);
    } else {
      piece(trim, 0.18, 0.036, 0.103, 0.02, -0.054, 0.01);
      piece("#67414a", 0.19, 0.023, 0.04, 0.127, 0.089, 0.009);
      piece("#e4c59a", 0.035, 0.021, 0.036, 0.138, 0.09, 0.007, 0, 0.06);
    }
    mounts[0].add(shoe);
    mounts[1].add(shoe.clone());
  }
  return { apply, dispose: clear };
}
