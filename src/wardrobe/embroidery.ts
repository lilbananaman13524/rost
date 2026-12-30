import {
  type Pattern,
  type Point,
  ivory,
  gold,
  jade,
  coral,
  midnight,
} from "./mesh";

const { sin, cos, abs, PI } = Math;
type Cut = (a: number) => number;
export function embroidery(
  m: Pattern,
  id: string,
  chest: (y: number, a: number, lift: number) => Point,
) {
  // Raised fabric panels follow the body before skinning, including the hem folds.
  function panel(
    start: number,
    end: number,
    base: Cut,
    height: number,
    shade: number,
    lift = 0.01,
  ) {
    const cols = Math.ceil(abs(end - start) * 14);
    m.grid(
      "torso",
      Math.max(3, Math.ceil(height * 70)),
      cols,
      (t, u) => {
        const a = start + (end - start) * u;
        return chest(base(a) + height * t, a, lift + 0.003 * sin(t * PI));
      },
      shade,
      false,
    );
  }
  function line(points: number[][], shade: number, r = 0.005, lift = 0.021) {
    m.cord(
      "torso",
      points.map(([a, y]) => chest(y, a, lift)),
      r,
      shade,
      Math.max(5, points.length * 3),
    );
  }
  function badge(
    a: number,
    y: number,
    r: number,
    shade: number,
    n = 24,
    lift = 0.019,
  ) {
    m.grid(
      "torso",
      4,
      n,
      (t, b) =>
        chest(
          y + r * t * cos(b),
          a + r * 4.2 * t * sin(b),
          lift + 0.004 * (1 - t * t),
        ),
      shade,
    );
  }
  const sides = [-1, 1];
  switch (id) {
    case "pace":
      for (const s of sides) {
        panel(
          0.08 * s,
          1.59 * s,
          (a) => 1.15 + 0.16 * abs(sin(a)),
          0.067,
          jade,
        );
        panel(
          0.1 * s,
          1.59 * s,
          (a) => 1.109 + 0.16 * abs(sin(a)),
          0.018,
          ivory,
        );
      }
      break;
    case "sunprint":
      badge(0, 1.23, 0.117, gold, 48);
      for (let j = 0; j < 4; j++)
        panel(
          -0.64,
          0.64,
          (a) => 1.113 + 0.032 * j + 0.016 * sin(6 * a + j * 0.5),
          0.016,
          j % 2 ? midnight : coral,
          0.029,
        );
      for (let i = -3; i <= 3; i++) {
        const a = i * 0.41;
        line(
          [0.134, 0.167].map((r) => [r * 4.2 * sin(a), 1.23 + r * cos(a)]),
          ivory,
        );
      }
      break;
    case "riviera":
      for (const s of sides)
        for (const [a, w, c] of [
          [0.36, 0.18, ivory],
          [0.61, 0.058, gold],
          [0.75, 0.22, midnight],
        ])
          panel(s * a, s * (a + w), () => 0.894, 0.51, c);
      break;
    case "watchman":
      for (let i = 0; i < 5; i++)
        panel(-PI, PI, () => 1.015 + i * 0.072, 0.028, i === 4 ? coral : ivory);
      badge(0.49, 1.36, 0.036, gold, 6);
      break;
    case "slalom":
      for (const [offset, h, c] of [
        [0, 0.088, ivory],
        [0.099, 0.044, coral],
        [0.159, 0.022, midnight],
      ])
        panel(-1.62, 1.62, (a) => 1.13 + 0.117 * sin(a) - offset, h, c);
      break;
    case "sonar":
      for (let j = -10; j <= 10; j++) {
        const h = 0.025 + 0.17 * cos(j * 0.57) ** 6 * (1 - abs(j) / 12);
        line(
          [
            [j * 0.09, 1.23 - h / 2],
            [j * 0.09, 1.23 + h / 2],
          ],
          j === 0 ? coral : jade,
          0.006,
        );
      }
      for (const s of sides)
        panel(
          0.87 * s,
          1.54 * s,
          (a) => 0.93 + 0.26 * (abs(a) - 0.87),
          0.091,
          midnight,
        );
      break;
    case "scholar":
      for (const [h, c] of [
        [0, ivory],
        [0.055, gold],
      ])
        panel(
          -1.58,
          1.58,
          (a) => 1.169 + 0.162 * abs(sin(a)) - h,
          h ? 0.021 : 0.045,
          c,
        );
      badge(0.49, 1.295, 0.044, midnight, 5);
      badge(0.49, 1.295, 0.027, gold, 5, 0.026);
      break;
    case "opera":
      for (const s of sides) {
        panel(
          0,
          s * 1.52,
          (a) => 1.105 + 0.182 * abs(sin(a)),
          0.131,
          midnight,
          0.024,
        );
        for (const y of [1.108, 1.223])
          panel(
            0,
            s * 1.52,
            (a) => y + 0.182 * abs(sin(a)),
            0.012,
            gold,
            0.032,
          );
      }
      badge(0, 1.173, 0.053, gold, 4, 0.038);
      badge(0, 1.173, 0.035, coral, 4, 0.046);
      break;
    case "borealis":
      for (const [y, h, c] of [
        [1.14, 0.074, jade],
        [1.226, 0.022, ivory],
        [1.26, 0.039, midnight],
      ])
        panel(
          -PI,
          PI,
          (a) => y + 0.034 * sin(4 * a) + 0.019 * cos(8 * a),
          h,
          c,
        );
      for (let i = -4; i <= 4; i++)
        badge(
          i * 0.315,
          1.056 + 0.026 * cos(i * 3),
          i % 2 ? 0.014 : 0.032,
          i % 2 ? gold : ivory,
          4,
        );
      break;
    case "summit":
      for (const [y, h, c] of [
        [1.19, 0.091, midnight],
        [1.293, 0.026, ivory],
      ])
        panel(-1.59, 1.59, (a) => y + 0.064 * abs(cos(4 * a + 0.8)), h, c);
      badge(-0.64, 1.384, 0.038, coral);
      break;
    case "kintsugi":
      panel(
        -1.49,
        1.49,
        (a) => 1.12 + 0.05 * sin(6 * a) + 0.045 * sin(a),
        0.105,
        midnight,
      );
      line(
        [
          [-1.42, 1.37],
          [-0.64, 1.24],
          [-0.71, 1.17],
          [-0.03, 1.112],
          [0.22, 1.03],
          [1.36, 0.968],
        ],
        gold,
        0.009,
      );
      line(
        [
          [-0.03, 1.112],
          [0.53, 1.21],
          [0.44, 1.27],
          [1.41, 1.39],
        ],
        gold,
        0.007,
      );
      line(
        [
          [0.53, 1.21],
          [0.84, 1.16],
          [1.28, 1.17],
        ],
        ivory,
      );
      line(
        [
          [-0.71, 1.17],
          [-0.57, 1.05],
          [-1.22, 0.931],
        ],
        gold,
      );
      break;
    case "orbiter":
      for (const s of sides) {
        panel(
          0.36 * s,
          1.22 * s,
          (a) => 1.14 + 0.145 * (abs(a) - 0.36),
          0.128,
          midnight,
          0.017,
        );
        panel(
          0.36 * s,
          1.22 * s,
          (a) => 1.15 + 0.145 * (abs(a) - 0.36),
          0.019,
          jade,
          0.026,
        );
        for (let j = 0; j < 3; j++)
          line(
            [
              [s * (0.47 + j * 0.15), 1.01],
              [s * (0.58 + j * 0.15), 1.085],
            ],
            j === 0 ? coral : ivory,
            0.011,
          );
      }
      break;
    case "milonga":
      for (const s of sides) {
        panel(0.23 * s, 0.45 * s, () => 0.91, 0.488, midnight);
        for (let j = 0; j < 6; j++)
          badge(0.34 * s, 0.952 + j * 0.077, 0.023, gold, 4);
      }
      break;
    case "ranger":
      for (const s of sides) {
        panel(0.19 * s, 0.85 * s, () => 1.116, 0.165, 0.58, 0.014);
        panel(
          0.17 * s,
          0.87 * s,
          (a) => 1.223 + 0.06 * abs(abs(a) - 0.52),
          0.06,
          midnight,
          0.024,
        );
        badge(0.52 * s, 1.25, 0.013, gold, 12, 0.034);
        panel(0.38 * s, 0.75 * s, () => 1.337, 0.027, s > 0 ? coral : ivory);
      }
      break;
    case "rector":
      for (const s of sides) {
        panel(
          0.1 * s,
          1.43 * s,
          (a) => 1.064 + 0.256 * abs(sin(a)),
          0.074,
          midnight,
          0.017,
        );
        panel(
          0.1 * s,
          1.43 * s,
          (a) => 1.073 + 0.256 * abs(sin(a)),
          0.013,
          gold,
          0.026,
        );
      }
      m.grid(
        "torso",
        24,
        8,
        (t, u) =>
          chest(
            1.405 - 0.304 * t + 0.036 * abs(2 * u - 1) * t ** 8,
            (u - 0.5) * (0.15 + 0.31 * t),
            0.038 + 0.006 * cos(PI * u),
          ),
        ivory,
        false,
      );
      badge(0, 1.397, 0.043, gold, 4, 0.05);
      break;
  }
}
