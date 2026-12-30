import test from "node:test";
import assert from "node:assert/strict";
import { fresh, schema } from "../src/model";
import { record, rewards } from "../src/domain";
import { layoutFor, preset } from "../src/room/layout";
import { Resident, equipment } from "../src/room/behavior";
import {
  cabinetSpot,
  defaults,
  fits,
  freeSpot,
  placements,
  type Spot,
} from "../src/room/placement";
import { rewardModels, rewardZone, type ItemKey } from "../src/room/items";

test("New rooms leave space for personal objects", () => {
  const state = fresh();
  assert.deepEqual(Object.keys(placements(state)).sort(), [
    "desk.deskLamp",
    "desk.mouse",
    "rear.books",
    "rear.clock",
  ]);
  assert.ok(schema.safeParse(state).success);
});
test("Every initial arrangement fits the mounts with and without achievements", () => {
  const s = fresh();
  delete s.roomKit;
  for (const layout of [0, 1, 2]) {
    s.look[10] = layout;
    for (const rank of [-1, 0, 1, 2, 3]) {
      s.slots =
        rank < 0
          ? {}
          : {
              award: "Диплом",
              ...Object.fromEntries(rewards.map((r, i) => [i, r[rank]])),
            };
      const all = placements(s);
      assert.deepEqual(
        Object.keys(all).sort(),
        Object.keys(defaults(s)).sort(),
      );
      for (const [key, p] of Object.entries(all))
        assert.ok(fits(s, key as ItemKey, p, all), key);
    }
    assert.ok(cabinetSpot(s));
  }
});
test("Surface bounds, overlaps, unsupported walls and rotated footprints are rejected", () => {
  const s = fresh();
  delete s.roomKit;
  const all = placements(s);
  assert.equal(fits(s, "desk.mug", all["desk.succulent"]!), false);
  assert.equal(
    fits(s, "desk.mug", { surface: "wall", x: 0, z: 1.2, turn: 0 }),
    false,
  );
  assert.equal(
    fits(s, "desk.mug", { surface: "desk", x: -1, z: 0.3, turn: 0 }),
    false,
  );
  assert.equal(
    fits(s, "rear.books", { ...all["rear.books"]!, turn: 1 }),
    false,
  );
  assert.equal(freeSpot(s, "desk.mug", "cabinet"), undefined);
  const photo = freeSpot(s, "extra.photo", "wall");
  assert.ok(photo && fits(s, "extra.photo", photo));
  const shelf = freeSpot(s, "desk.mug", "shelf");
  assert.ok(shelf && fits(s, "desk.mug", shelf));
});
test("Furniture and attachments round-trip in the profile and stay local to their support", () => {
  const s = fresh();
  const cabinet = cabinetSpot(s)!;
  const mug: Spot = { surface: "cabinet", x: 0.02, z: 0.06, turn: 1 };
  s.roomKit = {
    cabinet: { ...cabinet, turn: 1 },
    spots: { "desk.mug": mug },
    materials: { "desk.mug": "satin" },
  };
  assert.deepEqual(
    placements(schema.parse(JSON.parse(JSON.stringify(s))))["desk.mug"],
    mug,
  );
  delete s.roomKit.cabinet;
  assert.ok(!placements(s)["desk.mug"]);
  s.roomKit.cabinet = cabinet;
  assert.deepEqual(placements(s)["desk.mug"], mug);
  s.roomKit.cabinet = { x: 0, z: 0.65, turn: 0 };
  assert.ok(!schema.safeParse(s).success);
});
test("A new reward cannot overlap a user placement or erase the saved position", () => {
  const s = fresh();
  const mug: Spot = { surface: "shelf", x: -0.32, z: 0, turn: 0 };
  s.roomKit = { hidden: ["rear.radio"], spots: { "desk.mug": mug } };
  assert.deepEqual(placements(s)["desk.mug"], mug);
  record(s, "Progress", "", [0, 0, 0, 0, 100, 0]);
  assert.equal(s.slots[4], rewards[4][0]);
  const relocated = placements(s)["desk.mug"];
  assert.ok(relocated && fits(s, "desk.mug", relocated));
  assert.notDeepEqual(relocated, mug);
  delete s.slots[4];
  assert.deepEqual(placements(s)["desk.mug"], mug);
});
test("Reward footprints and navigation share the same floor positions", () => {
  const s = fresh();
  const room = preset(0);
  s.roomKit = { floor: { 0: { x: 1.45, z: 2.52, turn: 1 } } };
  const plan = layoutFor(0, room, true, s.roomKit);
  assert.equal(plan.issue, "");
  assert.equal(plan.inside({ x: 1.45, z: 2.21 }), false);
  for (const target of [plan.bed, plan.sofa, plan.desk])
    assert.ok(plan.route({ x: 0, z: 0.65 }, target));
  for (const p of [
    room.bed,
    plan.floor[1],
    { x: 0, z: 0.65, turn: 0 },
    { x: 4, z: 0, turn: 0 },
  ]) {
    s.roomKit.floor = { 0: p };
    assert.equal(schema.safeParse(s).success, false);
  }
});
test("Autonomy and manual requests respect hidden destinations", () => {
  const s = fresh();
  for (const id of ["desk", "chair", "desk.computer", "desk.keyboard"]) {
    assert.ok(!equipment(s.slots, [id]).items.has("computer"));
  }
  const hidden = ["sofa", "desk", "bed"];
  const r = new Resident(
    layoutFor(0, undefined, true, { hidden }),
    equipment(s.slots, hidden),
    false,
    () => 0.5,
  );
  for (const id of ["work", "phone", "read", "sleep", "rest", "draw"] as const)
    assert.equal(r.request(id), false);
  for (let i = 0; i < 1800; i++) {
    r.tick(1 / 30);
    assert.equal(r.activity, "idle");
    assert.ok(r.room.inside(r.at));
  }
});

test("Rewards with identical geometry have independent design keys", () => {
  const byModel = new Map<string, string>();
  for (const [slot, models] of Object.entries(rewardModels)) {
    for (const model of models) {
      const key = rewardZone(slot, model) + "." + model;
      assert.ok(!byModel.has(key) || byModel.get(key) === slot, key);
      byModel.set(key, slot);
    }
  }
});

test("Equipping a shelf reward preserves accessories moved onto another support", () => {
  const s = fresh();
  s.roomKit = {
    cabinet: cabinetSpot(s),
    spots: { "rear.radio": { surface: "cabinet", x: 0, z: 0, turn: 0 } },
  };
  record(s, "Progress", "", [0, 0, 0, 0, 100, 0]);
  assert.equal(placements(s)["rear.radio"]?.surface, "cabinet");
});
