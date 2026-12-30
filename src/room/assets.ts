import type { Asset } from "./items";
export { catalog, type Asset } from "./items";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const ivory = "#fff2d6",
  pine = "#307467",
  mint = "#86bf9e",
  dark = "#29394a",
  coral = "#df7050",
  honey = "#f6b64e",
  oak = "#b77348",
  sky = "#77b8cd",
  clay = "#aa5442";
const colors = [pine, coral, honey, ivory, sky, dark];
type Style = {
  variant?: number;
  accent?: string;
  roughness?: number;
  metalness?: number;
};
export function library() {
  const solids = new Map<string, T.BufferGeometry>(),
    paints = new Map<string, T.MeshStandardMaterial>();
  const vertexPaint = new T.MeshStandardMaterial({
    roughness: 0.83,
    vertexColors: true,
  });
  const batches: T.BufferGeometry[] = [];
  function paint(color: string, style: Style = {}) {
    const key = [color, style.roughness, style.metalness].join();
    if (!paints.has(key))
      paints.set(
        key,
        new T.MeshStandardMaterial({
          color,
          roughness: style.roughness ?? 0.83,
          metalness: style.metalness ?? 0,
        }),
      );
    return paints.get(key)!;
  }
  function create(id: Asset, style: Style = {}) {
    const root = new T.Group();
    root.userData.asset = id;
    const a = style.accent;
    const v = style.variant ?? 0;
    const second = v === 1;
    const sides = [-1, 1];
    function part(
      kind: string,
      c: string,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      rz = 0,
      rx = 0,
    ) {
      if (!solids.has(kind))
        solids.set(
          kind,
          kind === "box"
            ? new RoundedBoxGeometry(1, 1, 1, 1, 0.12)
            : kind === "ball"
              ? new T.SphereGeometry(0.5, 12, 8)
              : kind === "ring"
                ? new T.TorusGeometry(0.415, 0.085, 6, 20)
                : new T.CylinderGeometry(0.5, Number(kind) / 2, 1, 16),
        );
      const mesh = new T.Mesh(solids.get(kind), paint(c, style));
      mesh.position.set(x, y, z);
      mesh.scale.set(w, h, d);
      mesh.rotation.set(rx, 0, rz);
      root.add(mesh);
      return mesh;
    }
    function box(...p: Dimensions) {
      return part("box", ...p);
    }
    function ball(...p: Dimensions) {
      return part("ball", ...p);
    }
    function tube(
      c: string,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      bottom = 1,
      rz = 0,
      rx = 0,
    ) {
      return part(String(bottom), c, x, y, z, w, h, w, rz, rx);
    }
    function ring(
      c: string,
      x: number,
      y: number,
      z: number,
      w: number,
      h = w,
    ) {
      return part("ring", c, x, y, z, w, h, w);
    }
    function pot(c: string) {
      if (second) {
        ball(c, 0, 0.109, 0, 0.274, 0.211, 0.274);
        tube(honey, 0, 0.041, 0, 0.18, 0.082);
      } else if (v) {
        box(c, 0, 0.1, 0, 0.256, 0.2, 0.238);
        box(oak, 0, 0.177, 0, 0.272, 0.038, 0.252);
      } else {
        tube(c, 0, 0.1, 0, 0.25, 0.2, 0.77);
        tube(c, 0, 0.19, 0, 0.27, 0.045);
      }
      tube("#664233", 0, 0.215, 0, 0.22, 0.012);
    }
    function volume(x: number, h: number, c: string) {
      box(c, x, h / 2, 0, 0.105, h, 0.245);
      for (const y of [0.05, h - 0.055])
        box(ivory, x, y, 0.123, 0.085, 0.014, 0.006);
    }
    function frame(w: number, h: number) {
      box(a ?? oak, 0, h / 2, 0, w, h, 0.066);
      box(ivory, 0, h / 2, 0.035, w - 0.062, h - 0.062, 0.016);
    }
    function art() {
      if (second) {
        ball(a ?? oak, 0, 0.34, 0, 0.481, 0.317, 0.065);
        box(a ?? oak, 0, 0.166, 0, 0.481, 0.331, 0.066);
        ball(ivory, 0, 0.339, 0.035, 0.413, 0.255, 0.016);
        box(ivory, 0, 0.167, 0.035, 0.415, 0.314, 0.016);
      } else if (v === 2) {
        for (const i of sides) {
          box(a ?? oak, i * 0.129, 0.199, 0, 0.239, 0.398, 0.062);
          box(ivory, i * 0.129, 0.2, 0.035, 0.186, 0.344, 0.015);
        }
      } else frame(0.49, 0.43);
      ball(honey, 0.085, 0.286, 0.05, 0.106, 0.106, 0.02);
      for (const i of [-1, 1])
        ball(
          i === 1 ? pine : mint,
          0.068 * i,
          0.146,
          0.057 + i * 0.006,
          0.27,
          0.127,
          0.019,
          i * 0.31,
        );
    }
    function binding(w: number, h: number, d: number) {
      if (second)
        for (let i = -2; i <= 2; i++)
          ring(dark, -0.46 * w, h, i * d * 0.175, 0.074).rotation.y =
            Math.PI / 2;
      else if (v === 2)
        for (let i = -1; i <= 1; i++)
          box(
            colors[i + 2],
            0.492 * w,
            h * 0.5,
            i * d * 0.277,
            0.073,
            0.018,
            0.05,
          );
    }
    function display(w: number, y: number) {
      box(a ?? dark, 0, y, 0, w, w * 0.61, 0.064);
      box("#285572", 0, y, 0.033, w * 0.91, w * 0.525, 0.01);
      for (let i = 0; i < 4; i++)
        box(
          [sky, ivory, honey, mint][i],
          -w * 0.19,
          y + w * (0.14 - i * 0.089),
          0.041,
          w * (0.38 - i * 0.05),
          0.019,
          0.008,
        );
      ball(honey, 0.24 * w, y + 0.05, 0.044, w * 0.18, w * 0.18, 0.01);
    }
    function legs() {
      for (const i of [-1, 1])
        box(a ?? oak, i * 0.162, 0.398, 0, 0.052, 0.82, 0.055, i * 0.28);
      box(a ?? oak, 0, 0.42, -0.098, 0.05, 0.84, 0.05, 0, 0.19);
      box(a ?? oak, 0, 0.327, 0.055, 0.59, 0.056, 0.14);
    }
    function weight(z: number, c: string, base = 0) {
      tube(dark, 0, base + 0.107, z, 0.055, 0.53, 1, Math.PI / 2);
      for (const i of [-1, 1])
        if (id === "dumbbells" && second)
          box(c, i * 0.211, base + 0.107, z, 0.115, 0.201, 0.198).rotation.x =
            0.65;
        else if (id === "dumbbells" && v === 2)
          for (let j = 0; j < 3; j++)
            tube(
              c,
              i * (0.176 + j * 0.04),
              base + 0.107,
              z,
              0.218 - j * 0.041,
              0.036,
              1,
              Math.PI / 2,
            );
        else tube(c, i * 0.213, base + 0.107, z, 0.21, 0.115, 1, Math.PI / 2);
    }
    const models: Record<Asset, () => void> = {
      mug() {
        if (v) {
          const c = a ?? ivory;
          if (second) {
            tube(honey, 0, 0.012, 0, 0.299, 0.024);
            tube(c, 0, 0.101, 0, 0.224, 0.16, 0.58);
            ring(c, -0.11, 0.115, 0, 0.102);
            tube("#693c2c", 0, 0.181, 0, 0.203, 0.005);
          } else {
            tube(c, 0, 0.156, 0, 0.169, 0.312, 0.91);
            tube(dark, 0, 0.316, 0, 0.181, 0.045);
            tube(oak, 0, 0.16, 0, 0.178, 0.1);
            box(dark, 0.035, 0.344, 0, 0.07, 0.02, 0.055);
          }
          return;
        }
        tube(a ?? ivory, 0, 0.108, 0, 0.183, 0.216, 0.88);
        tube("#693c2c", 0, 0.216, 0, 0.155, 0.006);
        ring(a ?? ivory, -0.1, 0.12, 0, 0.125);
        ball(coral, 0, 0.11, 0.086, 0.073, 0.073, 0.012);
      },
      pencils() {
        if (second)
          for (const i of sides)
            tube(a ?? pine, i * 0.054, 0.084, 0, 0.107, 0.166, 0.74);
        else if (v) box(a ?? pine, 0, 0.076, 0, 0.211, 0.152, 0.173);
        else tube(a ?? pine, 0, 0.104, 0, 0.175, 0.208);
        for (let i = -2; i <= 2; i++) {
          tube(
            colors[i + 2],
            i * 0.031,
            0.244,
            (i % 2) * 0.035,
            0.024,
            0.285 + i * 0.023,
            1,
            -i * 0.128,
          );
        }
      },
      mouse() {
        if (second) {
          box(a ?? dark, 0, 0.032, 0, 0.147, 0.064, 0.183);
          for (const i of sides)
            box(sky, i * 0.036, 0.066, -0.04, 0.057, 0.01, 0.082);
          return;
        }
        if (v) {
          ball(a ?? dark, 0, 0.03, 0, 0.154, 0.06, 0.142);
          ball(coral, 0, 0.067, 0, 0.087, 0.082, 0.087);
          return;
        }
        ball(a ?? ivory, 0, 0.037, 0, 0.127, 0.075, 0.19);
        box(dark, 0, 0.075, -0.026, 0.018, 0.012, 0.042);
      },
      speaker() {
        if (second) {
          ball(a ?? mint, 0, 0.116, 0, 0.222, 0.232, 0.191);
          ring(ivory, 0, 0.115, 0.084, 0.144);
          return;
        }
        if (v) {
          box(a ?? oak, 0, 0.177, 0, 0.225, 0.354, 0.19);
          ring(dark, 0, 0.136, 0.096, 0.194);
          ball(dark, 0, 0.285, 0.097, 0.077, 0.077, 0.021);
          return;
        }
        box(a ?? dark, 0, 0.165, 0, 0.21, 0.33, 0.18);
        for (const y of [0.103, 0.244]) {
          ring(y > 0.15 ? honey : sky, 0, y, 0.091, 0.119);
          ball(pine, 0, y, 0.09, 0.09, 0.09, 0.042);
        }
      },
      dualMonitors() {
        const width = second ? 0.39 : 0.37;
        const height = second ? 0.352 : 0.38;
        if (v === 2) {
          box(a ?? dark, 0, 0.018, 0, 0.34, 0.036, 0.16);
          box(a ?? dark, 0, 0.19, 0, 0.046, 0.36, 0.045);
          box(a ?? dark, 0, 0.34, 0, 0.49, 0.045, 0.041);
        }
        for (const side of sides) {
          const start = root.children.length;
          if (v !== 2) {
            box(a ?? dark, 0, 0.016, 0, 0.209, 0.032, 0.154);
            box(a ?? dark, 0, 0.15, 0, 0.046, 0.259, 0.044);
          }
          display(width, height);
          const angle = -side * 0.14;
          for (const mesh of root.children.slice(start)) {
            mesh.position.applyAxisAngle(root.up, angle);
            mesh.position.x += side * (width / 2 + 0.012);
            mesh.rotateY(angle);
          }
        }
      },
      computer() {
        if (v === 2) {
          for (const i of sides)
            box(a ?? dark, i * 0.305, 0.12, 0, 0.052, 0.273, 0.14, -i * 0.18);
          display(0.79, 0.439);
          return;
        }
        box(a ?? dark, 0, 0.023, 0, 0.36, 0.046, 0.2);
        box(a ?? dark, 0, 0.168, 0, 0.08, 0.29, 0.062);
        if (second) {
          display(0.95, 0.452);
          box(a ?? dark, 0, 0.297, 0, 0.951, 0.051, 0.059);
        } else display(0.87, 0.488);
      },
      laptop() {
        box(a ?? dark, 0, 0.026, 0.186, 0.75, 0.052, 0.43);
        display(second ? 0.664 : 0.75, 0.258);
        if (second) {
          box(sky, 0, 0.055, 0.25, 0.3, 0.01, 0.137);
          root.children[0].scale.y = 0.028;
        }
        if (v === 2) {
          box(a ?? dark, 0, 0.063, 0.193, 0.732, 0.067, 0.394);
          for (let i = -1; i <= 1; i++)
            box(ivory, 0, 0.103, 0.188 + i * 0.068, 0.606, 0.022, 0.054);
        }
      },
      notebook() {
        binding(0.53, 0.07, 0.364);
        box(a ?? clay, 0, 0.035, 0, 0.53, 0.07, 0.364);
        box(ivory, 0, 0.072, 0, 0.484, 0.012, 0.336);
        for (let i = -2; i <= 2; i++)
          box(sky, 0.091, 0.081, i * 0.043, 0.18, 0.005, 0.008);
        box(honey, -0.02, 0.083, 0, 0.016, 0.006, 0.38);
      },
      sketchbook() {
        box(a ?? pine, 0, 0.015, 0, 0.36, 0.03, 0.48);
        box(ivory, 0, 0.049, 0, 0.34, 0.043, 0.46);
        box(a ?? pine, 0, 0.077, 0, 0.36, 0.014, 0.48);
        for (let i = -2; i <= 2; i++)
          ring(dark, i * 0.064, 0.06, -0.22, 0.1).rotation.y = Math.PI / 2;
        ball(honey, 0.045, 0.085, -0.051, 0.109, 0.012, 0.109);
        for (const i of sides)
          ball(
            i < 0 ? mint : sky,
            i * 0.047,
            0.09 + i * 0.004,
            0.052,
            0.17,
            0.013,
            0.093,
          ).rotation.y = i * 0.46;
        if (second) box(coral, 0.139, 0.052, 0, 0.032, 0.093, 0.49);
        if (v === 2) binding(0.36, 0.08, 0.48);
        tube(honey, 0.224, 0.025, 0, 0.046, 0.36, 1, 0, Math.PI / 2);
        tube(coral, 0.224, 0.025, -0.2, 0.048, 0.04, 1, 0, Math.PI / 2);
        tube(oak, 0.224, 0.025, 0.21, 0.046, 0.06, 0, 0, Math.PI / 2);
        // Prop the cover toward the viewer within the floor slot.
        const tilt = 1.28;
        const pivot = new T.Vector3(0, 0.244, -0.009);
        const axis = new T.Vector3(1, 0, 0);
        for (const part of root.children) {
          part.position.applyAxisAngle(axis, tilt).add(pivot);
          part.rotateOnWorldAxis(axis, tilt);
        }
        box(oak, 0, 0.124, -0.061, 0.045, 0.26, 0.042, 0, 0.46);
        box(oak, 0, 0.022, 0.069, 0.32, 0.044, 0.13);
      },
      diary() {
        binding(0.36, 0.082, 0.26);
        box(a ?? pine, 0, 0.041, 0, 0.36, 0.082, 0.26);
        box(ivory, 0, 0.042, 0.005, 0.351, 0.049, 0.26);
        if (v === 2) box(oak, 0.145, 0.09, 0, 0.098, 0.02, 0.089);
        else if (!v) box(honey, 0.102, 0.042, 0, 0.025, 0.089, 0.264);
      },
      keyboard() {
        if (second) {
          box(a ?? dark, 0, 0.019, 0, 0.608, 0.038, 0.227);
          for (let row = 0; row < 3; row++)
            for (let i = -4; i <= 4; i++)
              box(
                i === 4 ? coral : ivory,
                i * 0.063,
                0.05,
                (row - 1) * 0.067,
                0.056,
                0.03,
                0.053,
              );
          return;
        }
        if (v) {
          box(a ?? pine, 0, 0.026, 0, 0.467, 0.052, 0.194);
          for (let i = -1; i <= 1; i++)
            box(ivory, 0, 0.056, i * 0.054, 0.415, 0.012, 0.033);
          return;
        }
        box(a ?? dark, 0, 0.02, 0, 0.604, 0.04, 0.22);
        for (let i = -1; i <= 1; i++)
          box(
            i === 1 ? sky : "#91a3ae",
            0,
            0.045,
            i * 0.065,
            0.548,
            0.013,
            0.043,
          );
      },
      phone() {
        box(a ?? dark, 0, 0.15, 0, 0.158, 0.3, 0.04);
        box(sky, 0, 0.15, 0.021, 0.134, 0.257, 0.01);
        box(ivory, 0, 0.16, 0.03, 0.095, 0.044, 0.008);
        if (second) box(a ?? pine, 0, 0.053, 0, 0.259, 0.106, 0.161);
        else if (v) {
          tube(a ?? pine, 0, 0.016, 0, 0.189, 0.032);
          tube(honey, 0, 0.066, -0.036, 0.042, 0.127);
          for (const p of root.children.slice(0, 3)) p.position.y += 0.084;
        } else box(a ?? pine, 0, 0.025, 0, 0.233, 0.05, 0.156);
      },
      radio() {
        if (v) {
          box(a ?? mint, 0, 0.139, 0, 0.453, 0.278, 0.208);
          if (second) {
            for (const i of sides) ring(ivory, i * 0.117, 0.126, 0.112, 0.187);
            box(dark, 0, 0.297, 0, 0.285, 0.041, 0.087);
          } else {
            for (let i = -3; i <= 3; i++)
              box(oak, i * 0.05, 0.101, 0.109, 0.023, 0.146, 0.018);
            box(ivory, 0, 0.224, 0.109, 0.38, 0.04, 0.021);
            tube(dark, 0, 0.385, 0, 0.021, 0.3, 1, 0.62);
          }
          return;
        }
        box(a ?? mint, 0, 0.143, 0, 0.447, 0.286, 0.197);
        ring(ivory, -0.078, 0.14, 0.104, 0.204);
        ball(pine, -0.078, 0.14, 0.102, 0.148, 0.148, 0.021);
        for (const y of [0.095, 0.191])
          tube(honey, 0.127, y, 0.11, 0.067, 0.036, 1, 0, Math.PI / 2);
        box(dark, 0, 0.294, 0, 0.22, 0.022, 0.054);
      },
      deskLamp() {
        if (v) {
          tube(dark, 0, 0.022, 0, 0.217, 0.044);
          tube(oak, 0, 0.21, 0, 0.041, 0.398);
          if (second) {
            ball(ivory, 0, 0.348, 0, 0.21, 0.21, 0.21);
            ball(a ?? pine, 0, 0.438, 0, 0.324, 0.194, 0.324);
          } else {
            tube(a ?? pine, 0, 0.361, 0, 0.258, 0.081);
            ball(ivory, 0, 0.485, 0, 0.277, 0.277, 0.277);
          }
          return;
        }
        tube(dark, 0, 0.021, 0, 0.237, 0.042);
        tube(honey, 0.05, 0.224, 0, 0.03, 0.43, 1, -0.28);
        tube(honey, 0.023, 0.499, 0, 0.031, 0.253, 1, 0.88);
        tube(a ?? pine, -0.106, 0.544, 0, 0.134, 0.19, 2.1, -0.54);
        ball(ivory, -0.155, 0.463, 0, 0.159, 0.133, 0.16);
      },
      floorLamp() {
        if (second) {
          for (const i of sides)
            box(oak, i * 0.101, 0.697, 0, 0.051, 1.42, 0.05, i * 0.18);
          box(oak, 0, 0.697, -0.127, 0.059, 1.42, 0.054, 0, 0.19);
          tube(a ?? ivory, 0, 1.45, 0, 0.469, 0.443);
          return;
        }
        if (v) {
          tube(dark, 0, 0.04, 0, 0.439, 0.08);
          for (const i of sides) {
            tube(
              a ?? oak,
              i * 0.083,
              0.69 + i * 0.118,
              0,
              0.046,
              1.38 + i * 0.236,
            );
            ball(ivory, i * 0.105, 1.398 + i * 0.236, 0, 0.279, 0.279, 0.279);
          }
          return;
        }
        tube(dark, 0, 0.04, 0, 0.41, 0.08);
        tube(oak, 0, 0.75, 0, 0.064, 1.48);
        tube(a ?? ivory, 0, 1.51, 0, 0.37, 0.391, 1.6);
        tube(honey, 0, 1.329, 0, 0.584, 0.029);
      },
      lantern() {
        if (v) {
          tube(oak, 0, 0.024, 0, 0.253, 0.048);
          box(a ?? honey, 0, 0.176, 0, 0.179, 0.264, 0.17);
          for (const i of sides)
            box(dark, i * 0.099, 0.176, 0, 0.024, 0.285, 0.182);
          if (second) {
            tube(dark, 0, 0.326, 0, 0.179, 0.055);
            ring(oak, 0, 0.403, 0, 0.143);
          } else tube(coral, 0, 0.357, 0, 0.048, 0.125, 6);
          return;
        }
        tube(oak, 0, 0.034, 0, 0.24, 0.068);
        ball(a ?? honey, 0, 0.174, 0, 0.254, 0.293, 0.254);
        tube(oak, 0, 0.309, 0, 0.148, 0.039);
        ring(dark, 0, 0.369, 0, 0.119);
      },
      succulent() {
        pot(a ?? ivory);
        for (let i = 0; i < (second ? 5 : v ? 12 : 9); i++) {
          const t = i * 2.4;
          ball(
            i % 2 ? mint : pine,
            0.071 * Math.cos(t),
            0.27 + i * (second ? 0.026 : 0.009),
            0.071 * Math.sin(t),
            0.101,
            0.21,
            0.095,
            -0.86 * Math.cos(t),
            0.86 * Math.sin(t),
          );
        }
      },
      cactus() {
        if (v) {
          pot(a ?? coral);
          if (second) {
            ball(pine, 0, 0.328, 0, 0.194, 0.283, 0.135);
            for (const i of sides)
              ball(mint, i * 0.088, 0.468, 0, 0.12, 0.19, 0.097, -i * 0.54);
          } else {
            ball(pine, 0, 0.352, 0, 0.281, 0.292, 0.281);
            ball(coral, 0.031, 0.499, 0, 0.103, 0.091, 0.103);
          }
          return;
        }
        pot(a ?? coral);
        ball(pine, 0, 0.393, 0, 0.133, 0.406, 0.133);
        for (const i of [-1, 1]) {
          ball(
            mint,
            i * 0.079,
            0.376 + i * 0.035,
            0,
            0.095,
            0.19,
            0.09,
            -i * 0.66,
          );
        }
        ball(honey, 0, 0.59, 0, 0.091, 0.069, 0.083);
      },
      bouquet() {
        pot(a ?? sky);
        if (v === 2) {
          tube(pine, 0, 0.32, 0, 0.031, 0.28);
          for (let i = 0; i < 8; i++)
            ball(
              colors[(i % 3) + 1],
              0.093 * Math.cos(i * 2.4),
              0.48 + 0.071 * Math.sin(i * 2.4),
              i * 0.011,
              0.158,
              0.143,
              0.143,
            );
          return;
        }
        for (let i = -2; i <= 2; i++) {
          const y = 0.51 + 0.073 * Math.cos(i * 2);
          tube(pine, i * 0.032, 0.342, 0, 0.012, 0.32, 1, -i * 0.22);
          ball(
            i % 2 ? honey : coral,
            i * 0.063,
            y,
            0,
            second ? 0.083 : 0.127,
            second ? 0.211 : 0.133,
            0.12,
          );
          ball(ivory, i * 0.063, y, 0.056, 0.054, 0.054, 0.03);
        }
      },
      palm() {
        pot(a ?? ivory);
        if (second) tube(oak, 0, 0.383, 0, 0.054, 0.369);
        for (let i = 0; i < (second ? 6 : v ? 15 : 11); i++) {
          const t = i * 2.4,
            r = 0.156 - 0.01 * i;
          ball(
            [mint, pine, "#589456"][i % 3],
            r * Math.cos(t),
            (second ? 0.592 : v ? 0.31 : 0.35) + i * 0.021,
            r * Math.sin(t),
            0.144,
            0.409,
            0.116,
            -(1.13 - i * 0.086) * Math.cos(t),
            (1.13 - i * 0.086) * Math.sin(t),
          );
        }
      },
      vase() {
        if (v) {
          tube(
            a ?? sky,
            0,
            0.137,
            0,
            second ? 0.169 : 0.193,
            0.274,
            second ? 1.46 : 0.93,
          );
          tube(a ?? sky, 0, 0.32, 0, 0.099, 0.156, 1.29);
          if (second)
            for (const i of sides)
              ring(honey, i * 0.108, 0.233, 0, 0.114, 0.19);
          else tube(oak, 0, 0.409, 0, 0.094, 0.048);
          return;
        }
        ball(a ?? sky, 0, 0.139, 0, 0.266, 0.281, 0.266);
        tube(a ?? sky, 0, 0.285, 0, 0.106, 0.139);
        tube(honey, 0, 0.349, 0, 0.126, 0.024);
      },
      clock() {
        if (second) {
          box(a ?? pine, 0, 0.074, 0, 0.233, 0.279, 0.079);
          ring(honey, 0, -0.013, 0.044, 0.112);
          for (const n of root.children) n.position.y += 0.181;
        }
        if (v === 2) {
          for (const i of sides) {
            ball(honey, i * 0.18, 0.548, 0, 0.215, 0.126, 0.112, -i * 0.48);
            box(dark, i * 0.16, 0.052, 0, 0.04, 0.122, 0.052, i * 0.38);
          }
        }

        tube(a ?? pine, 0, 0.285, 0, 0.564, 0.098, 1, 0, Math.PI / 2);
        tube(ivory, 0, 0.285, 0.054, 0.495, 0.019, 1, 0, Math.PI / 2);
        for (let i = 0; i < 12; i++) {
          const t = (i * Math.PI) / 6;
          ball(
            oak,
            0.21 * Math.cos(t),
            0.285 + 0.21 * Math.sin(t),
            0.071,
            0.024,
            0.024,
            0.024,
          );
        }
        box(dark, 0.052, 0.346, 0.081, 0.021, 0.174, 0.013, -0.71);
        box(dark, -0.049, 0.312, 0.082, 0.021, 0.132, 0.013, 1.08);
      },
      photo: art,
      diploma() {
        if (second)
          for (const i of sides)
            box(coral, i * 0.039, 0.071, 0.068, 0.051, 0.131, 0.013, i * 0.296);
        if (v === 2)
          for (let i = -1; i <= 1; i++)
            tube(honey, i * 0.081, 0.535, 0, 0.01, 0.111, 10);

        frame(0.48, 0.52);
        for (let i = 0; i < 3; i++)
          box(dark, 0, 0.38 - i * 0.052, 0.05, 0.31 - i * 0.045, 0.015, 0.006);
        ball(honey, 0, 0.146, 0.056, 0.122, 0.122, 0.024);
      },
      trophy() {
        if (v) {
          box(dark, 0, 0.039, 0, 0.277, 0.078, 0.199);
          tube(honey, 0, 0.169, 0, 0.044, 0.261);
          if (second)
            for (let i = 0; i < 5; i++) {
              const t = (2 * Math.PI * i) / 5;
              box(
                a ?? honey,
                0.061 * Math.sin(t),
                0.288 + 0.061 * Math.cos(t),
                0,
                0.085,
                0.219,
                0.054,
                -t,
              );
            }
          else {
            tube(a ?? honey, 0, 0.302, 0, 0.298, 0.06, 1, 0, Math.PI / 2);
            ring(ivory, 0, 0.302, 0.034, 0.227);
          }
          return;
        }

        box(dark, 0, 0.041, 0, 0.24, 0.082, 0.168);
        tube(honey, 0, 0.145, 0, 0.058, 0.154);
        for (const i of [-1, 1]) ring(honey, i * 0.116, 0.307, 0, 0.139, 0.162);
        tube(a ?? honey, 0, 0.295, 0, 0.241, 0.205, 0.41);
      },
      rocket() {
        if (v === 2) {
          ball(a ?? ivory, 0, 0.23, 0, 0.241, 0.241, 0.241);
          for (const i of sides) {
            box(sky, i * 0.193, 0.23, 0, 0.165, 0.132, 0.052);
            box(oak, i * 0.096, 0.082, 0, 0.026, 0.186, 0.035, i * -0.37);
          }
          tube(honey, 0, 0.402, 0, 0.021, 0.129);
          return;
        }
        if (second)
          for (const i of sides)
            tube(a ?? sky, i * 0.101, 0.176, 0, 0.076, 0.294, 0.88);

        ball(a ?? ivory, 0, 0.226, 0, 0.186, 0.426, 0.186);
        tube(coral, 0, 0.419, 0, 0.018, 0.154, 8);
        for (const i of [-1, 1])
          ball(coral, i * 0.091, 0.108, 0, 0.072, 0.219, 0.079, i * -0.34);
        ball(sky, 0, 0.26, 0.092, 0.093, 0.093, 0.021);
      },
      bear() {
        if (second)
          for (const i of sides)
            ball(
              coral,
              i * 0.047,
              0.198,
              0.115,
              0.103,
              0.071,
              0.041,
              -i * 0.39,
            );
        if (v === 2) {
          tube(coral, 0, 0.4, 0, 0.211, 0.116, 0.103);
          ball(ivory, 0, 0.461, 0, 0.077, 0.077, 0.077);
          tube(ivory, 0, 0.361, 0, 0.249, 0.044);
        }

        for (const i of [-1, 1]) {
          ball(a ?? oak, i * 0.109, 0.342, 0, 0.117, 0.127, 0.098);
          ball(a ?? oak, i * 0.107, 0.068, 0.084, 0.138, 0.136, 0.132);
        }
        ball(a ?? oak, 0, 0.143, 0, 0.265, 0.287, 0.215);
        ball(a ?? oak, 0, 0.288, 0, 0.293, 0.253, 0.227);
        ball(ivory, 0, 0.256, 0.106, 0.14, 0.093, 0.044);
        for (const x of [-0.059, 0.059])
          ball(dark, x, 0.306, 0.106, 0.029, 0.03, 0.028);
        ball(dark, 0, 0.27, 0.128, 0.043, 0.031, 0.024);
      },
      books() {
        if (second)
          for (const i of sides)
            box(oak, i * 0.289, 0.139, 0, 0.021, 0.276, 0.264);

        for (let i = 0; i < 5; i++)
          volume(
            (i - 2) * 0.111,
            v === 2 ? 0.203 + i * 0.051 : 0.31 + 0.044 * (i % 3),
            id === "books" && i % 2 === 0 ? (a ?? colors[i]) : colors[i],
          );
      },
      stack() {
        if (v === 2) box(oak, 0.122, 0.135, 0, 0.055, 0.274, 0.277);

        for (let i = 0; i < 3; i++) {
          box(
            i === 1 ? colors[i] : (a ?? colors[i]),
            0,
            0.045 + 0.09 * i,
            0,
            0.451,
            0.084,
            0.268,
          );
          box(ivory, 0, 0.045 + 0.09 * i, 0.01, 0.426, 0.052, 0.26);
          if (second)
            for (const p of root.children.slice(-2))
              p.rotation.y = (i - 1) * 0.24;
        }
      },
      bookcase() {
        if (second) {
          box(a ?? oak, 0, 0.075, 0, 0.593, 0.15, 0.317);
          box(honey, 0, 0.075, 0.174, 0.14, 0.037, 0.038);
        }
        if (v === 2) ball(a ?? oak, 0, 0.462, 0, 0.626, 0.213, 0.311);

        for (const i of [-1, 1])
          box(a ?? oak, i * 0.302, 0.241, 0, 0.045, 0.482, 0.321);
        box(a ?? oak, 0, 0.459, 0, 0.638, 0.046, 0.321);
        const start = root.children.length;
        models.books();
        if (second)
          for (const p of root.children.slice(start)) {
            p.position.y = 0.15 + p.position.y * 0.69;
            p.scale.y *= 0.69;
          }
      },
      shelf() {
        if (second) {
          box(a ?? oak, 0, -0.055, 0, 3.85, 0.11, 0.41);
          for (const i of sides) {
            for (const z of [-0.137, 0.137])
              tube(dark, i * 1.864, 0.295, z, 0.031, 0.81);
            box(dark, i * 1.864, 0.695, 0, 0.041, 0.044, 0.327);
          }
          return;
        }
        if (v === 2)
          for (const i of sides)
            box(a ?? oak, 1.874 * i, 0.134, 0, 0.091, 0.284, 0.409);

        box(a ?? oak, 0, -0.055, 0, 3.85, 0.11, 0.41);
        for (const i of [-1, 1])
          box(oak, i * 1.63, -0.212, -0.092, 0.074, 0.356, 0.075, 0, 0.56);
      },
      drawers() {
        if (v) {
          box(a ?? oak, 0, 0.349, 0, 0.441, 0.693, 0.653);
          if (second) {
            for (const i of sides) {
              box(ivory, i * 0.103, 0.347, 0.332, 0.195, 0.642, 0.032);
              tube(honey, i * 0.044, 0.372, 0.361, 0.036, 0.129);
            }
          } else {
            box(dark, 0, 0.555, 0.33, 0.396, 0.201, 0.015);
            for (let i = 0; i < 2; i++) {
              box(ivory, 0, 0.121 + i * 0.213, 0.331, 0.392, 0.186, 0.036);
              ball(oak, 0, 0.121 + i * 0.213, 0.367, 0.061, 0.061, 0.061);
            }
          }
          return;
        }

        box(a ?? oak, 0, 0.349, 0, 0.441, 0.693, 0.653);
        for (let i = 0; i < 3; i++) {
          box(ivory, 0, 0.127 + 0.218 * i, 0.332, 0.402, 0.198, 0.036);
          box(honey, 0, 0.127 + 0.218 * i, 0.364, 0.152, 0.036, 0.035);
        }
      },
      backrest() {
        for (const i of [-1, 1])
          box(dark, i * 0.185, 0.487, 0.221, 0.038, 0.373, 0.04);
        if (second) {
          for (let i = -2; i <= 2; i++)
            box(a ?? pine, i * 0.107, 0.661, 0.22, 0.077, 0.322, 0.07);
          box(a ?? pine, 0, 0.824, 0.22, 0.567, 0.068, 0.079);
          return;
        }
        if (v) {
          ball(a ?? pine, 0, 0.695, 0.22, 0.581, 0.355, 0.12);
          return;
        }
        box(a ?? pine, 0, 0.697, 0.217, 0.551, 0.257, 0.106);
      },
      bolster() {
        if (second) {
          ball(a ?? coral, 0, 0, 0, 0.423, 0.271, 0.267);
          for (const i of sides)
            ball(ivory, i * 0.17, 0, 0.036, 0.151, 0.244, 0.191, -i * 0.37);
          ball(honey, 0, 0, 0.128, 0.081, 0.099, 0.063);
          return;
        }
        if (v)
          for (const i of sides)
            tube(
              a ?? coral,
              i * 0.264,
              0,
              0,
              0.281,
              0.119,
              0.38,
              (i * Math.PI) / 2,
            );

        tube(a ?? coral, 0, 0, 0, 0.297, 0.571, 1, Math.PI / 2);
        for (const i of [-1, 1])
          tube(ivory, i * 0.235, 0, 0, 0.303, 0.028, 1, Math.PI / 2);
      },
      mat() {
        if (second)
          for (const i of sides)
            tube(
              a ?? mint,
              i * 0.241,
              0.119,
              -0.237,
              0.19,
              0.085,
              1,
              Math.PI / 2,
            );
        if (v === 2)
          for (const i of sides)
            box(oak, i * 0.166, 0.142, 0.126, 0.283, 0.182, 0.194);

        box(a ?? mint, 0, 0.026, 0, 0.814, 0.052, 0.65);
        tube(pine, 0, 0.119, -0.237, 0.179, 0.812, 1, Math.PI / 2);
      },
      dumbbells() {
        weight(-0.126, a ?? dark);
        weight(0.126, a ?? pine);
      },
      fitball() {
        if (second) ring(pine, 0, 0.753, 0, 0.191, 0.164);
        if (v === 2) {
          for (let i = 0; i < 28; i++) {
            const t = i * 2.4,
              y = (i - 13.5) * 0.024,
              r = Math.sqrt(0.374 ** 2 - y * y);
            ball(
              pine,
              r * Math.cos(t),
              0.376 + y,
              r * Math.sin(t),
              0.057,
              0.057,
              0.057,
            );
          }
        }

        ball(a ?? sky, 0, 0.376, 0, 0.752, 0.752, 0.752);
        for (const y of [-0.11, 0, 0.11])
          tube(pine, 0, 0.376 + y, 0, 2 * Math.sqrt(0.377 ** 2 - y * y), 0.015);
      },
      rack() {
        if (second) {
          box(a ?? oak, 0, 0.153, 0.092, 0.567, 0.211, 0.188);
          box(honey, 0, 0.15, 0.197, 0.167, 0.04, 0.035);
        }
        if (v === 2) {
          tube(honey, 0, 0.524, 0.105, 0.044, 0.689, 1, Math.PI / 2);
          for (const i of sides)
            box(a ?? oak, i * 0.322, 0.308, 0.112, 0.049, 0.542, 0.056);
        }

        for (const i of [-1, 1])
          box(a ?? oak, i * 0.311, 0.296, 0, 0.07, 0.592, 0.32);
        for (let j = 0; j < 2; j++) {
          box(dark, 0, 0.048 + j * 0.294, 0, 0.786, 0.066, 0.329);
          weight(0, j ? pine : coral, 0.081 + j * 0.294);
        }
      },
      easel() {
        legs();
        if (second) box(a ?? oak, 0, 0.806, 0, 0.512, 0.073, 0.092);
        if (v === 2) {
          box(a ?? oak, 0, 0.235, 0.047, 0.571, 0.161, 0.165);
          ball(honey, 0, 0.237, 0.139, 0.068, 0.066, 0.044);
        }
        const start = root.children.length;
        art();
        for (const p of root.children.slice(start)) {
          p.position.y += 0.354;
          p.position.z += 0.076;
        }
      },
      doubleEasel() {
        // A tall tripod and a low H-frame share the art reward footprint.
        const wood = a ?? oak;
        for (const side of sides) {
          box(
            wood,
            -0.164 + side * 0.076,
            0.417,
            -0.035,
            0.032,
            0.84,
            0.04,
            side * 0.18,
          );
          box(dark, 0.158 + side * 0.102, 0.295, 0.05, 0.034, 0.59, 0.04);
          box(dark, 0.158 + side * 0.102, 0.02, 0.04, 0.05, 0.04, 0.24);
        }
        box(wood, -0.164, 0.41, -0.107, 0.035, 0.83, 0.04, 0, 0.12);
        box(wood, -0.164, 0.34, 0, 0.306, 0.04, 0.113);
        box(ivory, -0.164, 0.56, 0.012, 0.278, 0.4, 0.048);
        ball(coral, -0.163, 0.642, 0.04, 0.145, 0.145, 0.012);
        for (const side of sides)
          ball(
            side < 0 ? pine : mint,
            -0.164 + side * 0.047,
            0.475,
            0.05 + side * 0.005,
            0.158,
            0.128,
            0.012,
            side * 0.55,
          );
        box(dark, 0.158, 0.24, 0.083, 0.328, 0.042, 0.12);
        box(sky, 0.158, 0.385, 0.094, 0.315, 0.25, 0.045);
        ball(honey, 0.241, 0.438, 0.12, 0.081, 0.081, 0.012);
        for (const side of sides)
          ball(
            side < 0 ? pine : mint,
            0.158 + side * 0.061,
            0.332,
            0.124 + side * 0.005,
            0.191,
            0.102,
            0.012,
          );
        if (second) box(wood, 0.158, 0.136, 0.066, 0.246, 0.1, 0.146);
        if (v === 2) box(wood, 0, 0.124, 0, 0.47, 0.035, 0.19);
      },
      palette() {
        if (v === 2)
          for (const i of sides) {
            box(
              dark,
              i * 0.044,
              0.214,
              -0.054,
              0.022,
              0.351,
              0.023,
              -i * 0.216,
            );
            ball(coral, i * 0.089, 0.402, -0.054, 0.059, 0.093, 0.05);
          }

        if (second) box(a ?? oak, 0, 0.12, 0, 0.486, 0.239, 0.074);
        else ball(a ?? oak, 0, 0.12, 0, 0.488, 0.241, 0.075);
        for (let i = -2; i <= 2; i++)
          ball(
            colors[i + 2],
            i * 0.083,
            0.146 - 0.016 * i * i,
            0.034,
            0.074,
            0.069,
            0.024,
          );
      },
      guitar() {
        if (v === 2) {
          box(a ?? oak, 0, 0.28, 0, 0.411, 0.421, 0.13);
          for (const i of sides)
            ball(a ?? oak, i * 0.164, 0.454, 0, 0.141, 0.373, 0.132, -i * 0.32);
        } else {
          ball(a ?? oak, 0, 0.247, 0, 0.467, 0.47, 0.175);
          ball(a ?? oak, 0, 0.492, 0, 0.361, 0.336, 0.15);
        }
        box(clay, 0, 0.846, 0, 0.094, 0.681, 0.071);
        box(a ?? oak, 0, 1.219, 0, 0.137, 0.21, 0.085);
        ball(dark, 0, 0.41, 0.087, 0.162, 0.162, 0.023);
        for (let i = -1; i <= 1; i++)
          box(ivory, i * 0.023, 0.735, 0.104, 0.005, 1.01, 0.006);
      },
      calendar() {
        if (second)
          for (let i = 0; i < 4; i++)
            box(
              oak,
              0,
              0.036 - i * 0.009,
              0.053,
              0.51 - i * 0.023,
              0.011,
              0.085,
            );
        if (v === 2)
          for (let i = -2; i <= 2; i++)
            ring(dark, i * 0.097, 0.565, 0, 0.088).rotation.y = Math.PI / 2;
        frame(0.58, 0.572);
        box(a ?? coral, 0, 0.491, 0.049, 0.512, 0.093, 0.018);
        for (let i = 0; i < 12; i++)
          box(
            i === 5 ? coral : sky,
            (i % 4) * 0.11 - 0.165,
            0.133 + Math.floor(i / 4) * 0.109,
            0.051,
            0.069,
            0.063,
            0.01,
          );
      },
      planner() {
        frame(0.422, 0.59);
        if (second) {
          for (let i = -2; i <= 2; i++)
            ring(dark, i * 0.069, 0.577, 0.012, 0.082).rotation.y = Math.PI / 2;
        } else {
          box(honey, 0, 0.578, 0.046, 0.113, 0.092, 0.038);
          box(oak, 0, 0.538, 0.063, 0.225, 0.046, 0.034);
        }
        for (let i = 0; i < 3; i++) {
          const y = 0.42 - i * 0.135;
          box(i === 2 ? honey : pine, -0.109, y, 0.05, 0.096, 0.096, 0.014);
          if (i < 2) {
            box(ivory, -0.128, y, 0.063, 0.042, 0.019, 0.01, -0.86);
            box(ivory, -0.097, y + 0.011, 0.063, 0.071, 0.019, 0.01, 0.93);
          }
          box(dark, 0.047, y + 0.017, 0.051, 0.184, 0.026, 0.012);
          box(sky, 0.016, y - 0.022, 0.051, 0.122, 0.02, 0.012);
          if (v === 2) box(colors[i], -0.21, y, 0, 0.068, 0.083, 0.03);
        }
        box(a ?? oak, 0.245, 0.318, 0.01, 0.064, 0.117, 0.068);
        tube(coral, 0.245, 0.302, 0.042, 0.046, 0.373);
        tube(dark, 0.245, 0.508, 0.042, 0.046, 0.039);
        tube(honey, 0.245, 0.087, 0.042, 0.046, 0.057, 0);
      },
      pinboard() {
        if (second) box(a ?? oak, 0, 0.124, 0.082, 0.571, 0.206, 0.075);
        if (v === 2)
          for (let i = -2; i <= 2; i++) {
            box(dark, i * 0.093, 0.26, 0.049, 0.016, 0.449, 0.013);
            box(dark, 0, 0.26 + i * 0.085, 0.049, 0.541, 0.016, 0.013);
          }
        frame(0.62, 0.532);
        for (let i = 0; i < 3; i++) {
          box(
            colors[i],
            i * 0.167 - 0.166,
            0.26 + 0.068 * (i % 2),
            0.056,
            0.144,
            0.19,
            0.014,
            i * 0.13 - 0.15,
          );
          ball(
            dark,
            i * 0.167 - 0.166,
            0.328 + 0.068 * (i % 2),
            0.069,
            0.029,
            0.029,
            0.019,
          );
        }
      },
    };

    models[id]();
    if (second && id === "guitar") {
      for (const p of root.children) {
        p.position.multiply(new T.Vector3(0.84, 0.72, 0.91));
        p.scale.multiply(new T.Vector3(0.84, 0.72, 0.91));
      }
      box(ivory, 0, 0.696, 0.045, 0.112, 0.044, 0.031);
    }
    return root;
  }
  function place(
    parent: T.Object3D,
    id: Asset,
    x: number,
    y: number,
    z: number,
    scale = 1,
    yaw = 0,
    style: Style = {},
  ) {
    const o = create(id, style);
    o.position.set(x, y, z);
    o.rotation.y = yaw;
    o.scale.multiplyScalar(scale);
    parent.add(o);
    return o;
  }
  // Preserve moving roots, texture maps and reward hit targets.
  function batch(parent: T.Object3D) {
    const meshes: T.Mesh[] = [];
    for (const o of parent.children) {
      if (
        o.userData.asset &&
        !o.userData.itemKey &&
        o.children.every(
          (m) =>
            m instanceof T.Mesh &&
            m.material.roughness === 0.83 &&
            !m.material.metalness,
        )
      )
        meshes.push(...(o.children as T.Mesh[]));
      else if (
        o instanceof T.Mesh &&
        o.material instanceof T.MeshStandardMaterial &&
        !o.material.map &&
        !o.userData.unique
      )
        meshes.push(o);
    }
    if (meshes.length < 2) return;
    const chunks = meshes.map((m) => {
      m.updateMatrix();
      const g = m.geometry.index
        ? m.geometry.toNonIndexed()
        : m.geometry.clone();
      g.applyMatrix4(m.matrix);
      if (m.parent !== parent) {
        m.parent!.updateMatrix();
        g.applyMatrix4(m.parent!.matrix);
      }
      const attr = new T.Float32BufferAttribute(
        new Float32Array(g.attributes.position.count * 3),
        3,
      );
      const { r, g: green, b } = (m.material as T.MeshStandardMaterial).color;
      for (let i = 0; i < attr.count; i++) attr.setXYZ(i, r, green, b);
      g.setAttribute("color", attr);
      return g;
    });
    const merged = mergeGeometries(chunks);
    if (!merged) throw new Error("Incompatible interior geometry");
    batches.push(merged);
    const mat = vertexPaint;
    for (const m of meshes)
      (m.parent === parent ? m : m.parent!).removeFromParent();
    parent.add(new T.Mesh(merged, mat));
  }
  return {
    create,
    place,
    batch,
    dispose() {
      for (const o of [
        vertexPaint,
        ...batches,
        ...solids.values(),
        ...paints.values(),
      ])
        o.dispose();
    },
  };
}
type Dimensions = [
  c: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  rz?: number,
  rx?: number,
];
