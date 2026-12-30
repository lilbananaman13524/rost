import {
  record,
  totals,
  unlocked,
  wardrobeProgress,
  zero,
} from "../src/domain";
import { editions } from "../src/wardrobe/collection";
import { validate } from "../src/storage";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Vector3 } from "three";
import { deform, offsets, type Zone } from "../src/wardrobe/fit";
import {
  categories,
  styles,
  pieces,
  byId,
  outfitSchema,
} from "../src/wardrobe/catalog";
import { fresh, schema } from "../src/model";

test("outfits survive profile serialization and reject unknown or misplaced items", () => {
  const profile = fresh();
  assert.equal(byId.size, pieces.length);
  for (const p of pieces) {
    const outfit = { [p.slot]: { id: p.id, color: "#ab1204" } };
    const saved = schema.parse(
      JSON.parse(JSON.stringify({ ...profile, appearance: { outfit } })),
    );
    assert.deepEqual(saved.appearance?.outfit, outfit);
  }
  for (const id of ["missing", "cedar"])
    assert.equal(
      outfitSchema.safeParse({ top: { id, color: "#abcdef" } }).success,
      false,
    );
  assert.equal(
    outfitSchema.safeParse({ top: { id: "coast", color: "red" } }).success,
    false,
  );
});

test("finishes survive profile storage independently of the dye and are optional", () => {
  for (const finish of ["original", "matte", "satin", "gloss"]) {
    const outfit = {
      top: { id: "coast", color: "#21857a", finish },
      bottom: { id: "trail", color: "#344660" },
    };
    assert.deepEqual(
      validate({ ...fresh(), appearance: { outfit } }).appearance?.outfit,
      outfit,
    );
  }
  assert.equal(
    outfitSchema.safeParse({
      hat: { id: "cedar", color: "#abcdef", finish: "unknown" },
    }).success,
    false,
  );
});

test("wardrobe meets the approved category totals and covers each style", () => {
  const counts = {
    Штаны: 15,
    Шорты: 8,
    Футболки: 10,
    Лонгсливы: 5,
    Свитеры: 15,
    Худи: 7,
    Шапки: 5,
    Очки: 5,
    Рубашки: 5,
  };
  assert.equal(pieces.length, 102);
  for (const [category, count] of Object.entries(counts)) {
    const items = pieces.filter((p) => categories[p.template] === category);
    assert.equal(items.filter((item) => !item.unlock).length, count, category);
    assert.equal(items.filter((item) => item.unlock).length, 3, category);
    assert.deepEqual(
      new Set(items.map((p) => p.style)),
      new Set(styles),
      category,
    );
    for (const p of items) {
      const file = readFileSync("public/avatars/thumb/wear-" + p.id + ".webp");
      assert.equal(file.toString("ascii", 8, 12), "WEBP", p.id);
    }
  }
});

for (const base of ["Mika", "Lina"])
  test(base + " fit matches the shipped GLB residuals and joint shifts", () => {
    const root = "public/avatars/" + base;
    const raw = readFileSync(root + ".glb"),
      end = 20 + raw.readUInt32LE(12);
    const doc = JSON.parse(raw.toString("utf8", 20, end));
    const body = JSON.parse(readFileSync(root + ".body.json", "utf8"));
    const bytes = readFileSync(root + ".body.bin");
    const parents: Record<string, string> = {};
    for (const n of doc.nodes)
      for (const child of n.children ?? [])
        parents[doc.nodes[child].name] = n.name;
    const names = doc.skins[0].joints.map((i: number) => doc.nodes[i].name);
    const zones: Record<string, Zone> = {
      arms: "arm",
      sleeves: "arm",
      tee: "torso",
      jeans: "leg",
    };
    assert.equal(names.length, 20);
    for (let build = 1; build < 10; build++) {
      const preset = body.options["body" + build],
        motion = offsets(preset.bones, parents);
      let start = preset.offset;
      for (const [key, count] of Object.entries(body.slots) as [
        string,
        number,
      ][]) {
        const zone = zones[key];
        if (zone) {
          const node = doc.nodes.find(
            (n: { extras?: { slot: string } }) => n.extras?.slot === key,
          );
          const attr = doc.meshes[node.mesh].primitives[0].attributes;
          function address(name: string) {
            const accessor = doc.accessors[attr[name]];
            return (
              end +
              8 +
              (doc.bufferViews[accessor.bufferView].byteOffset ?? 0) +
              (accessor.byteOffset ?? 0)
            );
          }
          const pos = address("POSITION"),
            joints = address("JOINTS_0"),
            weights = address("WEIGHTS_0");
          for (let i = 0; i < count; i++) {
            const v = new Vector3(
              ...[0, 1, 2].map((j) => raw.readFloatLE(pos + 12 * i + j * 4)),
            );
            // The hidden waistband blends into the torso map instead of the original jeans.
            if (zone === "leg" && v.y > 0.793) continue;
            const expected = v.clone();
            for (let j = 0; j < 3; j++)
              expected.setComponent(
                j,
                v.getComponent(j) +
                  bytes.readInt16LE(2 * (start + 3 * i + j)) / 100000,
              );
            for (let j = 0; j < 4; j++)
              expected.addScaledVector(
                motion[names[raw[joints + 4 * i + j]]],
                raw.readFloatLE(weights + 16 * i + j * 4),
              );
            const error = deform(v, zone, build).distanceTo(expected);
            assert.ok(
              error < 0.00002,
              base + " " + key + " " + build + " deviation " + error,
            );
          }
        }
        start += count * 3;
      }
    }
  });

test("wardrobe entitlement follows XP, including legacy profiles and multi-level awards", () => {
  assert.equal(new Set(pieces.map((p) => p.title)).size, pieces.length);
  for (const piece of editions) {
    const s = fresh();
    const req = piece.unlock;
    const i = req.stat === 6 ? 0 : req.stat;
    const { target } = wardrobeProgress(totals(s), req);
    function earn(n: number) {
      const xp = zero();
      xp[i] = n;
      return record(s, "Task", "", xp);
    }
    for (let n = target - 1; n > 0; n -= 1000) earn(Math.min(n, 1000));
    const appearance = {
      outfit: { [piece.slot]: { id: piece.id, color: piece.color } },
    };
    assert.throws(() => validate({ ...s, appearance }, false), /уровень/);
    assert.ok(earn(1).items.includes(piece.id), piece.title);
    assert.ok(!earn(1100).items.includes(piece.id));
    assert.ok(!unlocked(s).includes(piece.id));
    for (const event of s.events)
      event.items = event.items.filter((id) => !byId.get(id)?.unlock);
    // Synthetic XP has no task sources and must never pass backup import.
    const profile = JSON.parse(JSON.stringify({ ...s, appearance }));
    assert.throws(() => validate(profile), /Начисление/);
    assert.deepEqual(
      validate(profile, false).appearance?.outfit,
      appearance.outfit,
    );
  }
  const s = fresh();
  const event = record(s, "Task", "", [1100, 0, 0, 0, 0, 0]);
  assert.ok(
    event.items.includes("edition-pace") &&
      event.items.includes("edition-relay"),
  );
  assert.equal(s.slots[0], "Коврик");
});
