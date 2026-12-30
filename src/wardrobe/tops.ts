import { embroidery } from "./embroidery";
import { tailoring } from "./tailoring";
import type { Top } from "./catalog";
import { Pattern, bell, power, ivory, gold, type Point } from "./mesh";
import { ramp } from "./fit";
const { sin, cos, abs } = Math;
export function top(m: Pattern, p: Top & { id: string }) {
  const slim = m.fit.female,
    knit = p.template === "knit",
    hood = p.collar === "hood";
  const hem = p.hem + (slim ? 0.043 : 0),
    rib = knit || hood ? 0.065 : 0.022;
  function chest(y: number, a: number, lift = 0): Point {
    const neck = ramp((y - 1.42) / 0.11),
      waist = bell((y - 1.07) / 0.16);
    const tension = ramp((y - hem) / rib);
    const fold =
      p.folds *
      (0.003 * sin(7 * a + 4 * y) +
        0.006 *
          sin(56 * y + 3 * sin(a) + cos(4 * a)) *
          bell((y - hem - 0.105) / 0.077) +
        0.004 * cos(9 * a + 19 * y) * bell((y - 1.34) / 0.16));
    const edge = (knit || hood ? 0.016 : 0.004) * (1 - tension);
    const flare =
      (slim ? 0.028 : 0.012) * (1 - ramp((y - hem) / 0.147)) +
      0.006 * bell((y - hem - 0.046) / 0.04);
    const w =
      flare +
      ((slim ? 0.213 : 0.242) -
        waist * (slim ? 0.042 : 0.033) +
        0.012 * bell((y - 1.41) / 0.064)) *
        p.ease;
    const d =
      0.022 * (1 - ramp((y - hem) / 0.129)) +
      ((slim ? 0.152 : 0.164) - 0.025 * waist) * p.ease;
    const looseness =
      p.drape === "box"
        ? 0.024 * waist
        : p.drape === "bell"
          ? 0.032 * (1 - tension)
          : 0;
    const relief =
      p.detail === "rib"
        ? 0.002 * cos(32 * a)
        : p.detail === "quilt"
          ? 0.005 * abs(sin(y * 42 + 1.5 * abs(sin(8 * a))))
          : 0;
    const fall =
      (1 - ramp((y - hem) / 0.14)) *
      (p.drape === "curve"
        ? 0.035 * sin(a) ** 2
        : p.drape === "tail"
          ? (-0.06 * (1 - cos(a))) / 2
          : p.drape === "split"
            ? 0.045 * abs(sin(a)) ** 20
            : 0);
    const x =
      (w + fold + looseness + relief - edge) * (1 - neck) + 0.086 * neck + lift;
    const z =
      (d + fold + looseness * 0.55 + relief - edge) * (1 - neck) +
      0.083 * neck +
      lift;
    return [
      x * power(sin(a), 0.92),
      y + fall + 0.005 * sin(3 * a + 0.4) * (1 - neck) - 0.028 * neck * cos(a),
      z * power(cos(a), 0.92),
    ];
  }
  m.grid(
    "torso",
    36,
    48,
    (t, a) => chest(hem + (1.53 - hem) * t, a),
    (t, a) => 0.96 + 0.04 * t + (knit ? 0.04 * cos(a * 24) : 0),
  );
  function band(y: number, h: number, shade: number, ribbed = false) {
    m.grid(
      "torso",
      5,
      ribbed ? 128 : 48,
      (t, a) => chest(y + t * h, a, 0.003 + 0.002 * sin(t * Math.PI)),
      (t, a) =>
        shade *
        (0.94 + 0.06 * sin(Math.PI * t) + (ribbed ? 0.1 * cos(48 * a) : 0)),
    );
  }
  band(hem, rib, 0.81, knit || hood);
  m.ring("torso", (a) => chest(hem + rib, a, 0.003), 0.003, 0.65);
  tailoring(m, p, chest, hem);
  if (p.id.startsWith("edition-")) embroidery(m, p.id.slice(8), chest);
  if (knit && !p.detail && !p.front) {
    for (const [offset, height] of [
      [0, 0.01],
      [0.035, 0.029],
      [0.092, 0.01],
    ]) {
      m.grid(
        "torso",
        3,
        96,
        (t, a) =>
          chest(
            1.25 +
              offset +
              t * height +
              0.019 * abs(sin(12 * a)) +
              0.037 * (1 - cos(a)),
            a,
            0.004,
          ),
        ivory,
      );
    }
  }
  if (p.stripe) {
    for (const y of [1.19, 1.235])
      m.grid("torso", 3, 48, (t, a) => chest(y + t * 0.024, a, 0.003), ivory);
  }
  const collar =
    p.collar === "stand"
      ? 0.053
      : hood
        ? 0.078
        : p.collar === "high"
          ? 0.071
          : 0.029;
  m.grid(
    "torso",
    8,
    96,
    (t, a) => {
      const r =
        0.118 -
        0.026 * t +
        0.006 * sin(t * Math.PI) +
        (hood ? 0.044 * (1 - cos(a)) + 0.024 : 0);
      return [
        r * sin(a),
        1.502 - 0.036 * cos(a) + collar * t - (hood ? 0.046 * abs(sin(a)) : 0),
        r * cos(a),
      ];
    },
    (t, a) => 0.75 + 0.1 * cos(32 * a) + 0.11 * t,
  );
  m.ring(
    "torso",
    (a) => [
      (0.092 + (hood ? 0.044 * (1 - cos(a)) + 0.024 : 0)) * sin(a),
      1.502 - 0.036 * cos(a) + collar - (hood ? 0.046 * abs(sin(a)) : 0),
      (0.092 + (hood ? 0.044 * (1 - cos(a)) + 0.024 : 0)) * cos(a),
    ],
    0.005,
    0.59,
  );
  if (hood) {
    // Gathered hood with a deep back fold and twin drawcords.
    m.grid(
      "torso",
      18,
      40,
      (t, a) => {
        const r = sin(t * Math.PI) ** 0.56;
        return [
          0.207 * r * sin(a),
          1.223 + 0.34 * t,
          0.101 * r * cos(a) - 0.14,
        ];
      },
      (t, a) => 0.81 + 0.12 * cos(5 * a + 3 * t),
    );
    for (const side of [-1, 1]) {
      const x = side * 0.059;
      m.cord(
        "torso",
        [
          [x, 1.501, 0.134],
          [x * 1.1, 1.421, 0.189],
          [x * 0.86, 1.326, 0.198],
          [x * 1.06, 1.26 + side * 0.022, 0.188],
        ],
        0.005,
        ivory,
      );
      m.cord(
        "torso",
        [
          [x * 1.06, 1.26 + side * 0.022, 0.188],
          [x * 1.06, 1.233 + side * 0.022, 0.188],
        ],
        0.007,
        gold,
        3,
      );
    }
  }
  if (p.pocket !== "none") {
    const pouch = p.pocket === "pouch";
    function patch(t: number, u: number): Point {
      const a =
        (pouch ? 0 : 0.46) +
        (u - 0.5) * (pouch ? 1.52 - 0.57 * ramp((t - 0.23) / 0.77) : 0.41);
      return chest(
        (pouch ? hem + 0.086 : 1.215) +
          t * (pouch ? 0.159 : 0.117) +
          0.017 * (1 - t) * abs(2 * u - 1),
        a,
        0.008 + 0.005 * sin(Math.PI * u),
      );
    }
    m.grid("torso", 12, 20, patch, 0.87, false);
    for (const side of [0, 1])
      m.cord(
        "torso",
        Array.from({ length: 9 }, (_, i) => patch(i / 8, side)),
        0.004,
        0.62,
      );
    m.cord(
      "torso",
      Array.from({ length: 13 }, (_, i) => patch(1, i / 12)),
      0.0035,
      0.57,
    );
    m.cord("torso", [patch(0.91, 0.67), patch(0.91, 0.92)], 0.006, ivory, 4);
  }
  for (const s of [-1, 1]) {
    function sleeve(y: number, a: number, lift = 0): Point {
      const shoulder = Math.min(1, Math.max(0, (y - 1.405) / 0.09)) ** 2,
        fore = ramp((1.15 - y) / 0.34),
        elbow = bell((y - 1.126) / 0.067);
      const x =
        (slim ? 0.194 : 0.201) +
        (slim ? 0.013 : 0.035) * ramp((1.484 - y) / 0.08) +
        (0.06 * ramp((1.431 - y) / 0.3) + 0.025 * fore) * (slim ? 1.09 : 1);
      const r =
        (0.099 -
          0.026 * fore -
          0.009 * elbow +
          0.008 * bell((y - 1.373) / 0.085)) *
        p.ease *
        (slim ? 0.9 : 1);
      const crease =
        0.006 *
          p.folds *
          sin(75 * y + 2 * cos(a) + s) *
          (elbow + bell((y - p.sleeve - 0.088) / 0.06)) +
        0.003 * sin(5 * a + 14 * y);
      const volume =
        p.drape === "balloon"
          ? 0.023 * bell((y - 0.994) / 0.118)
          : p.drape === "bell"
            ? 0.024 * bell((y - 0.89) / 0.092)
            : 0;
      const radius =
        (r + volume + crease - 0.01 * (1 - ramp((y - p.sleeve) / p.cuff))) *
          Math.sqrt(1 - shoulder) +
        lift;
      return [
        s * x + radius * sin(a),
        y,
        radius * 1.08 * cos(a) + 0.056 * fore,
      ];
    }
    m.grid("arm", p.template === "tee" ? 18 : 36, 28, (t, a) =>
      sleeve(p.sleeve + (1.495 - p.sleeve) * t, a),
    );
    m.grid(
      "arm",
      6,
      64,
      (t, a) => sleeve(p.sleeve + p.cuff * t, a, 0.004),
      (_, a) => 0.76 + 0.08 * cos(24 * a),
    );
    function sleeveBand(height: number, depth: number, shade: number) {
      m.grid(
        "arm",
        4,
        32,
        (t, a) => sleeve(height + t * depth, a, 0.005),
        shade,
      );
    }
    if (p.detail === "varsity" || p.detail === "twin") {
      const y = p.template === "long" ? 1.123 : p.sleeve + p.cuff + 0.015;
      if (p.template === "long") {
        m.grid(
          "arm",
          15,
          32,
          (t, a) => sleeve(1.09 + t * 0.31, a, 0.009),
          1.52,
        );
        m.ring("arm", (a) => sleeve(1.09, a, 0.007), 0.006, 0.55);
      }
      sleeveBand(y, 0.017, ivory);
      sleeveBand(y + 0.032, 0.011, ivory);
    }
    if (p.detail === "elbow") {
      m.grid(
        "arm",
        12,
        24,
        (t, a) =>
          sleeve(
            1.116 + 0.093 * t * cos(a),
            Math.PI + 0.82 * t * sin(a),
            0.008,
          ),
        0.46,
      );
      m.ring(
        "arm",
        (a) => sleeve(1.116 + 0.093 * cos(a), Math.PI + 0.82 * sin(a), 0.009),
        0.003,
        ivory,
      );
    }
    if (p.detail === "raglan" || p.detail === "piping") {
      if (p.detail === "raglan")
        m.grid(
          "arm",
          18,
          28,
          (t, a) => sleeve(1.236 + 0.24 * t, a, 0.005),
          0.44,
        );
      // Register trim on the same longitudinal loops as the sleeve.
      const rows = p.template === "tee" ? 18 : 36;
      for (const angle of [0.68, 0.93]) {
        m.grid(
          "arm",
          rows - 1,
          4,
          (t, u) =>
            sleeve(
              p.sleeve + ((1.495 - p.sleeve) * t * (rows - 1)) / rows,
              s * angle + (u - 0.5) * 0.117,
              p.detail === "raglan" ? 0.008 : 0.003,
            ),
          ivory,
          false,
        );
      }
    }
    if (p.detail === "sash" || p.detail === "chevron")
      sleeveBand(p.sleeve + p.cuff, 0.029, ivory);
    if (p.template === "shirt") {
      m.cord(
        "arm",
        [
          sleeve(p.sleeve + 0.016, 0.25, 0.009),
          sleeve(p.sleeve + p.cuff, 0.25, 0.009),
        ],
        0.005,
        ivory,
        4,
      );
      m.ring("arm", (a) => sleeve(p.sleeve + p.cuff, a, 0.005), 0.003, 0.57);
    }
    m.ring("arm", (a) => sleeve(p.sleeve, a, 0.002), 0.004, 0.56, 28);
    m.grid(
      "arm",
      1,
      28,
      (t, a) => sleeve(p.sleeve + 0.003 * t, a, -0.027 * t),
      0.55,
    );
  }
}
