import type { Top } from "./catalog";
import { Pattern, ivory, gold, type Point } from "./mesh";
import { ramp } from "./fit";

type Chest = (y: number, a: number, lift?: number) => Point;
const { sin, cos, abs, PI } = Math;
export function tailoring(m: Pattern, p: Top, chest: Chest, hem: number) {
  const sides = [-1, 1];
  function seam(path: (t: number) => Point, r: number, shade: number, n = 20) {
    m.cord(
      "torso",
      Array.from({ length: n + 1 }, (_, i) => path(i / n)),
      r,
      shade,
      n,
    );
  }
  function button(
    y: number,
    a: number,
    r = 0.009,
    shade = ivory,
    lift = 0.016,
  ) {
    const [x, h, z] = chest(y, a, lift);
    m.grid(
      "torso",
      6,
      10,
      (t, b) => [
        x + r * sin(t * PI) * sin(b),
        h - r * cos(t * PI),
        z + r * 0.64 * sin(t * PI) * cos(b),
      ],
      shade,
    );
  }
  function strip(
    y: number,
    height: number,
    shade: number,
    shape: (a: number) => number = () => 0,
  ) {
    m.grid(
      "torso",
      5,
      96,
      (t, a) => chest(y + height * t + shape(a), a, 0.004),
      shade,
    );
  }
  if (p.collar === "point" || p.collar === "polo") {
    for (const s of sides) {
      m.grid(
        "torso",
        10,
        10,
        (t, u) => {
          const a = s * (0.038 + 0.57 * u + 0.34 * t);
          return chest(
            1.48 - 0.132 * t * (1 - 0.59 * u) - 0.007 * u,
            a,
            0.014 + 0.013 * t,
          );
        },
        p.collar === "polo" ? ivory : 0.77,
        false,
      );
      seam(
        (t) =>
          chest(1.48 - 0.132 * t, s * (0.038 + 0.34 * t), 0.017 + 0.013 * t),
        0.003,
        0.46,
      );
    }
  }
  if (p.collar === "shawl" || p.collar === "v") {
    for (const s of sides) {
      const path = (t: number, u: number) =>
        chest(
          1.325 + 0.176 * t,
          s * (t * 0.68 + u * (p.collar === "v" ? 0.093 : 0.275)),
          0.008 + 0.012 * sin(PI * u),
        );
      m.grid("torso", 16, 6, path, p.collar === "v" ? ivory : 0.7, false);
      seam((t) => path(t, 1), 0.003, 0.52);
    }
  }
  const front = p.front;
  if (front) {
    const low = {
      zip: hem,
      buttons: hem + 0.012,
      henley: 1.291,
      quarter: 1.17,
      bib: 1.286,
      toggle: 1.033,
      lace: 1.29,
      wrap: hem + 0.055,
    }[front];
    const high = p.collar === "v" || p.collar === "shawl" ? 1.33 : 1.472;
    const angle = (t: number) => (front === "wrap" ? (1 - t) * 1.18 : 0);
    const line = (t: number, u: number, lift = 0.008) =>
      chest(
        low + t * (high - low),
        angle(t) + (u - 0.5) * (front === "wrap" ? 0.23 : 0.15),
        lift,
      );
    m.grid("torso", 26, 6, line, 0.67, false);
    for (const u of [0, 1]) seam((t) => line(t, u), 0.0033, 0.48);
    if (front === "zip" || front === "quarter" || front === "bib") {
      seam((t) => line(t, 0.5, 0.012), 0.005, ivory);
      for (let i = 1; i < 5; i++)
        button(high - 0.018 * i, 0, 0.005, gold, 0.016);
      m.cord(
        "torso",
        [line(0.946, 0.5, 0.02), line(0.91, 0.8, 0.034), line(0.84, 1, 0.031)],
        0.007,
        gold,
      );
    } else if (front === "lace") {
      for (let i = 0; i < 4; i++)
        for (const s of sides)
          seam(
            (t) => chest(low + 0.042 * (i + t), s * (t - 0.5) * 0.24, 0.018),
            0.004,
            ivory,
            6,
          );
    } else if (front === "toggle") {
      for (let i = 0; i < 4; i++) {
        const y = 1.09 + 0.099 * i;
        seam(
          (t) => chest(y - 0.006 * sin(t * PI), 0.64 * (t - 0.5), 0.016),
          0.007,
          0.39,
          10,
        );
        seam((t) => chest(y, 0.29 * (t - 0.5), 0.027), 0.011, gold, 6);
      }
    } else {
      const count = front === "henley" ? 3 : 6;
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        button(
          low + t * (high - low),
          angle(t),
          0.01,
          p.template === "knit" ? gold : ivory,
        );
      }
    }
  }
  const d = p.detail;
  if (
    d === "sash" ||
    d === "chevron" ||
    d === "yoke" ||
    d === "sailor" ||
    d === "raglan"
  ) {
    const contour = (a: number) => {
      if (d === "sash") return 0.165 * sin(a);
      if (d === "chevron") return 0.114 * abs(sin(a));
      if (d === "yoke") return 0.051 * (1 - cos(a)) + 0.028 * abs(sin(10 * a));
      if (d === "sailor") return 0.137 * Math.min(1, abs(sin(a)) * 1.65);
      return 0.173 * ramp((abs(sin(a)) - 0.35) / 0.53);
    };
    const y =
      d === "raglan"
        ? 1.245
        : d === "sailor"
          ? 1.247
          : d === "yoke"
            ? 1.253
            : 1.172;
    strip(y, d === "sash" ? 0.077 : 0.045, ivory, contour);
    strip(y - 0.026, 0.012, d === "sailor" ? ivory : 0.5, contour);
  }
  if (d === "twin")
    for (let i = 0; i < 8; i++) strip(1.011 + i * 0.05, 0.019, ivory);
  if (d === "varsity" && p.template !== "long") {
    for (const s of sides)
      seam(
        (t) => chest(1.249 + 0.147 * t, s * (0.32 + 0.35 * t), 0.012),
        0.009,
        ivory,
      );
    seam(
      (t) => chest(1.286 + 0.011 * sin(PI * t), 0.81 * (t - 0.5), 0.012),
      0.006,
      ivory,
    );
  }
  if (d === "rib" || d === "cable" || d === "pleats") {
    const n = d === "rib" ? 32 : d === "pleats" ? 6 : 4;
    for (let i = 0; i < n; i++) {
      const a = d === "rib" ? (i * 2 * PI) / n : (i - (n - 1) / 2) * 0.255;
      for (const s of d === "cable" ? sides : [1]) {
        seam(
          (t) =>
            chest(
              hem + 0.072 + t * (1.343 - hem),
              a + (d === "cable" ? s * 0.066 * sin(t * PI * 9) : 0),
              0.005 + (d === "cable" ? 0.004 * s * cos(t * PI * 9) : 0),
            ),
          d === "cable" ? 0.009 : 0.004,
          i % 2 ? 0.68 : 1.24,
          40,
        );
      }
    }
  }
  if (d === "argyle" || d === "stars") {
    for (let i = -2; i <= 2; i++) {
      const center = 0.397 * i;
      if (d === "argyle") {
        m.grid(
          "torso",
          12,
          8,
          (t, u) =>
            chest(
              1.107 + t * 0.238,
              center + (2 * u - 1) * 0.192 * (1 - abs(2 * t - 1)),
              0.007,
            ),
          i % 2 ? ivory : 0.46,
          false,
        );
        for (const s of sides)
          seam(
            (t) =>
              chest(1.09 + t * 0.265, center + s * 0.29 * (2 * t - 1), 0.013),
            0.0025,
            gold,
          );
      } else {
        for (let j = 0; j < 4; j++)
          seam(
            (t) =>
              chest(
                1.261 + 0.066 * cos((j * PI) / 4) * (2 * t - 1),
                center + 0.171 * sin((j * PI) / 4) * (2 * t - 1),
                0.01,
              ),
            0.005,
            ivory,
            8,
          );
        button(1.261, center, 0.013, gold);
      }
    }
  }
  if (d === "quilt" || d === "check") {
    for (let i = 0; i < 6; i++)
      strip(
        0.986 + i * 0.074,
        d === "check" ? 0.026 : 0.009,
        d === "check" ? 0.4 : 0.52,
        d === "check" ? () => 0 : (a) => 0.034 * abs(sin(8 * a)),
      );
    for (let i = 0; i < 16; i++)
      seam(
        (t) => chest(0.937 + 0.488 * t, (i * PI) / 8, 0.007),
        d === "check" ? 0.012 : 0.0028,
        d === "check" ? 0.43 : 0.62,
      );
  }
  if (d === "utility" || d === "bibPocket") {
    for (const s of sides) {
      const patch = (t: number, u: number, lift = 0.012) =>
        chest(1.183 + t * 0.134, s * (0.21 + u * 0.48), lift);
      m.grid("torso", 10, 10, patch, 0.72, false);
      m.grid(
        "torso",
        4,
        10,
        (t, u) => patch(0.76 + 0.26 * t, u, 0.021),
        1.23,
        false,
      );
      button(1.296, s * 0.45, 0.007, gold, 0.026);
    }
  }
  if (d === "bow") {
    for (const s of sides)
      m.grid(
        "torso",
        10,
        16,
        (t, a) => {
          const r = 0.017 + 0.03 * t;
          return [
            s * (0.009 + 0.072 * t),
            1.439 + r * sin(a),
            0.154 + 0.43 * r * cos(a),
          ];
        },
        0.23,
      );
    button(1.439, 0, 0.023, 0.34, 0.031);
  }
}
