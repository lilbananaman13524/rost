import * as T from "three";
import type { State } from "./model";
import { color } from "./palettes";
type Point = [number, number, number];
type Shape = (
  parent: T.Object3D,
  c: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  round?: boolean,
) => T.Mesh;
type Group = (
  parent: T.Object3D,
  x?: number,
  y?: number,
  z?: number,
) => T.Group;
export function avatar(scene: T.Scene, s: State, shape: Shape, group: Group) {
  const a = s.look,
    skin = color(a, 1),
    hair = color(a, 4),
    shirt = color(a, 6),
    pants = color(a, 7),
    shoe = color(a, 8),
    lip = color(a, 45);
  const white = "#fff8ed",
    ink = "#271d29",
    gold = "#fac256";
  const mix = (c: string, d: string, ratio: number) =>
    "#" + new T.Color(c).lerp(new T.Color(d), ratio).getHexString();
  const dark = mix(hair, ink, 0.68),
    shade = mix(skin, "#801d26", 0.42),
    trim = mix(shirt, ink, 0.34);
  const body = group(scene),
    arms: T.Group[] = [],
    legs: T.Group[] = [],
    eyes: T.Group[] = [];
  const size = [1, 0.88, 1.1][a[5]];
  body.scale.setScalar(size);
  const ball = (
    p: T.Object3D,
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) => shape(p, c, x, y, z, w, h, d, true);
  function surface(p: T.Object3D, c: string, geo: T.BufferGeometry) {
    const mesh = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        color: c,
        roughness: 0.65,
        side: T.DoubleSide,
      }),
    );
    mesh.userData.unique = true;
    p.add(mesh);
    return mesh;
  }
  function line(p: T.Object3D, c: string, r: number, ...points: Point[]) {
    return surface(
      p,
      c,
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v))),
        16,
        r,
        8,
        false,
      ),
    );
  }
  function profile(
    p: T.Object3D,
    c: string,
    depth: number,
    ...points: [number, number][]
  ) {
    const curve = new T.SplineCurve(points.map((v) => new T.Vector2(...v)));
    const obj = surface(p, c, new T.LatheGeometry(curve.getPoints(32), 48));
    obj.scale.z = depth;
    return obj;
  }
  const shoulders = [1, 0.9, 1.14][a[33]];
  const torso = group(body);
  torso.scale.x = shoulders;
  profile(
    torso,
    shirt,
    0.75,
    [0, 0.58],
    [0.264, 0.61],
    [0.29, 0.71],
    [0.276, 0.99],
    [0.29, 1.12],
    [0.2, 1.2],
    [0, 1.22],
  );
  ball(torso, skin, 0, 1.23, 0, 0.285, 0.37, 0.28);
  profile(
    torso,
    trim,
    0.76,
    [0.26, 0.59],
    [0.28, 0.6],
    [0.282, 0.655],
    [0.27, 0.67],
  );
  ball(torso, trim, 0, 1.19, 0, 0.418, 0.105, 0.36);
  if (a[29] === 0) {
    ball(torso, trim, 0, 1.15, -0.132, 0.68, 0.33, 0.41);
    for (const k of [-1, 1])
      line(
        torso,
        white,
        0.009,
        [0, 1.18, 0.181],
        [k * 0.09, 1.105, 0.226],
        [k * 0.073, 0.94, 0.209],
      );
    line(
      torso,
      trim,
      0.009,
      [-0.213, 0.716, 0.153],
      [-0.145, 0.826, 0.19],
      [0, 0.833, 0.217],
      [0.145, 0.826, 0.19],
      [0.213, 0.716, 0.153],
    );
  }
  if (a[29] === 2) {
    shape(torso, white, 0, 0.907, 0.202, 0.16, 0.548, 0.027);
    for (const k of [-1, 1])
      line(
        torso,
        trim,
        0.029,
        [0.15 * k, 1.19, 0.15],
        [0.095 * k, 1, 0.202],
        [0.1 * k, 0.64, 0.2],
      );
  }
  if (a[29] === 3)
    profile(torso, trim, 0.86, [0.17, 1.16], [0.197, 1.2], [0.18, 1.3]);
  if (a[30] === 1)
    for (let i = 0; i < 4; i++) {
      const y = 0.73 + i * 0.089;
      line(
        torso,
        white,
        0.021,
        [-0.253, y, 0.1],
        [0, y, 0.211],
        [0.253, y, 0.1],
      );
    }
  if (a[30] === 2) {
    for (let i = 0; i < 6; i++)
      ball(
        torso,
        white,
        0.057 * Math.sin((i * Math.PI) / 3),
        0.91 + 0.057 * Math.cos((i * Math.PI) / 3),
        0.225,
        0.065,
        0.065,
        0.024,
      );
    ball(torso, gold, 0, 0.91, 0.235, 0.065, 0.065, 0.036);
  }
  if (a[30] === 3)
    for (const k of [-1, 1])
      line(
        torso,
        white,
        0.013,
        [0.05 * k - 0.072, 0.85, 0.218],
        [0.05 * k, 0.951, 0.22],
        [0.05 * k + 0.072, 0.85, 0.218],
      );
  for (const k of [-1, 1]) {
    const arm = group(body, 0.295 * k * shoulders, 1.12);
    arms.push(arm);
    ball(arm, skin, 0, -0.268, 0, 0.15, 0.57, 0.17);
    const short = a[29] === 1;
    ball(
      arm,
      shirt,
      0,
      short ? -0.056 : -0.178,
      0,
      0.21,
      short ? 0.31 : 0.594,
      0.26,
    );
    shape(arm, trim, 0, short ? -0.169 : -0.405, 0, 0.18, 0.071, 0.203);
    ball(arm, skin, 0, -0.524, 0, 0.154, 0.208, 0.169);
    ball(arm, skin, -0.05 * k, -0.5, 0.057, 0.091, 0.111, 0.084);
    const leg = group(body, 0.14 * k, 0.66);
    legs.push(leg);
    const width = [0.123, 0.14, 0.098][a[31]];
    profile(
      leg,
      pants,
      1.06,
      [0, -0.55],
      [width, -0.51],
      [width, -0.32],
      [0.14, -0.12],
      [0.143, 0],
      [0, 0.06],
    );
    shape(leg, shoe, 0, -0.527, 0.055, 0.248, a[32] === 1 ? 0.26 : 0.17, 0.37);
    ball(leg, shoe, 0, -0.552, 0.155, 0.264, 0.17, 0.268);
    shape(leg, white, 0, -0.611, 0.07, 0.27, 0.078, 0.44);
    if (a[32] !== 2)
      for (let j = 0; j < 3; j++)
        shape(
          leg,
          white,
          0,
          -0.436 - j * 0.012,
          0.086 + j * 0.043,
          0.148,
          0.019,
          0.02,
        );
  }
  const head = group(body, 0, 1.702);
  head.scale.x = [1, 1.09, 0.92, 1.05, 1][a[0]];
  const jaw = [0.282, 0.324, 0.251, 0.356, 0.239][a[0]];
  profile(
    head,
    skin,
    0.936,
    [0, -0.471],
    [jaw * 0.62, -0.43],
    [jaw, -0.348],
    [0.418, -0.207],
    [0.458, -0.06],
    [0.456, 0.19],
    [0.382, 0.37],
    [0.23, 0.47],
    [0, 0.515],
  );
  const eyeX = [0.181, 0.162, 0.204][a[18]];
  const frame = s.slots.wear ? gold : color(a, 47);
  const glasses = a[9] === 1 || a[9] === 3 || !!s.slots.wear;
  for (const k of [-1, 1]) {
    ball(head, skin, k * 0.455, -0.08, -0.003, 0.17, 0.235, 0.131);
    ball(head, shade, k * 0.488, -0.076, 0.046, 0.078, 0.13, 0.04);
    if (a[27] === 3) {
      const hoop = surface(
        head,
        gold,
        new T.TorusGeometry(0.065, 0.009, 8, 28),
      );
      hoop.position.set(0.475 * k, -0.228, 0.043);
    } else if (a[27])
      ball(
        head,
        a[27] === 1 ? gold : white,
        0.47 * k,
        -0.17,
        0.055,
        0.067,
        0.067,
        0.063,
      );
    const socket = group(
      head,
      eyeX * k,
      -0.042,
      Math.sqrt(0.46 ** 2 - eyeX ** 2) * 0.936,
    );
    socket.rotation.y = 0.399 * k;
    const eye = group(socket);
    eyes.push(eye);
    const scale = [1, 1.14, 0.86][a[17]];
    eye.scale.set(scale, scale * [1, 1.15, 0.77, 1][a[16]], 1);
    eye.rotation.z = k * [0.02, 0, 0.04, 0.16][a[16]];
    ball(eye, white, 0, 0, 0.002, 0.249, 0.152, 0.097);
    ball(eye, ink, -k * 0.009, 0, 0.045, 0.134, 0.144, 0.036);
    ball(eye, color(a, 2), -k * 0.009, 0, 0.052, 0.118, 0.129, 0.034);
    ball(eye, ink, -k * 0.009, 0.005, 0.066, 0.077, 0.092, 0.019);
    ball(eye, "#ffffff", -0.029, 0.034, 0.078, 0.037, 0.036, 0.014);
    ball(eye, white, 0.021, -0.021, 0.075, 0.015, 0.015, 0.011);
    line(
      eye,
      dark,
      0.009,
      [-0.119 * k, 0, 0.015],
      [-0.065 * k, 0.063, 0.029],
      [0.03 * k, 0.076, 0.026],
      [0.106 * k, 0.04, 0.013],
      [0.126 * k, 0.012, 0.002],
    );
    if (a[21] !== 2)
      for (let i = 0; i < (a[21] ? 3 : 1); i++)
        line(
          eye,
          dark,
          0.007,
          [0.086 * k, 0.047, 0.03],
          [0.114 * k, 0.058 + i * 0.009, 0.03],
          [(0.15 - 0.012 * i) * k, 0.065 + 0.019 * i, 0.014],
        );
    const brow = group(socket, 0, 0.133, -0.001);
    brow.rotation.z = [-0.05, 0, -0.18, 0.1][a[19]] * k;
    line(
      brow,
      dark,
      [0.014, 0.009, 0.023][a[20]],
      [-0.111 * k, 0.014, 0.007],
      [-0.047 * k, 0.019, 0.018],
      [0.038 * k, [0.027, 0.019, 0.053, 0.03][a[19]], 0.021],
      [0.115 * k, -0.002, 0],
    );
    if (a[25] === 1)
      for (let i = 0; i < 7; i++)
        ball(
          socket,
          shade,
          k * (i * 0.027 - 0.073),
          -0.113 + 0.02 * Math.sin(i * 4),
          -0.021,
          0.014,
          0.014,
          0.016,
        );
    if (a[25] === 3)
      ball(
        socket,
        mix(skin, "#ff6165", 0.42),
        k * 0.045,
        -0.114,
        -0.032,
        0.16,
        0.08,
        0.04,
      );
    if (glasses) {
      const lens = surface(
        head,
        frame,
        new T.TorusGeometry(0.149, 0.013, 8, 48),
      );
      lens.position.set(0.184 * k, -0.043, 0.487);
      if (a[9] === 3) lens.scale.y = 0.8;
      line(
        head,
        frame,
        0.012,
        [0.328 * k, -0.04, 0.486],
        [0.441 * k, -0.019, 0.31],
        [0.468 * k, 0.002, 0.001],
      );
    }
    if (a[9] === 2) {
      ball(head, ink, 0.509 * k, -0.05, 0, 0.186, 0.33, 0.35);
      ball(head, shirt, 0.582 * k, -0.05, 0, 0.07, 0.237, 0.233);
    }
  }
  if (glasses)
    line(
      head,
      frame,
      0.014,
      [-0.04, -0.04, 0.489],
      [0, -0.026, 0.49],
      [0.04, -0.04, 0.489],
    );
  if (a[9] === 2)
    line(
      head,
      ink,
      0.032,
      [-0.526, 0, 0],
      [-0.49, 0.405, 0],
      [0, 0.666, 0],
      [0.49, 0.405, 0],
      [0.526, 0, 0],
    );
  if (a[25] === 2) ball(head, dark, 0.203, -0.195, 0.35, 0.024, 0.024, 0.024);
  ball(head, skin, 0, -0.103, 0.417, 0.093, 0.173, 0.077);
  ball(
    head,
    skin,
    0,
    a[22] === 1 ? -0.118 : -0.143,
    0.433,
    [0.135, 0.121, 0.188, 0.091][a[22]],
    0.094,
    [0.125, 0.114, 0.13, 0.106][a[22]],
  );
  const rise = [0.033, 0.052, 0][a[24]],
    thickness = [0.021, 0.013, 0.031][a[23]];
  const mouth = group(head, 0, -0.256, 0.367);
  mouth.rotation.x = 0.45;
  line(
    mouth,
    lip,
    thickness,
    [-0.127, rise, -0.018],
    [-0.045, 0.014, 0.009],
    [0, 0.006, 0.014],
    [0.045, 0.014, 0.009],
    [0.127, rise, -0.018],
  );
  line(
    mouth,
    lip,
    thickness,
    [-0.127, rise, -0.018],
    [0, a[24] === 1 ? -0.058 : -0.021, 0.015],
    [0.127, rise, -0.018],
  );
  if (a[24] === 1) ball(mouth, white, 0, -0.012, 0.025, 0.228, 0.076, 0.034);
  else
    line(
      mouth,
      "#692e2c",
      0.008,
      [-0.131, rise, -0.007],
      [0, -0.006, 0.038],
      [0.131, rise, -0.007],
    );
  if (a[26] === 1 || a[26] === 3)
    line(
      head,
      dark,
      0.026,
      [-0.135, -0.231, 0.373],
      [0, -0.203, 0.422],
      [0.135, -0.231, 0.373],
    );
  if (a[26] >= 2)
    line(
      head,
      hair,
      0.058,
      [-jaw, -0.327, 0.17],
      [0, -0.411, 0.247],
      [jaw, -0.327, 0.17],
    );
  if (a[26] === 3)
    for (const k of [-1, 1])
      line(
        head,
        hair,
        0.062,
        [0.414 * k, -0.123, 0.068],
        [0.36 * k, -0.27, 0.156],
        [0.21 * k, -0.378, 0.219],
      );
  // Sweep a tapered strand along a spline, with a round root and a fine tip.
  function strand(c: string, r: number, ...points: Point[]) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    const geo = new T.TubeGeometry(path, 26, r, 12, false);
    const position = geo.attributes.position;
    for (let j = 0; j <= 26; j++) {
      const t = j / 26,
        origin = path.getPointAt(t);
      const width =
        (0.77 + 0.29 * Math.sin(t * Math.PI)) * (1 - Math.pow(t, 6) * 0.994);
      for (let i = 0; i < 13; i++) {
        const index = j * 13 + i;
        const point = new T.Vector3()
          .fromBufferAttribute(position, index)
          .sub(origin)
          .multiplyScalar(width)
          .add(origin);
        position.setXYZ(index, point.x, point.y, point.z);
      }
    }
    geo.computeVertexNormals();
    surface(head, c, geo);
  }
  const style = a[3];
  if (style !== 9) {
    const cap = ball(head, hair, 0, 0.173, -0.094, 1.016, 0.87, 0.932);
    cap.scale.y = style === 8 ? 0.77 : 0.87;
    ball(
      head,
      hair,
      0,
      0.306,
      -0.003,
      0.975,
      style === 8 ? 0.472 : 0.596,
      0.887,
    );
    const streak = mix(hair, "#f2966a", 0.068);
    if ([0, 4].includes(style))
      ball(
        head,
        hair,
        0,
        style === 4 ? -0.24 : -0.072,
        -0.292,
        1.032,
        style === 4 ? 1.31 : 0.87,
        0.51,
      );
    for (const k of [-1, 1]) {
      ball(head, hair, 0.424 * k, 0.159, -0.008, 0.156, 0.422, 0.434);
      if ([0, 4].includes(style)) {
        for (let i = 0; i < 5; i++) {
          const x = 0.391 + i * 0.032,
            z = 0.211 - i * 0.092;
          const root: Point = [0.217 * k, 0.434, 0.102];
          if (style === 4) {
            strand(
              i === 1 ? streak : hair,
              0.101,
              root,
              [x * k, 0.227, z],
              [(x + 0.049) * k, -0.08, z + 0.021],
              [x * k, -0.369, z + 0.059],
              [(x + 0.074) * k, -0.681, z + 0.117],
              [(x - 0.016) * k, -0.89 + i * 0.035, z + 0.087],
            );
          } else
            strand(
              i === 1 ? streak : hair,
              0.099,
              root,
              [x * k, 0.254, z],
              [(x + 0.03) * k, -0.12, z + 0.026],
              [(x - 0.046) * k, -0.5 + i * 0.026, z + 0.03],
            );
        }
      }
      if (style === 7)
        ball(head, hair, k * 0.403, 0.438, -0.205, 0.459, 0.465, 0.434);
    }
    if (style === 2 || style === 5) {
      ball(head, hair, 0, 0.514, -0.256, 0.497, 0.451, 0.48);
      if (style === 5) ball(head, hair, 0, 0.061, -0.554, 0.523, 1.163, 0.459);
    }
    if (style === 3)
      for (let i = 0; i < 22; i++) {
        const theta = i * 2.4;
        ball(
          head,
          i % 3 ? hair : streak,
          Math.sin(theta) * 0.432,
          0.321 + 0.127 * Math.sin(i * 5),
          Math.cos(theta) * 0.391,
          0.339,
          0.36,
          0.33,
        );
      }
    else if (style !== 8 && a[46] !== 2) {
      if (a[46] === 1) {
        for (let i = 0; i < 9; i++) {
          const x = (i - 4) * 0.091;
          strand(
            i === 3 ? streak : hair,
            0.083,
            [x * 0.69, 0.477, 0.18],
            [x, 0.342, 0.372 - x * x],
            [x, 0.151, 0.428 - x * x],
          );
        }
      } else if (style === 6 || style === 1) {
        for (let i = 0; i < 6; i++)
          strand(
            i % 3 === 0 ? streak : hair,
            0.106,
            [-0.3, 0.267, 0.229 - i * 0.03],
            [-0.194, 0.392 + i * 0.034, 0.413 - i * 0.054],
            [0.124, 0.467 + i * 0.027, 0.354 - i * 0.043],
            [0.368, 0.294 + i * 0.035, 0.234 - i * 0.035],
          );
      } else {
        for (const k of [-1, 1])
          for (let i = 0; i < 4; i++) {
            const bias = k === 1 ? 0.069 : 0;
            strand(
              i === 1 ? streak : hair,
              0.085,
              [0.094, 0.491, 0.17 - i * 0.056],
              [0.078 + 0.134 * k, 0.404 + i * 0.041 + bias, 0.388 - i * 0.063],
              [0.327 * k, 0.241 + i * 0.059 + bias, 0.331 - i * 0.044],
              [0.439 * k, 0.029 + i * 0.053, 0.193 - i * 0.032],
            );
          }
      }
    }
  }
  if (a[28]) {
    const hat = color(a, 48);
    ball(head, hat, 0, 0.423, -0.034, 1.197, 0.704, 1.203);
    profile(
      head,
      hat,
      1,
      [0.56, 0.227],
      [0.596, 0.251],
      [0.582, 0.374],
      [0.548, 0.39],
    );
    if (a[28] === 2) ball(head, hat, 0, 0.254, 0.459, 0.956, 0.077, 0.72);
    else ball(head, hat, 0, 0.79, 0, 0.21, 0.21, 0.21);
  }
  return { head, arms, legs, body, eyes, size };
}
