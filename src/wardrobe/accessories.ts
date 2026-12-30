import type { Frames, Hat } from "./catalog";
import {
  Pattern,
  jade,
  midnight,
  coral,
  gold,
  ivory,
  power,
  type Point,
} from "./mesh";
const { sin, cos, PI } = Math;
export function beanie(m: Pattern, p: Hat & { id: string }) {
  const edge = 1.936,
    rx = 0.247 * m.fit.width;
  function cap(t: number, a: number, extra = 0): Point {
    const r =
      Math.sqrt(1 - t * t) * (1 + 0.05 * sin(PI * t)) +
      0.004 * cos(6 * a + 2 * t) * t +
      extra;
    return [
      rx * r * sin(a) - 0.036 * t * t,
      edge + p.rise * t + 0.032 * cos(a) * (1 - t),
      0.265 * r * cos(a) - 0.028 * t,
    ];
  }
  m.grid(
    "head",
    28,
    96,
    (t, a) => cap(sin((t * PI) / 2), a),
    (t, a) => 0.95 + 0.05 * cos(32 * a) + 0.035 * sin(6 * a + 4 * t),
  );
  if (p.id === "edition-cadet") {
    for (const s of [-1, 1]) {
      m.grid(
        "head",
        6,
        24,
        (t, u) => cap(0.09 + 0.46 * u + 0.12 * t, s * (0.56 + 0.32 * u), 0.031),
        ivory,
        false,
      );
      for (const h of [0.16, 0.31])
        m.cord(
          "head",
          [
            cap(h, 0, 0.075),
            cap(h + 0.076, s * 0.122, 0.075),
            cap(h + 0.143, s * 0.255, 0.075),
          ],
          0.011,
          gold,
        );
    }
  }
  if (p.id === "edition-poet") {
    m.grid("head", 8, 64, (t, a) => cap(0.032 + 0.28 * t, a, 0.042), midnight);
    m.ring("head", (a) => cap(0.255, a, 0.055), 0.006, gold);
    for (const [i, c] of [coral, ivory].entries())
      m.grid(
        "head",
        16,
        6,
        (t, u) =>
          cap(
            0.136 + t * (0.77 - i * 0.24),
            -0.72 - t * (0.52 + i * 0.51) + 0.18 * (2 * u - 1) * sin(PI * t),
            0.088 + 0.18 * t,
          ),
        c,
        false,
      );
  }
  if (p.id === "edition-lynx") {
    for (const s of [-1, 1]) {
      const ear = (t: number, a: number): Point => [
        s * (0.154 + t * 0.051) + 0.094 * (1 - t) * sin(a),
        2.073 + 0.182 * t,
        0.075 + 0.081 * (1 - t) * cos(a),
      ];
      m.grid("head", 14, 24, ear, 0.76);
      m.grid(
        "head",
        12,
        12,
        (t, u) => {
          const [x, y, z] = ear(0.21 + 0.62 * t, (u - 0.5) * 1.58);
          return [x, y, z + 0.004];
        },
        jade,
        false,
      );
    }
    m.ring("head", (a) => cap(0.08, a, 0.056), 0.007, gold);
  }
  if (p.template === "cap") {
    const peak = (t: number, u: number): Point => {
      const a = (u - 0.5) * 2.12;
      const [x, y, z] = cap(0.026, a, 0.014);
      const reach = t * (1 - (2 * u - 1) ** 2) ** 0.56;
      return [
        x * (1 + 0.19 * reach),
        y - 0.038 * reach - 0.019 * sin(a) ** 2,
        z + 0.142 * reach,
      ];
    };
    m.grid("head", 12, 40, peak, 0.79, false);
    m.cord(
      "head",
      Array.from({ length: 37 }, (_, i) => peak(1, i / 36)),
      0.006,
      0.47,
      36,
    );
    for (let i = 0; i < 6; i++)
      m.cord(
        "head",
        Array.from({ length: 21 }, (_, j) => cap(j / 20, (i * PI) / 3, 0.008)),
        0.0035,
        0.58,
        24,
      );
    m.ring("head", (a) => cap(0.026, a, 0.012), 0.009, 0.61);
    m.grid(
      "head",
      8,
      16,
      (t, a) => [
        0.021 * sin(PI * t) * sin(a) - 0.036,
        edge + p.rise - 0.017 * cos(PI * t),
        0.021 * sin(PI * t) * cos(a) - 0.028,
      ],
      0.68,
    );
    return;
  }
  if (p.template === "bucket") {
    const brim = (t: number, a: number): Point => {
      const [x, y, z] = cap(0, a, 0.011 + t * 0.413);
      return [x, y - 0.071 * t + 0.009 * sin(4 * a) * t, z];
    };
    m.grid("head", 12, 64, brim, 0.85);
    for (const t of [0.44, 0.73, 1])
      m.ring("head", (a) => brim(t, a), 0.0035, t === 1 ? ivory : 0.59, 64);
    m.grid("head", 6, 64, (t, a) => cap(t * 0.19, a, 0.016), 0.48);
    return;
  }
  if (p.template === "beret") {
    m.grid(
      "head",
      24,
      72,
      (t, a) => {
        const extra = 0.218 * sin(t * PI) ** 1.4 * (1 - 0.41 * sin(a));
        const [x, y, z] = cap(t, a, extra);
        return [
          x - 0.035 * t,
          y - 0.037 * extra + 0.028 * sin(a) * sin(PI * t),
          z,
        ];
      },
      (t, a) => 0.87 + 0.081 * cos(8 * a + 3 * t),
    );
    m.ring("head", (a) => cap(0, a, 0.022), 0.013, 0.42);
    m.cord(
      "head",
      [
        [-0.072, 2.2, -0.028],
        [-0.068, 2.247, -0.026],
        [-0.052, 2.267, -0.017],
      ],
      0.013,
      0.57,
    );
    return;
  }
  if (p.template === "pom") {
    m.grid(
      "head",
      18,
      48,
      (t, a) => {
        const r = 0.079 * sin(PI * t) * (1 + 0.057 * cos(12 * a + 18 * t));
        return [
          r * sin(a) - 0.035,
          edge + p.rise + 0.05 - 0.081 * cos(PI * t),
          r * cos(a) - 0.027,
        ];
      },
      (t, a) => 0.91 + 0.14 * sin(16 * a + t * 18),
    );
    for (const offset of [0.025, 0.056])
      m.grid(
        "head",
        3,
        64,
        (t, a) => cap((offset + t * 0.01) / p.rise, a, 0.059),
        ivory,
      );
  }
  m.grid(
    "head",
    9,
    p.ribs * 3,
    (t, a) =>
      cap(
        (t * p.band) / p.rise,
        a,
        0.035 + 0.01 * sin(t * PI) + 0.004 * cos(p.ribs * a),
      ),
    (t, a) => 0.81 + 0.12 * cos(p.ribs * a),
  );
  for (const y of [0, p.band / p.rise])
    m.ring("head", (a) => cap(y, a, 0.029), 0.006, 0.62, 64);
  m.grid(
    "head",
    5,
    8,
    (t, u) => cap(t * 0.193, 0.33 + u * 0.174, 0.066),
    ivory,
    false,
  );
  m.cord(
    "head",
    [
      cap(0.047, 0.368, 0.072),
      cap(0.137, 0.415, 0.072),
      cap(0.047, 0.465, 0.072),
    ],
    0.003,
    0.51,
    8,
  );
}
export function frames(m: Pattern, p: Frames & { id: string }) {
  const cx = 0.083 * m.fit.width,
    y = 1.824,
    z = m.fit.depth;
  for (const s of [-1, 1]) {
    if (p.id === "edition-vector") {
      m.cord(
        "head",
        [
          [0, y + 0.045, z + 0.009],
          [s * cx, y + 0.061, z],
          [s * 0.158, y + 0.057, z - 0.028],
          [s * 0.186, y + 0.006, z - 0.048],
        ],
        0.008,
        jade,
      );
      m.cord(
        "head",
        [
          [s * 0.155, y - 0.012, z - 0.029],
          [s * 0.182, y + 0.015, z - 0.044],
          [s * 0.201, y + 0.012, z - 0.083],
        ],
        0.009,
        midnight,
      );
    }
    if (p.id === "edition-phoenix") {
      for (let j = 0; j < 3; j++) {
        m.grid(
          "head",
          9,
          6,
          (t, u) => {
            const x = s * (cx + 0.045 + 0.062 * t);
            return [
              x,
              y +
                0.018 -
                j * 0.017 +
                (0.064 - j * 0.009) * t +
                0.016 * (2 * u - 1) * sin(PI * t),
              z - 0.95 * x * x + 0.011,
            ];
          },
          [gold, coral, gold][j],
          false,
        );
      }
    }
    if (p.id === "edition-prism") {
      m.cord(
        "head",
        [
          [s * 0.139, y + 0.032, z - 0.013],
          [s * 0.17, y + 0.042, z - 0.024],
          [s * 0.185, y + 0.007, z - 0.043],
        ],
        0.006,
        gold,
      );
      m.cord(
        "head",
        [
          [s * 0.14, y - 0.03, z - 0.013],
          [s * 0.17, y - 0.022, z - 0.024],
          [s * 0.185, y + 0.007, z - 0.043],
        ],
        0.005,
        gold,
      );
    }
    const outer = s * (cx + p.radius + (p.template === "cat" ? 0.018 : 0));
    if (p.template === "cat" || p.template === "sport") {
      const cat = p.template === "cat";
      const ridge = Array.from({ length: 13 }, (_, i): Point => {
        const a = 0.28 + (i * 1.26) / 12;
        const x =
          s *
          (cx +
            p.radius * power(sin(a), p.roundness) +
            (cat ? 0.021 * sin(a) ** 4 : 0));
        return [
          x,
          y +
            (cat ? 0.055 : 0.042) * power(cos(a), p.roundness) +
            (cat ? 0.035 * sin(a) ** 4 : 0.011 * sin(a)) +
            0.003,
          z - (cat ? 0.95 : 1.52) * x * x + 0.008,
        ];
      });
      m.cord("head", ridge, 0.004, cat ? gold : ivory, 16);
    }
    m.ring(
      "head",
      (a) => {
        const pilot = p.template === "pilot",
          cat = p.template === "cat",
          sport = p.template === "sport";
        const corner = cat ? Math.max(0, s * sin(a)) ** 4 : 0;
        const facet =
          p.id === "edition-prism"
            ? 0.924 / cos(((a + PI / 8) % (PI / 4)) - PI / 8)
            : 1;
        const radius = facet * p.radius * (pilot ? 1 + 0.13 * cos(a) : 1);
        const x =
          s * cx + radius * power(sin(a), p.roundness) + s * 0.021 * corner;
        const height =
          p.template === "round"
            ? p.radius * facet
            : sport
              ? 0.042
              : pilot
                ? 0.064
                : 0.055;
        return [
          x,
          y +
            height * power(cos(a), p.roundness) +
            0.035 * corner +
            (sport ? 0.011 * s * sin(a) : 0) -
            (pilot ? 0.009 : 0),
          z - (sport ? 1.52 : 0.95) * x * x,
        ];
      },
      p.rim,
      1,
      44,
    );
    m.cord(
      "head",
      [
        [
          outer,
          y +
            (p.template === "cat"
              ? 0.039
              : p.template === "sport"
                ? 0.011
                : 0.019),
          z - (p.template === "sport" ? 1.52 : 0.95) * outer ** 2,
        ],
        [outer + s * 0.019, y + 0.019, z - 0.031],
        [s * 0.188 * m.fit.width, y + 0.014, 0.081],
        [s * 0.201 * m.fit.width, y - 0.002, 0.008],
        [s * 0.191 * m.fit.width, y - 0.036, -0.035],
      ],
      p.rim * 0.83,
      0.86,
      20,
    );
    m.cord(
      "head",
      [
        [
          outer,
          y + (p.template === "cat" ? 0.039 : 0.019),
          z - (p.template === "sport" ? 1.52 : 0.95) * outer ** 2 + 0.005,
        ],
        [outer + s * 0.012, y + 0.019, z - 0.95 * outer ** 2 + 0.001],
      ],
      0.004,
      gold,
      4,
    );
  }
  if (p.template === "pilot" || p.template === "sport")
    m.cord(
      "head",
      [
        [-0.051, y + 0.046, z],
        [0, y + 0.045, z + 0.009],
        [0.051, y + 0.046, z],
      ],
      p.rim * 0.91,
      1,
    );
  const gap = cx - p.radius + 0.001;
  m.cord(
    "head",
    [
      [-gap, y + 0.009, z],
      [0, y + 0.016, z + 0.005],
      [gap, y + 0.009, z],
    ],
    p.rim * 0.82,
    1,
  );
}
