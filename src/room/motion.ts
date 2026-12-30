import * as T from "three";
import { ease, half, type Resident } from "./behavior";
const { sin, cos, PI, acos, atan2, hypot } = Math;
const { lerp, clamp } = T.MathUtils;
const V = T.Vector3,
  Q = T.Quaternion;
type Bones = Record<string, T.Bone>;
type Pose = Record<string, number[]>;
const samples: Record<string, [number, (a: number) => Pose]> = {
  idle: [
    5.3,
    (a) => ({
      Head: [0.03 * sin(a * 2), 0.17 * sin(a), 0.04 * cos(a)],
      Chest: [0.014 * cos(a), 0.04 * sin(a), 0.025 * sin(a)],
      ArmR: [-0.065 + 0.045 * sin(a)],
      ArmL: [-0.084 - 0.04 * sin(a)],
    }),
  ],
  walk: [
    1,
    (a) => ({
      Chest: [0.045, 0.105 * cos(a), 0.035 * sin(a)],
      Head: [-0.02, -0.068 * cos(a)],
      ArmR: [-0.31 * cos(a - 0.14)],
      ArmL: [0.31 * cos(a - 0.14)],
      ForearmR: [-0.2 + 0.13 * cos(a)],
      ForearmL: [-0.2 - 0.13 * cos(a)],
    }),
  ],
  wave: [
    0.81,
    (a) => ({
      ArmR: [-0.52, 0, -1.27],
      ForearmR: [-0.41, 0.12, -1.53 + 0.29 * sin(a)],
      HandR: [0, 0.13, -0.31 + 0.25 * sin(a - 0.8)],
      Head: [0.046 * sin(a), -0.09, 0.074],
      Chest: [0, 0.105, 0.05],
    }),
  ],
  read: [
    4.6,
    (a) => ({
      Head: [0.44 + 0.025 * sin(2 * a), 0.104 * sin(a), 0.025 * cos(a)],
      Chest: [0.09, 0.025 * sin(a)],
    }),
  ],
  phone: [
    3.4,
    (a) => ({
      Head: [0.41 + 0.035 * sin(a), -0.08, 0.055],
      Chest: [0.075, -0.04],
    }),
  ],
  work: [
    4.1,
    (a) => ({
      Head: [0.105 + 0.14 * Math.max(0, sin(a)), 0.12 * cos(a), 0.02 * sin(a)],
      Chest: [0.12, 0.032 * sin(a)],
    }),
  ],
  draw: [
    3.3,
    (a) => ({ Head: [0.49, 0.045 * sin(a), -0.06], Chest: [0.17, -0.04] }),
  ],
  stretch: [
    3.6,
    (a) => ({
      ArmR: [-0.32, 0, -1.85 + 0.82 * cos(a)],
      ArmL: [-0.32, 0, 1.85 - 0.82 * cos(a)],
      Chest: [-0.06, 0, 0.1 * sin(a)],
      Head: [-0.16],
    }),
  ],
  rest: [
    6.8,
    (a) => ({
      Chest: [-0.032 + 0.017 * sin(a * 2), 0.03 * cos(a)],
      Head: [0.19 + 0.037 * sin(a), 0.28 * sin(a), 0.028 * cos(a)],
      ArmR: [-0.11, 0, 0.03],
      ArmL: [-0.12, 0, -0.045],
      ForearmR: [-0.19, 0, 0.82],
      ForearmL: [-0.09, 0, -0.08],
    }),
  ],
  sleep: [
    4.8,
    (a) => ({
      Chest: [-0.045 + 0.026 * sin(a)],
      Head: [0.14, 0.2 + 0.026 * sin(a)],
      ArmR: [-0.12, 0, 0.075],
      ArmL: [-0.13, 0, -0.08],
      ForearmL: [-0.22, 0, -0.34],
    }),
  ],
};
let clips: T.AnimationClip[] | undefined;
function library(basis: Bases) {
  return (clips ??= Object.entries(samples).map(([id, [duration, sample]]) => {
    const times = Array.from({ length: 25 }, (_, i) => (duration * i) / 24);
    return new T.AnimationClip(
      id,
      duration,
      Object.keys(sample(0)).map(
        (k) =>
          new T.QuaternionKeyframeTrack(
            k + ".quaternion",
            times,
            times.flatMap((_, i) => {
              const [x = 0, y = 0, z = 0] = sample((i * PI) / 12)[k];
              return new Q()
                .setFromEuler(new T.Euler(x, y, z))
                .premultiply(basis[k].parent.clone().invert())
                .multiply(basis[k].world)
                .toArray();
            }),
          ),
      ),
    ).optimize();
  }));
}
type Bases = Record<string, { world: T.Quaternion; parent: T.Quaternion }>;
export function createMotion(
  root: T.Object3D,
  bones: Bones,
  arms: T.BufferGeometry,
  blink: (v: number) => void,
) {
  root.updateWorldMatrix(true, true);
  const inverse = root.getWorldQuaternion(new Q()).invert();
  const basis: Bases = {};
  for (const [k, b] of Object.entries(bones))
    basis[k] = {
      world: b.getWorldQuaternion(new Q()).premultiply(inverse),
      parent: b.parent!.getWorldQuaternion(new Q()).premultiply(inverse),
    };
  const mixer = new T.AnimationMixer(root);
  const actions = library(basis).map((c) => mixer.clipAction(c).play());
  const qa = new Q(),
    qb = new Q(),
    qc = new Q(),
    axis = new V(),
    v = new V(),
    w = new V();
  function bend(k: string, x: number, z = 0, yaw = 0) {
    const b = basis[k];
    bones[k].quaternion.copy(
      qa
        .setFromEuler(
          euler.set(x, yaw, z, k.startsWith("Foot") ? "XZY" : "ZXY"),
        )
        .premultiply(qb.copy(b.parent).invert())
        .multiply(b.world),
    );
  }
  const euler = new T.Euler();
  const origin = new V(),
    target = new V(),
    joint = new V(),
    pole = new V(),
    dir = new V(),
    inv = new T.Matrix4();
  function aim(k: string, child: string, delta: T.Vector3, amount: number) {
    const bone = bones[k];
    axis
      .copy(bones[child].position)
      .applyQuaternion(basis[k].world)
      .normalize();
    qa.setFromUnitVectors(axis, delta.normalize()).multiply(basis[k].world);
    bone
      .parent!.getWorldQuaternion(qb)
      .invert()
      .multiply(root.getWorldQuaternion(qc));
    bone.quaternion.slerp(qa.premultiply(qb), amount);
  }
  function reach(
    side: string,
    s: number,
    x: number,
    y: number,
    z: number,
    weight: number,
    pitch: number | T.Quaternion,
  ) {
    const a = "Arm" + side,
      b = "Forearm" + side,
      c = "Hand" + side;
    origin.setFromMatrixPosition(bones[a].matrixWorld).applyMatrix4(inv);
    target.set(x, y, z);
    dir.subVectors(target, origin);
    const l = bones[b].position.length(),
      m = bones[c].position.length(),
      d = clamp(dir.length(), Math.abs(l - m) + 0.001, l + m - 0.001);
    dir.normalize();
    const along = (l * l + d * d - m * m) / (2 * d);
    pole.set(s * 0.64, -1, -0.72);
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    joint
      .copy(origin)
      .addScaledVector(dir, along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, l * l - along * along)));
    aim(a, b, v.subVectors(joint, origin), weight);
    aim(b, c, v.subVectors(target, joint), weight);
    bones[b]
      .getWorldQuaternion(qb)
      .invert()
      .multiply(root.getWorldQuaternion(qc));
    if (typeof pitch === "number")
      qa.setFromEuler(euler.set(pitch, 0, -s * 0.16, "YXZ"));
    else qa.copy(pitch);
    qa.multiply(basis[c].world).premultiply(qb);
    bones[c].quaternion.slerp(qa, weight);
  }
  const pos = arms.getAttribute("position");
  const corrected = [
    "Chest",
    "Neck",
    "Head",
    "ArmR",
    "ArmL",
    "ForearmR",
    "ForearmL",
    "HandR",
    "HandL",
  ].map((k) => ({ bone: bones[k], saved: bones[k].quaternion.clone() }));
  const fingers = Array.from({ length: pos.count }, (_, i) => ({
    i,
    x: pos.getX(i),
    y: pos.getY(i),
    z: pos.getZ(i),
    curl: 0,
  })).filter((p) => p.y < 0.79);
  let flexed = false;
  function resetHands() {
    if (!flexed) return;
    for (const p of fingers) pos.setX(p.i, p.x);
    pos.needsUpdate = true;
    flexed = false;
  }
  let clock = 0,
    nextBlink = 2.4;
  const feet = [-1, 1].map((sign) => ({
    sign,
    side: sign < 0 ? "R" : "L",
    offset: 0,
    lift: 0,
    dz: 0,
    dx: 0,
    base: 0,
    swing: false,
  }));
  // In handset space +Z points out of the case, -Z faces the reader.
  const hold = new Q().setFromRotationMatrix(
    new T.Matrix4().makeBasis(new V(0, 0, -1), new V(-1, 0, 0), new V(0, 1, 0)),
  );
  const swipe = new Q().setFromRotationMatrix(
    new T.Matrix4().makeBasis(
      new V(0.8, 0, 0.6),
      new V(0.6, 0, -0.8),
      new V(0, 1, 0),
    ),
  );
  const wrist = new V(),
    orientation = new Q(),
    caseOffset = new V(-0.13, -0.064, 0);
  let screenReach = 0;
  // Project the curled fingertips from bind space onto the two handset normals.
  function fitHands() {
    screenReach = 0;
    caseOffset.z = 0;
    for (const f of fingers) {
      f.x = pos.getX(f.i);
      f.y = pos.getY(f.i);
      f.z = pos.getZ(f.i);
      const flex = ease(0.79 - f.y, 0, 0.134);
      if (f.x < 0) {
        f.curl =
          flex *
          (clamp(-0.322 - f.x, -0.024, 0.022) +
            0.028 * ease(0.726 - f.y, 0, 0.08));
        if (f.y < 0.757)
          caseOffset.z = Math.max(caseOffset.z, 0.016 + f.x + 0.322 + f.curl);
      } else {
        f.curl = flex * (-0.012 + 0.018 * ease(f.z, 0.052, 0.11));
        screenReach = Math.max(
          screenReach,
          0.022 + 0.6 * (f.x + f.curl - 0.322) + 0.8 * (0.812 - f.y),
        );
      }
    }
  }
  fitHands();
  const frame = {
    phoneRotation: new Q(),
    phone: new V(),
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    tilt: 0,
    hip: 0,
    seat: 0,
    slide: 0,
    grip: 0,
    page: 0,
    scroll: 0,
    lie: 0,
  };
  function faceViewer(viewer: T.Vector3, yaw: number, weight: number) {
    // Orthographic rays are parallel. Split the turn across the spine and neck.
    const delta = atan2(viewer.x, viewer.z) - yaw;
    const turn = clamp(atan2(sin(delta), cos(delta)), -2.22, 2.22);
    const pitch = -Math.asin(clamp(viewer.y, -0.76, 0.76));
    for (const [key, share] of [
      ["Chest", 0.23],
      ["Neck", 0.46],
      ["Head", 1],
    ] as const) {
      const joint = bones[key];
      joint
        .parent!.getWorldQuaternion(qb)
        .invert()
        .multiply(root.getWorldQuaternion(qc));
      qa.setFromEuler(euler.set(pitch * share, turn * share, 0, "YXZ"))
        .multiply(basis[key].world)
        .premultiply(qb);
      joint.quaternion.slerp(qa, weight);
    }
  }
  function update(r: Resident, dt: number, viewer?: T.Vector3) {
    clock += dt;
    const id = r.activity,
      t = r.time,
      p = r.blend,
      desk = r.place === "desk",
      bed = r.place === "bed",
      sofa = r.place === "sofa",
      sign = desk ? r.room.deskSide : r.room.sign * r.room.bedSide;
    const sit = desk || bed || sofa ? ease(p, 0, desk || bed ? 0.48 : 0.69) : 0;
    const lie = bed ? ease(p, 0.49, 1) : 0,
      slide = desk ? ease(p, 0.68, 0.94) * (id === "phone" ? 0.62 : 1) : 0;
    const grip = ease(p, desk ? 0.59 : sofa ? 0.59 : bed ? 0.52 : 0, 1);
    // The stride clock follows travelled distance, including the two half steps.
    const u = r.stride,
      walk = ease(u, 0, 0.75) * ease(r.steps - u, 0, 0.75);
    const pivot = r.pivot;
    const turning = sin(PI * pivot.amount) * Math.min(1, Math.abs(pivot.arc));
    const lead = clamp(pivot.arc, -1.45, 1.45) * sin(PI * pivot.amount);

    const wave = r.reaction === "wave" ? r.reactionWeight : 0;
    for (const action of actions) {
      const key = action.getClip().name;
      const weight =
        key === "idle"
          ? 1 - Math.max(walk, id === "idle" ? 0 : grip)
          : key === "walk"
            ? walk
            : key === id
              ? grip
              : 0;
      const mixed = lerp(weight, key === "wave" ? 1 : 0, wave);
      action.enabled = mixed > 0;
      action.setEffectiveWeight(mixed);
      if (key === "walk") action.time = (u * 0.5 + 1 - dt) % 1;
    }
    for (const { bone, saved } of corrected) bone.quaternion.copy(saved);
    mixer.update(dt);
    for (const { bone, saved } of corrected) saved.copy(bone.quaternion);
    if (lead) {
      for (const k of ["Chest", "Head"]) {
        const parent = basis[k].parent;
        qa.setFromAxisAngle(
          axis.set(0, 1, 0).applyQuaternion(qb.copy(parent).invert()),
          lead * (k === "Head" ? 0.25 : 0.14),
        );
        bones[k].quaternion.premultiply(qa);
      }
    }
    if (clock > nextBlink + 0.11)
      nextBlink = clock + 2.35 + Math.random() * 3.4;
    blink(
      Math.max(
        id === "sleep" ? ease(lie, 0.63, 1) : 0,
        1 - ease(Math.abs(clock - nextBlink), 0, 0.105),
      ),
    );
    const hip = bones.Hips.position.length(),
      leg = bones.ShinR.position,
      shin = bones.FootR.position;
    const l = v.copy(leg).applyQuaternion(basis.LegR.world),
      a = hypot(l.y, l.z),
      alpha = atan2(l.z, -l.y);
    const m = w.copy(shin).applyQuaternion(basis.ShinR.world),
      b = hypot(m.y, m.z),
      beta = atan2(m.z, -m.y);
    // Rest ankle height plus shin length, less the seated hip padding.
    const seat = 0.139 + b - 0.119;
    const reachZ = a + 0.066;
    const depth = { sofa: 0.71, desk: 0.66, bed: 0.77, free: reachZ }[
      pivot.place
    ];
    const dockDistance = depth - reachZ;
    const back = dockDistance * pivot.dock + reachZ * sit;
    const yaw =
      r.at.yaw +
      (desk
        ? -sign * half * ease(p, 0.48, 0.69)
        : bed
          ? sign * half * ease(p, 0.57, 0.94)
          : 0);
    const step = r.steps > 1 ? r.distance / (r.steps - 1) : 0;
    const index = Math.max(0, Math.min(r.steps - 1, Math.floor(u))),
      fraction = u - index;
    const shift = r.walked;
    // Limit hip height by the reach of both legs, including toe-off.
    const planted = step * index - shift;
    const swingZ =
      step *
        lerp(
          Math.max(0, index - 1),
          Math.min(index + 1, r.steps - 1),
          ease(fraction),
        ) -
      shift;
    const arc = sin(PI * fraction) ** 2;
    const clearance = 0.09 * arc;
    const sway =
      0.025 * sin(clock * 1.41) * (1 - sit) * (1 - walk) +
      0.033 * sin(PI * u) * walk -
      0.022 * lead;

    let ceiling = Infinity;
    for (const foot of feet) {
      const s = foot.sign;
      const swing = index % 2 === (s < 0 ? 0 : 1);
      // One continuous sweep per foot. The trailing heel pivots as weight moves.
      const first = s * pivot.arc >= 0;
      const transfer = first
        ? ease(pivot.progress, 0, 0.65)
        : ease(pivot.progress, 0.35, 1);
      const offset = pivot.arc * (transfer - pivot.amount);
      const remaining =
        dockDistance * (pivot.leaving ? -1 : 1) * (pivot.amount - transfer);
      const localAngle = pivot.facing - r.at.yaw;
      const pivotLift =
        (first ? 0.061 : 0.034) *
        sin(PI * transfer) ** 3 *
        Math.min(1, Math.abs(pivot.arc) + dockDistance * 4);
      const lift =
        (swing ? clearance : 0) +
        pivotLift +
        (desk ? 0.04 * sin(PI * ease(p, 0.48, 0.94)) : 0);
      const dz =
        (swing ? swingZ : planted) +
        reachZ * sit +
        remaining * cos(localAngle) -
        s * 0.156 * sin(offset);

      // Account for lateral hip-to-ankle separation when leaning into a pivot.
      const base = -s * (l.x + m.x);
      const dx =
        base -
        sway +
        remaining * sin(localAngle) +
        s * 0.156 * (cos(offset) - 1);
      Object.assign(foot, { dx, dz, base, offset, swing, lift });
      ceiling = Math.min(
        ceiling,
        0.143 +
          lift +
          Math.sqrt(
            Math.max(0, (a + b - 0.003) ** 2 + base * base - dx * dx - dz * dz),
          ),
      );
    }
    const weightTransfer = sin(PI * pivot.amount);
    const strideDip = 0.011 + ((step * step) / (8 * (a + b))) * (1 - arc);
    const moving = ease(u, 0, 0.7) * ease(r.steps - u, 0, 0.7);
    const standing =
      hip -
      strideDip * moving -
      0.016 * turning -
      0.24 * dockDistance ** 2 * weightTransfer;
    const height =
      lerp(Math.min(standing, ceiling), seat + 0.128, sit) + lie * 0.057;
    const tilt = -lie * (half - 0.07);
    const shiftBack = slide * 0.58 + ease(lie, 0.42, 1) * 0.44;
    const rotation = desk ? r.room.desk.yaw + sign * half : r.room.bed.yaw;
    frame.x =
      r.at.x -
      sin(pivot.facing) * back +
      cos(yaw) * sway -
      sin(rotation) * shiftBack;
    frame.z =
      r.at.z -
      cos(pivot.facing) * back -
      sin(yaw) * sway -
      cos(rotation) * shiftBack;
    Object.assign(frame, {
      hip,
      y: height,
      yaw,
      tilt,
      seat,
      slide,
      grip,
      lie,
      page: ease(t % 5.2, 4.12, 4.88),
      scroll: Math.floor(t / 2.45) + ease(t % 2.45, 0.42, 1.14),
    });
    const lean = 0.3 * sin(PI * sit) + 0.065 * walk + 0.13 * sin(PI * lie);
    bend(
      "Spine",
      lean + 0.012 * sin(clock * 1.77),
      -0.022 * sin(clock * 1.41) * (1 - sit),
    );
    for (const { side, swing, lift, dz, dx, base, offset } of feet) {
      const drop = height - 0.143 - lift;
      const dy = Math.sqrt(
        Math.max(0.001, drop * drop + dx * dx - base * base),
      );
      const d = clamp(hypot(dy, dz), Math.abs(a - b) + 0.001, a + b);
      const thigh =
        atan2(dz, dy) +
        acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
      const knee = acos(clamp((d * d - a * a - b * b) / (2 * a * b), -1, 1));
      // Raise the shins before swivelling onto the mattress.
      const fold = lie;
      const roll = atan2(dx, drop) - atan2(base, dy);
      const upper = lerp(alpha - thigh, -0.1, fold) - 0.43 * sin(PI * fold),
        lower = lerp(knee + beta - alpha, 0.108, ease(lie, 0, 0.76));
      bend("Leg" + side, upper, roll);
      bend("Shin" + side, lower);
      const toe = swing ? 0.31 * arc * cos(PI * fraction) : 0;
      bend("Foot" + side, -upper - lower + 0.13 * fold + toe, -roll, offset);
    }
    if (viewer && r.reaction === "look") {
      v.copy(viewer).applyQuaternion(
        qa.setFromEuler(euler.set(tilt, yaw, 0, "YXZ")).invert(),
      );
      faceViewer(v, 0, r.reactionWeight);
    }
    if (grip > 0 && (desk || sofa || id === "phone")) {
      root.updateWorldMatrix(true, true);
      inv.copy(root.matrixWorld).invert();
      const cycle = t % 2.45;
      const stroke = ease(cycle, 0.42, 0.88) - ease(cycle, 1.07, 1.65);
      const touch = ease(cycle, 0.2, 0.4) - ease(cycle, 0.88, 1.07);
      if (id === "phone") {
        const angle = (bed ? 0.43 : 0.56) + 0.028 * sin(2.6 * t);
        const rotation = frame.phoneRotation.setFromEuler(
          euler.set(
            angle,
            0.044 * sin(t * 1.65),
            -0.068 + 0.025 * sin(2 * t),
            "YXZ",
          ),
        );
        const lift = bed ? 0.69 : 0.51;
        const rise = 0.009 * sin(t * 2.16);
        wrist.copy(caseOffset).applyQuaternion(rotation);
        wrist.add(v.set(-0.018, hip + lift + rise, bed ? 0.49 : 0.43));
        reach(
          "R",
          -1,
          wrist.x,
          wrist.y,
          wrist.z,
          grip,
          orientation.copy(rotation).multiply(hold),
        );
        // Follow the actual wrist even at the reach limit or during a camera glance.
        bones.HandR.getWorldPosition(frame.phone).applyMatrix4(inv);
        bones.HandR.getWorldQuaternion(rotation)
          .premultiply(root.getWorldQuaternion(qb).invert())
          .multiply(qb.copy(basis.HandR.world).invert())
          .multiply(qb.copy(hold).invert());
        frame.phone.sub(v.copy(caseOffset).applyQuaternion(rotation));
        wrist
          .set(
            0.121,
            -0.061 + 0.102 * stroke,
            -screenReach - 0.019 * (1 - touch),
          )
          .applyQuaternion(rotation)
          .add(frame.phone);
        reach(
          "L",
          1,
          wrist.x,
          wrist.y,
          wrist.z,
          grip,
          orientation.copy(rotation).multiply(swipe),
        );
      } else
        for (const s of [-1, 1]) {
          const side = s < 0 ? "R" : "L",
            tap = sin(14 * t + s * 1.7);
          if (desk)
            reach(
              side,
              s,
              s * 0.173 +
                (id === "draw" ? 0.059 * sin(t * 3) : 0.032 * sin(t * 2 + s)),
              seat + 0.587 - height + hip + 0.009 * tap + 0.15 * sin(PI * grip),
              0.386 + 0.022 * cos(4 * t + s),
              grip,
              -1.33,
            );
          if (sofa) {
            const cycle = t % 5.2;
            const turn =
              s < 0
                ? 0
                : ease(cycle, 3.54, 4.27) * (1 - ease(cycle, 4.85, 5.2));
            reach(
              side,
              s,
              s * 0.204 + 0.113 * sin(PI * turn) - 0.29 * turn * frame.page,
              hip + 0.348 + turn * (0.237 + 0.161 * sin(PI * frame.page)),
              0.413 - 0.166 * turn,
              grip,
              -1.99 + 0.4 * turn,
            );
          }
        }
      for (const f of fingers) {
        const amount = grip * ease(0.79 - f.y, 0, 0.134);
        if (id === "phone") {
          pos.setX(f.i, f.x + grip * f.curl);
        } else {
          const curl = desk
            ? 0.016 * sin(14 * t + f.z * 108 + Math.sign(f.x))
            : 0.028;
          pos.setX(f.i, f.x - Math.sign(f.x) * amount * curl);
        }
      }
      pos.needsUpdate = true;
      flexed = true;
    } else resetHands();
    return frame;
  }
  return {
    update,
    resetHands,
    refit: fitHands,
    dispose() {
      resetHands();
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
    },
  };
}
