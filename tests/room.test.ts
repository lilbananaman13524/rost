import { preset, rotatePiece } from "../src/room/layout";
import { fresh, schema } from "../src/model";
import test from "node:test";
import assert from "node:assert/strict";
import {
  Resident,
  activities,
  layoutFor,
  equipment,
  greet,
} from "../src/room/behavior";
import { extras, rewards } from "../src/domain";
test("greeting is throttled across scene mounts", () => {
  assert.ok(greet(0));
  assert.ok(!greet(59999));
  assert.ok(greet(60000));
});
test("routes stay in the clear aisle and respect equipment and cooldowns", () => {
  for (const layout of [0, 1, 2])
    for (const action of ["", extras[2], extras[3]]) {
      let seed = 127;
      const gear = equipment({
        action,
        2: action === extras[3] ? rewards[2][0] : rewards[2][1],
      });
      const r = new Resident(
        layoutFor(layout),
        gear,
        true,
        () => (seed = (seed * 16807) % 2147483647) / 2147483647,
      );
      const ended = new Map<string, number>();
      let prev = "",
        phase = "",
        start = 0;
      for (let i = 0; i < 32000; i++) {
        const now = i * 0.05,
          x = r.at.x,
          z = r.at.z;
        r.tick(0.05);
        // Displacement must stay within a brisk walking speed (1.4 units/s).
        assert.ok(Math.hypot(x - r.at.x, z - r.at.z) <= 1.4 * 0.05);
        assert.ok(r.room.inside(r.at));
        if (phase === r.phase) continue;
        phase = r.phase;
        const id = r.activity;
        if (id === "wave") continue;
        const spec = activities[id];
        if (phase === "turn") {
          assert.notEqual(prev, id);
          prev = id;
          assert.ok(now - (ended.get(id) ?? -Infinity) >= spec.cool - 0.051);
        }
        if (phase === "perform") start = now;
        if (phase === "exit")
          assert.ok(
            now - start >= spec.min - 0.051 && now - start <= spec.max + 0.051,
          );
        if (phase === "wait") ended.set(id, now);
      }
      for (const id of ["idle", "sleep", "rest", "read", "phone"])
        assert.ok(ended.has(id));
      assert.equal(ended.has("work"), gear.items.has("computer"));
      assert.equal(ended.has("draw"), gear.items.has("pencil"));
      assert.equal(ended.has("stretch"), gear.items.has("stretch"));
    }
});

