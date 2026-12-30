import type { Bottom } from "./catalog";
import {
  Pattern,
  jade,
  coral,
  midnight,
  gold,
  bell,
  power,
  skin,
  ivory,
  type Point,
} from "./mesh";
import { ramp } from "./fit";
const { sin, cos, PI } = Math;
export function bottom(m: Pattern, p: Bottom & { id: string }) {
  const slim = m.fit.female,
    short = p.template === "shorts",
    waist = slim ? 0.959 : 0.913;
  // A continuous gusset covers the gap between independently rotating thigh shells.
  m.grid(
    "torso",
    14,
    28,
    (t, a) => {
      const y = 0.637 + 0.159 * t;
      const r = Math.sqrt(1 - (1 - t) ** 2);
      return [0.106 * r * sin(a), y, (0.043 + 0.091 * ramp(t)) * r * cos(a)];
    },
    (t) => 0.65 + 0.27 * t,
  );
  for (const s of [-1, 1]) {
    function leg(y: number, a: number, lift = 0): Point {
      const knee = bell((y - 0.46) / 0.069),
        high = ramp((y - 0.32) / 0.43),
        join = ramp((y - 0.64) / 0.142);
      const x = 0.153 - 0.038 * high;
      const crease =
        p.folds *
        (0.003 * sin(6 * a + 7 * y) +
          0.0065 *
            (knee +
              bell((y - 0.69) / 0.055) +
              bell((y - p.hem - 0.083) / 0.054)) *
            sin(y * 65 + 2 * cos(a) + s * sin(a)));
      const r =
        (0.107 +
          0.014 * high -
          0.008 * knee +
          0.009 * bell((y - p.hem - 0.085) / 0.06) +
          crease) *
        p.ease *
        (slim ? 0.955 : 1);
      const cuff = short ? 0.003 : 0.014;
      const height = y - p.hem;
      const shape = short ? ramp(height / 0.19) : ramp(height / 0.53);
      const width = {
        taper: -0.016 * (1 - shape),
        boot: 0.036 * (1 - shape) ** 2,
        wide: 0.033 * (1 - shape) + 0.013 * knee,
        barrel: 0.021 * bell((y - 0.4) / 0.202),
        straight: 0.007 * knee,
        jog:
          0.022 * bell((y - 0.32) / 0.102) - 0.014 * (1 - ramp(height / 0.084)),
        pleat: 0.006 * cos(10 * a) * high,
        vent: 0.014 * (1 - shape),
      }[p.cut ?? "straight"];
      const split =
        p.cut === "vent"
          ? 0.079 *
            bell((Math.abs(a) - PI / 2) / 0.405) *
            (1 - ramp(height / 0.122))
          : 0;
      const radius = r + lift + width - cuff * (1 - ramp(height / p.cuff));
      const outer = power(sin(a), 0.9);
      const tuck =
        1 -
        0.105 * ramp((y - 0.751) / 0.111) -
        0.115 * ramp((y - 0.845) / 0.051);
      const w =
        ((slim ? 0.225 : 0.232) * p.ease + 0.003 * sin(y * 34 + 3 * a) + lift) *
        tuck;
      const hip = outer * s > 0 ? outer * w : 0;
      const depth =
        tuck * (0.147 + (slim ? -0.006 : 0) + lift) * power(cos(a), 0.88);
      return [
        (x * s + radius * outer) * (1 - join) + hip * join,
        y + split,
        (0.014 * knee + radius * 1.04 * power(cos(a), 0.92)) * (1 - join) +
          depth * join,
      ];
    }
    m.grid(
      "leg",
      short ? 25 : 44,
      36,
      (t, a) => leg(p.hem + (waist - p.hem) * t, a),
      (t, a) => 0.91 + 0.045 * sin(a * 4) + 0.04 * t,
    );
    m.grid(
      "leg",
      5,
      36,
      (t, a) => leg(p.hem + p.cuff * t, a, 0.004),
      short ? 1.19 : 0.76,
    );
    m.ring("leg", (a) => leg(p.hem + p.cuff, a, 0.004), 0.003, 0.57);
    m.grid("leg", 1, 36, (t, a) => leg(p.hem + 0.002 * t, a, -0.033 * t), 0.55);
    const seam = Array.from({ length: 28 }, (_, i) =>
      leg(
        p.hem + p.cuff + ((0.809 - p.hem - p.cuff) * i) / 27,
        (s * PI) / 2,
        0.002,
      ),
    );
    m.cord("leg", seam, 0.0027, 0.65, 32);
    if (p.pocket) {
      function patch(t: number, u: number, lift = 0.009) {
        return leg(
          (short ? 0.613 : 0.542) + 0.134 * t,
          s * (0.42 + u * 1.22),
          lift,
        );
      }
      // Mirror the angular parameter, preserving winding on the right pocket.
      m.grid("leg", 12, 16, (t, u) => patch(t, s > 0 ? u : 1 - u), 0.88, false);
      m.grid(
        "leg",
        5,
        16,
        (t, u) => patch(0.76 + 0.25 * t, s > 0 ? u : 1 - u, 0.015),
        1.16,
        false,
      );
      m.cord(
        "leg",
        [patch(0.86, 0.25, 0.021), patch(0.86, 0.44, 0.021)],
        0.005,
        ivory,
        4,
      );
    }
    const trim = p.trim;
    function trace(
      from: number,
      to: number,
      angle: (t: number) => number,
      width: number,
      shade: number,
      lift = 0.009,
    ) {
      m.cord(
        "leg",
        Array.from({ length: 31 }, (_, i) =>
          leg(from + ((to - from) * i) / 30, s * angle(i / 30), lift),
        ),
        width,
        shade,
        32,
      );
    }
    function flap(
      y: number,
      h: number,
      start: number,
      span: number,
      shade: number,
      lift = 0.011,
    ) {
      m.grid(
        "leg",
        9,
        14,
        (t, u) =>
          leg(
            y + h * t,
            s * (start + span * (s > 0 ? u : 1 - u)),
            lift + 0.003 * sin(PI * t),
          ),
        shade,
        false,
      );
    }
    switch (p.id) {
      case "edition-oxford":
        for (const a of [0.47, 0.65])
          trace(0.199, 0.79, () => a, 0.004, a > 0.5 ? gold : midnight);
        flap(0.169, 0.047, -0.63, 2.38, 0.49);
        flap(0.205, 0.012, -0.63, 2.38, gold, 0.017);
        break;
      case "edition-trek":
        flap(0.353, 0.154, -0.56, 1.24, midnight, 0.014);
        for (let j = 0; j < 4; j++)
          flap(0.366 + j * 0.034, 0.022, -0.48, 1.08, 0.84, 0.022);
        flap(0.264, 0.047, 0.55, 1.34, coral);
        break;
      case "edition-rally":
        for (const [y, h, c] of [
          [0.28, 0.062, coral],
          [0.354, 0.029, ivory],
          [0.4, 0.109, midnight],
        ])
          m.grid(
            "leg",
            8,
            22,
            (t, u) => leg(y + h * t + 0.108 * u, s * (1.9 * u - 0.63), 0.016),
            c,
            false,
          );
        for (let j = 0; j < 3; j++)
          flap(0.628 + j * 0.042, 0.022, -0.22, 0.55, j === 2 ? coral : ivory);
        break;
      case "edition-relay":
        for (const [y, h, c] of [
          [0.595, 0.067, midnight],
          [0.669, 0.024, gold],
        ])
          m.grid(
            "leg",
            6,
            24,
            (t, u) =>
              leg(y + h * t + 0.07 * u * u, s * (1.68 * u - 0.65), 0.014),
            c,
            false,
          );
        break;
      case "edition-marina":
        for (const y of [0.563, 0.597]) flap(y, 0.017, -0.65, 2.61, ivory);
        for (const a of [0.12, 0.51]) trace(0.653, 0.772, () => a, 0.005, gold);
        flap(0.68, 0.056, 0.17, 0.285, midnight);
        break;
      case "edition-mosaic":
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 3; j++)
            m.grid(
              "leg",
              4,
              4,
              (t, u) =>
                leg(
                  0.553 + 0.079 * j + 0.037 * (u + t - 1),
                  s * (i * 0.55 - 0.38 + 0.26 * (t - u)),
                  0.023,
                ),
              [jade, coral, ivory, midnight][(i + j + (s > 0 ? 1 : 0)) % 4],
              false,
            );
        break;
    }
    if (trim === "stripe" || trim === "double" || trim === "panel") {
      const w = trim === "panel" ? 0.91 : 0.32;
      const rows = short ? 25 : 44;
      const end = Math.floor((rows * (0.802 - p.hem)) / (waist - p.hem));
      const height = (t: number) => p.hem + (t * end * (waist - p.hem)) / rows;
      const angle = (t: number) => 1.04 - 0.12 * sin(PI * t);
      m.grid(
        "leg",
        end,
        6,
        (t, u) => leg(height(t), s * angle(t) + (u - 0.5) * w, 0.004),
        trim === "panel" ? 0.38 : ivory,
        false,
      );
      for (const edge of [-1, 1])
        m.grid(
          "leg",
          end,
          2,
          (t, u) =>
            leg(
              height(t),
              s * (angle(t) + edge * (w / 2 + 0.065)) + (u - 0.5) * 0.054,
              0.004,
            ),
          ivory,
          false,
        );
      if (trim === "double")
        for (const h of [0.006, 0.046])
          m.ring("leg", (a) => leg(p.hem + h, a, 0.014), 0.008, ivory);
    }
    if (trim === "welt") {
      for (const y of [0.221, 0.253])
        m.ring("leg", (a) => leg(y, a, 0.006), 0.005, 0.59);
      trace(0.633, 0.788, (t) => 0.49 + 0.66 * t, 0.006, 0.42, 0.004);
    }
    if (trim === "studs" && !short) {
      for (const y of [0.285, 0.329])
        m.ring("leg", (a) => leg(y, a, 0.005), 0.007, ivory);
      flap(0.403, 0.103, 0.15, 1.22, 0.65);
    }
    if (trim === "crease" || trim === "belt") {
      trace(p.hem + 0.005, 0.825, () => 0, 0.004, 0.58);
      trace(p.hem + 0.005, 0.81, () => PI, 0.003, 0.55);
      if (trim === "belt") {
        flap(0.765, 0.037, 0.06, 1.52, 0.32);
        for (const a of [0.18, 1.32])
          trace(0.753, 0.815, () => a, 0.008, 1.38, 0.021);
      }
    }
    if (trim === "cargo" || trim === "tool") {
      const y = short ? 0.564 : 0.358;
      flap(y, 0.148, 0.681, 1.225, 0.82, 0.026);
      flap(y + 0.106, 0.046, 0.65, 1.28, 1.16, 0.038);
      for (const a of [0.86, 1.71])
        trace(y + 0.108, y + 0.124, () => a, 0.007, gold, 0.045);
      if (trim === "tool")
        m.cord(
          "leg",
          [
            leg(0.604, s * 1.52, 0.018),
            leg(0.572, s * 1.54, 0.064),
            leg(0.498, s * 1.54, 0.064),
            leg(0.48, s * 1.54, 0.015),
          ],
          0.011,
          1.22,
        );
    }
    if (trim === "studs" || trim === "welt") {
      flap(0.702, 0.023, 0.24, 0.89, 0.53);
      for (let j = 0; j < 3; j++) {
        const y = 0.706 + j * 0.044;
        trace(
          y,
          y + 0.009,
          () => 0.29,
          trim === "studs" ? 0.012 : 0.006,
          gold,
          0.019,
        );
      }
    }
    if (trim === "patch") {
      for (let j = 0; j < 3; j++) {
        const y = 0.26 + j * 0.155 + s * 0.044;
        flap(y, 0.134, 0.09 + j * 0.16, 1.46, j === 1 ? 1.57 : 0.58);
        trace(y, y + 0.134, () => 0.09 + j * 0.16, 0.003, ivory, 0.017);
      }
    }
    if (trim === "chevron" || trim === "kneepad") {
      if (trim === "kneepad") {
        m.grid(
          "leg",
          12,
          24,
          (t, a) =>
            leg(
              0.461 + 0.113 * t * cos(a),
              1.08 * t * sin(a),
              0.018 + 0.016 * (1 - t * t),
            ),
          0.52,
        );
        for (let i = 0; i < 5; i++)
          flap(0.406 + i * 0.025, 0.011, -0.665, 1.33, 1.24, 0.037);
      } else
        for (let i = 0; i < 3; i++)
          m.grid(
            "leg",
            4,
            36,
            (t, a) =>
              leg(
                0.362 + 0.058 * i + 0.012 * t + 0.079 * Math.abs(sin(a)),
                a,
                0.006,
              ),
            ivory,
          );
    }
    if (trim === "zip") {
      trace(0.191, 0.392, (t) => 0.81 + 0.24 * t, 0.005, ivory);
      trace(0.345, 0.395, () => 1.05, 0.009, gold, 0.018);
    }
    if (trim === "straps") {
      m.cord(
        "leg",
        [
          leg(0.743, s * 0.76, 0.015),
          leg(0.598, s * 1.18, 0.05),
          leg(0.529, s * 1.73, 0.062),
          leg(0.644, s * 2.39, 0.011),
        ],
        0.012,
        0.42,
        26,
      );
      flap(0.301, 0.048, 0.29, 2.37, 1.45);
    }
    if (trim === "piping") {
      m.ring("leg", (a) => leg(p.hem, a, 0.005), 0.007, ivory);
      trace(p.hem + 0.057, 0.826, () => 1.57, 0.006, ivory);
    }
    if (trim === "lace") {
      m.cord(
        "leg",
        [
          [0, 0.818, 0.154],
          [s * 0.077, 0.848, 0.161],
          [s * 0.031, 0.792, 0.174],
          [s * 0.055, 0.712, 0.182],
        ],
        0.005,
        ivory,
      );
      m.ring("leg", (a) => leg(p.hem + 0.047, a, 0.005), 0.01, 0.57);
    }
    if (short) {
      m.grid(
        "leg",
        30,
        24,
        (t, a) => {
          const y = 0.126 + (p.hem + 0.042 - 0.126) * t;
          const r =
            (0.052 +
              0.02 * ramp((y - 0.156) / 0.159) +
              0.009 * bell((y - 0.336) / 0.072) +
              0.015 * ramp((y - 0.45) / 0.15)) *
            (slim ? 0.92 : 1);
          return [
            s * (0.154 - 0.022 * t) + r * sin(a),
            y,
            r * cos(a) + 0.016 * bell((y - 0.47) / 0.072),
          ];
        },
        skin,
      );
    }
  }
}
