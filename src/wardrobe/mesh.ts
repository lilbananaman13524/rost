import * as T from "three";
import { deform, weights, type Zone } from "./fit";
export type Point = [number, number, number];
export type Fit = {
  female: boolean;
  body: number;
  joints: Map<string, number>;
  motion: Record<string, T.Vector3>;
  width: number;
  depth: number;
};
export const tau = Math.PI * 2;
export const power = (x: number, n: number) => Math.sign(x) * Math.abs(x) ** n;
export const bell = (x: number) => Math.exp(-x * x);
export type Surface = (t: number, a: number) => Point;
// Positive values shade the fabric. Negative values select fixed trim or skin.
export const jade = -4,
  coral = -5,
  midnight = -6;
export const skin = -2,
  ivory = -1,
  gold = -3;
export class Pattern {
  private xyz: number[] = [];
  private indices: number[] = [];
  private joints: number[] = [];
  private factors: number[] = [];
  private shades: number[] = [];
  constructor(readonly fit: Fit) {}
  private vertex(zone: Zone, point: Point, shade: number) {
    const p = new T.Vector3(...point),
      w = weights(p, zone);
    deform(p, zone, this.fit.body);
    const start = this.joints.length;
    for (const [name, value] of Object.entries(w)) {
      if (value <= 0) continue;
      const joint = this.fit.joints.get(name);
      if (joint === undefined) throw Error("Missing joint " + name);
      this.joints.push(joint);
      this.factors.push(value);
      if (zone !== "head") p.addScaledVector(this.fit.motion[name], -value);
    }
    while (this.joints.length < start + 4) {
      this.joints.push(0);
      this.factors.push(0);
    }
    this.xyz.push(p.x, p.y, p.z);
    this.shades.push(shade);
  }
  grid(
    zone: Zone,
    rows: number,
    cols: number,
    fn: Surface,
    shade: number | ((t: number, a: number) => number) = 1,
    wrap = true,
  ) {
    const start = this.shades.length,
      n = wrap ? cols : cols + 1;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i < n; i++) {
        const t = j / rows,
          a = wrap ? (tau * i) / cols : i / cols;
        this.vertex(
          zone,
          fn(t, a),
          typeof shade === "number" ? shade : shade(t, a),
        );
        if (j < rows && i < cols) {
          const k = start + j * n + i,
            l = start + j * n + ((i + 1) % n);
          this.indices.push(k, l, k + n, l, l + n, k + n);
        }
      }
  }
  cord(
    zone: Zone,
    path: Point[],
    radius: number,
    shade: number,
    segments = 12,
    loop = false,
  ) {
    const tube = new T.TubeGeometry(
      new T.CatmullRomCurve3(
        path.map((v) => new T.Vector3(...v)),
        loop,
      ),
      segments,
      radius,
      6,
      loop,
    );
    const start = this.shades.length,
      p = tube.getAttribute("position");
    for (let i = 0; i < p.count; i++)
      this.vertex(zone, [p.getX(i), p.getY(i), p.getZ(i)], shade);
    for (const i of tube.index!.array) this.indices.push(start + i);
    tube.dispose();
  }
  ring(
    zone: Zone,
    fn: (a: number) => Point,
    radius: number,
    shade: number,
    n = 36,
  ) {
    this.cord(
      zone,
      Array.from({ length: n }, (_, i) => fn((i * tau) / n)),
      radius,
      shade,
      n,
      true,
    );
  }
  finish() {
    const g = new T.BufferGeometry();
    // Omit zero-area triangles at closed poles and the internal center wall of joined legs.
    const indices: number[] = [];
    const a = new T.Vector3(),
      b = new T.Vector3(),
      c = new T.Vector3();
    for (let i = 0; i < this.indices.length; i += 3) {
      const u = this.indices[i],
        v = this.indices[i + 1],
        w = this.indices[i + 2];
      a.fromArray(this.xyz, u * 3);
      b.fromArray(this.xyz, v * 3);
      c.fromArray(this.xyz, w * 3);
      if (a.x === 0 && b.x === 0 && c.x === 0) continue;
      if (b.sub(a).cross(c.sub(a)).lengthSq() > 1e-20) indices.push(u, v, w);
    }
    g.setIndex(indices);
    g.setAttribute("position", new T.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute("skinIndex", new T.Uint16BufferAttribute(this.joints, 4));
    g.setAttribute("skinWeight", new T.Float32BufferAttribute(this.factors, 4));
    g.setAttribute(
      "color",
      new T.Float32BufferAttribute(new Float32Array(this.xyz.length), 3),
    );
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const shades = this.shades;
    function paint(color: string, tone: string) {
      const base = new T.Color(color),
        trim = new T.Color("#ffeac3"),
        brass = new T.Color("#efae52"),
        inserts = new Map([
          [jade, new T.Color("#66d7bf")],
          [coral, new T.Color("#f16b4b")],
          [midnight, new T.Color("#192139")],
        ]),
        legs = new T.Color(tone),
        c = new T.Color(),
        attr = g.getAttribute("color");
      shades.forEach((v, i) => {
        if (v > 0) c.copy(base).multiplyScalar(v);
        else
          c.copy(
            inserts.get(v) ?? (v === skin ? legs : v === gold ? brass : trim),
          );
        attr.setXYZ(i, c.r, c.g, c.b);
      });
      attr.needsUpdate = true;
    }
    return { geometry: g, paint };
  }
}