test("manual waves pause the pose and distraction is shared across activities", () => {
  const r = new Resident(layoutFor(0), equipment({}), false);
  assert.ok(r.interact(0));
  assert.equal(r.reaction, "wave");
  assert.ok(!r.interact(1));
  r.tick(2.24);
  assert.equal(r.phase, "wait");
  assert.equal(r.reaction, undefined);
  r.phase = "perform";
  r.activity = "read";
  r.tick(0.5);
  assert.ok(r.interact(1000));
  r.tick(0.36);
  assert.equal(r.reactionWeight, 1);
  r.tick(3);
  assert.ok(r.reactionWeight > 0.999);
  assert.equal(r.time, 0.5);
  assert.ok(!r.interact(5200));
  r.tick(0.37);
  assert.equal(r.reaction, undefined);
  assert.ok(Math.abs(r.time - 0.51) < 0.0001);
  const next = new Resident(layoutFor(1), equipment({}), false);
  next.phase = "perform";
  next.activity = "phone";
  assert.ok(!next.interact(61000));
  assert.ok(next.interact(61001));
  next.tick(3.73);
  assert.equal(next.activity, "phone");
  assert.equal(next.phase, "perform");
  next.activity = "sleep";
  assert.ok(!next.interact(130000));
  next.phase = "walk";
  assert.ok(!next.interact(130001));
});
test("stride scales with leg length and approach blends into sitting", () => {
  for (const delta of [-0.15, 0, 0.21]) {
    const actor = new Resident(
      layoutFor(0),
      equipment({}),
      false,
      () => 0.5,
      delta,
    );
    actor.tick(0.8);
    assert.equal(actor.activity, "read");
    const step = actor.distance / (actor.steps - 1);
    assert.ok(step > 0.35 && step <= 0.68);
    assert.ok(actor.steps < Math.ceil(actor.distance / 0.32) + 1);
    let last = 0;
    while (actor.phase !== "enter") {
      actor.tick(0.01);
      if (actor.phase === "face") {
        assert.ok(actor.pivot.dock >= last);
        last = actor.pivot.dock;
      }
    }
    assert.ok(last > 0.99);
    while (actor.phase === "enter") {
      assert.equal(actor.pivot.dock, 1);
      actor.tick(0.01);
    }
  }
});
test("default furniture stays near the edges of the enlarged floor", () => {
  for (const layout of [0, 1, 2]) {
    const { bed, desk, sofa, plant } = preset(layout);
    assert.ok(3.42 - Math.abs(bed.x) - 1.3 < 0.36 && 3 + bed.z - 0.58 < 0.25);
    assert.ok(3.42 - Math.abs(desk.x) - 1.05 < 0.42 && 3 + desk.z - 0.47 < 0.3);
    assert.ok(3.42 - Math.abs(sofa.x) - 0.5 < 0.36);
    assert.ok(
      3.42 - Math.abs(plant.x) - 0.35 < 0.36 && 3 - plant.z - 0.35 < 0.49,
    );
  }
});
test("room drafts preserve walkable routes and reject blocked saves", () => {
  for (const layout of [0, 1, 2]) assert.equal(layoutFor(layout).issue, "");
  const room = preset(0);
  room.rug.x = -1.05;
  room.rug.z = -1.33;
  room.plant = { x: -0.2, z: -0.4, turn: 0 };
  const plan = layoutFor(0, room);
  assert.equal(plan.issue, "");
  const route = plan.route(plan.bed, plan.desk)!;
  assert.ok(route.length > 1);
  assert.deepEqual(route.at(-1), plan.desk);
  const data = { ...fresh(), room };
  assert.deepEqual(schema.parse(data).room, room);
  room.plant = { x: 0, z: 0.65, turn: 0 };
  assert.ok(!schema.safeParse(data).success);
  room.plant = { ...room.bed };
  assert.ok(!schema.safeParse(data).success);
  room.plant = preset(0).plant;
  room.sofa.x = -2;
  room.sofa.turn = 1;
  const turned = layoutFor(0, room);
  assert.equal(turned.issue, "");
  assert.equal(turned.sofa.yaw, Math.PI);
  assert.ok(Math.abs(turned.sofa.z - 0.53) < 1e-6);
  room.bed.x = 10;
  assert.ok(!schema.safeParse(data).success);
});
test("phone sessions always use furniture and keep their chosen seat", () => {
  for (const [index, place] of ["sofa", "desk", "bed"].entries()) {
    const actor = new Resident(
      layoutFor(index),
      equipment({}),
      false,
      () => (index + 0.5) / 3,
    );
    actor.request("phone");
    for (let i = 0; i < 500 && actor.phase !== "perform"; i++) actor.tick(0.05);
    assert.equal(actor.phase, "perform");
    assert.equal(actor.place, place);
    actor.tick(13.9);
    assert.equal(actor.phase, "perform");
    assert.equal(actor.place, place);
  }
});
test("activity duration ranges are in seconds", () => {
  assert.deepEqual(
    Object.values(activities).map(({ min, max }) => [min, max]),
    [
      [2, 4.5],
      [14, 30],
      [22, 46],
      [30, 66],
      [45, 96],
      [24, 48],
      [27, 54],
      [15, 27],
    ],
  );
});

test("bed quarter turns stay inside each room and support either long edge", () => {
  for (const layout of [0, 1, 2]) {
    const room = preset(layout);
    const sides = new Set<number>();
    for (let i = 0; i < 4; i++) {
      room.bed = rotatePiece("bed", room.bed, layout);
      const plan = layoutFor(layout, room);
      assert.equal(plan.issue, "");
      assert.ok(plan.route(plan.sofa, plan.bed));
      assert.ok(plan.route(plan.bed, plan.desk));
      sides.add(plan.bedSide);
      for (const activity of ["rest", "sleep"] as const) {
        const actor = new Resident(plan, equipment({}), false, () => 0.5);
        actor.request(activity);
        for (let j = 0; j < 600 && actor.phase !== "perform"; j++)
          actor.tick(0.05);
        assert.equal(actor.phase, "perform");
        assert.equal(actor.place, "bed");
        assert.equal(actor.at.x, plan.bed.x);
        assert.equal(actor.at.z, plan.bed.z);
      }
    }
    assert.equal(sides.size, 2);
  }
});
test("a bed still needs a free entry and cannot intersect other pieces", () => {
  const room = preset(0);
  room.bed.turn = 2;
  assert.equal(layoutFor(0, room).bedSide, -1);
  room.plant = { x: room.bed.x - 0.23, z: room.bed.z + 1.25, turn: 0 };
  assert.match(layoutFor(0, room).issue, /Освободи проход/);
  room.plant = { ...room.bed };
  assert.match(layoutFor(0, room).issue, /мебель/);
});

test("the desk accepts an approach from the other side of the chair", () => {
  const room = preset(0);
  room.desk.x = 0.7;
  room.plant = { x: 0.04, z: -0.15, turn: 0 };
  const plan = layoutFor(0, room);
  assert.equal(plan.issue, "");
  assert.equal(plan.deskSide, -1);
  assert.ok(plan.route(plan.bed, plan.desk));
});
