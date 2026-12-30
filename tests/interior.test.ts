import test from "node:test";
import assert from "node:assert/strict";
import { Box3, Group, Mesh } from "three";
import { catalog, library } from "../src/room/assets";
import { Resident, equipment, layoutFor } from "../src/room/behavior";
import { record, rewards } from "../src/domain";
import { assetNames, rewardModels } from "../src/room/items";
import { fresh } from "../src/model";
import { validate } from "../src/storage";

test("art rewards have distinct models and fit the reserved floor space", () => {
  const art = rewardModels[1];
  assert.notEqual(art[0], rewardModels[2][0]);
  assert.notEqual(art[3], art[1]);
  const lib = library();
  for (const id of [art[0], art[3]]) {
    for (const variant of [0, 1, 2]) {
      const bounds = new Box3().setFromObject(
        lib.create(id, { variant }),
        true,
      );
      assert.ok(bounds.min.x >= -0.33 && bounds.max.x <= 0.33);
      assert.ok(bounds.min.z >= -0.175 && bounds.max.z <= 0.175);
    }
  }
  lib.dispose();
});

test("calendar and planner use separate models for the same wall slot", () => {
  const [calendar, , , planner] = rewardModels[5];
  assert.notEqual(planner, calendar);
  assert.equal(assetNames[planner], rewards[5][3]);
  const lib = library();
  const calendarBounds = new Box3().setFromObject(lib.create(calendar), true);
  for (const variant of [0, 1, 2]) {
    const bounds = new Box3().setFromObject(
      lib.create(planner, { variant }),
      true,
    );
    assert.ok(
      bounds.min.x >= calendarBounds.min.x &&
        bounds.max.x <= calendarBounds.max.x,
    );
    assert.ok(bounds.min.z >= calendarBounds.min.z);
    assert.ok(bounds.max.y > calendarBounds.max.y);
  }
  lib.dispose();
});

test("legacy studio remains unlocked and equipped after restore", () => {
  const state = fresh();
  record(state, "Legacy reward", "", undefined, ["Студия"]);
  state.slots[1] = "Студия";
  const saved = validate(state);
  assert.equal(saved.slots[1], rewards[1][3]);
  assert.deepEqual(saved.events[0].items, [rewards[1][3]]);
});

test("interior assets retain their bounds after batching", () => {
  const lib = library();
  assert.ok(new Set(catalog).size >= 40);
  for (const id of catalog) {
    const target = new Group();
    const asset = lib.place(target, id, 0.2, 0.3, -0.4, 0.84, 0.71);
    assert.ok(asset.children.length > 0, id);
    const box = new Box3().setFromObject(target, true);
    assert.ok(!box.isEmpty() && Number.isFinite(box.max.length()), id);
    lib.batch(target);
    assert.equal(target.children.length, 1);
    assert.ok(target.children[0] instanceof Mesh, id);
    const after = new Box3().setFromObject(target, true);
    assert.ok(
      after.max.distanceTo(box.max) < 1e-5 &&
        after.min.distanceTo(box.min) < 1e-5,
      id,
    );
  }
  lib.dispose();
});
test("manual destinations are reached through normal transitions", () => {
  for (const layout of [0, 1, 2]) {
    const room = layoutFor(layout);
    const resident = new Resident(room, equipment({}), false, () => 0.5);
    for (const action of ["read", "work", "sleep", "phone", "rest"] as const) {
      assert.ok(resident.request(action));
      let frames = 0;
      while (resident.phase !== "perform" || resident.activity !== action) {
        assert.ok(++frames < 800, action);
        resident.tick(0.05);
        assert.ok(room.inside(resident.at));
      }
      if (resident.place !== "free") {
        const goal = room[resident.place];
        assert.ok(
          Math.hypot(goal.x - resident.at.x, goal.z - resident.at.z) < 0.001,
        );
        assert.ok(Math.abs(Math.cos(goal.yaw - resident.at.yaw) - 1) < 0.001);
      }
      resident.tick(0.65);
    }
    assert.equal(
      new Resident(room, equipment({ 2: rewards[2][0] }), false).request(
        "work",
      ),
      false,
    );
  }
});

test("each item accepts a custom finish without repainting all details", () => {
  const lib = library();
  for (const id of catalog) {
    const model = lib.create(id, { accent: "#123456" });
    const colors = model.children.map((node) =>
      (
        node as Mesh<
          import("three").BufferGeometry,
          import("three").MeshStandardMaterial
        >
      ).material.color.getHexString(),
    );
    assert.ok(colors.includes("123456"), id);
    assert.ok(
      colors.some((c) => c !== "123456"),
      id,
    );
  }
  lib.dispose();
});

test("each catalog entry has three independently tinted geometries", () => {
  const lib = library();
  for (const id of catalog) {
    const shapes = new Set<string>();
    for (const variant of [0, 1, 2]) {
      const model = lib.create(id, { variant, accent: "#123456" });
      const parts = model.children as Mesh<
        import("three").BufferGeometry,
        import("three").MeshStandardMaterial
      >[];
      assert.ok(
        parts.some((m) => m.material.color.getHexString() === "123456"),
        id,
      );
      shapes.add(
        JSON.stringify(
          parts.map((p) => {
            p.updateMatrix();
            return [p.geometry.uuid, p.matrix.elements];
          }),
        ),
      );
    }
    assert.equal(shapes.size, 3, id);
  }
  lib.dispose();
});
