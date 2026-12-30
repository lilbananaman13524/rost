import { distributeWeights } from "../src/xp";
import { validate } from "../src/storage";
import { remainingXP } from "../src/domain";
import { assistant } from "../src/assistant";
import { clearFuture } from "../src/domain";
import { schema, day, shift } from "../src/model";
import test from "node:test";
import assert from "node:assert/strict";
import { fresh, task, blank } from "../src/model";
import {
  add,
  complete,
  totals,
  level,
  savePlan,
  expand,
  finish,
} from "../src/domain";
test("offline adapter, rescheduling and pause", async () => {
  const s = fresh(),
    input = blank();
  input.title = "Основы Python";
  input.goal = "Создать программу";
  const result = await assistant.plan({ draft: input });
  const revised = await assistant.revise({
    draft: result,
    change: "Сделать легче",
  });
  assert.equal(result.rules[0].difficulty, 2);
  assert.equal(revised.rules[0].difficulty, 1);
  assert.equal(
    (await assistant.classify({ ...task(), title: "Прочитать книгу" }))
      .weights[3],
    100,
  );
  revised.rules[0].days = [0, 1, 2, 3, 4, 5, 6];
  savePlan(s, revised);
  const p = s.plans[0],
    q = s.quests[0];
  q.date = shift(day(), 2);
  clearFuture(s, p, true);
  p.status = "paused";
  expand(s);
  assert.equal(s.quests.length, 4);
  p.status = "active";
  expand(s);
  assert.equal(s.quests.filter((v) => v.key === q.key).length, 1);
  assert.equal(schema.parse(s).quests.length, 34);
});
test("partial credit and replay", () => {
  const s = fresh();
  add(s, { ...task(), weights: [0, 0, 60, 40, 0], target: 10 });
  const key = s.quests[0].key;
  complete(s, key, 5);
  complete(s, key, 10);
  assert.throws(() => complete(s, key, 10));
  assert.deepEqual(totals(s), [0, 0, 30, 20, 0, 0, 50]);
  assert.equal(level(219118).n, 100);
});
test("repeat and milestones", () => {
  const s = fresh();
  const p = blank();
  p.rules[0].days = [0, 1, 2, 3, 4, 5, 6];
  savePlan(s, p);
  expand(s);
  assert.equal(s.quests.length, 31);
  complete(s, s.quests[0].key, 1);
  finish(s, s.plans[0].id);
  assert.throws(() => finish(s, s.plans[0].id));
  assert.equal(totals(s)[6], 550);
});
test("legacy avatars retain the original sixteen settings", () => {
  const profile = fresh();
  const old = {
    ...profile,
    look: profile.look.slice(0, 16),
    gender: undefined,
  };
  old.look[1] = 2;
  old.look[11] = 5;
  const restored = schema.parse(old);
  assert.deepEqual(restored.look.slice(0, 16), old.look);
  assert.equal(restored.look.length, profile.look.length);
  assert.equal(restored.gender, null);
});

test("legacy editor flags are stripped, modern settings and room survive", () => {
  const prior = fresh();
  const loaded = schema.parse({
    ...prior,
    appearance: {
      classic: true,
      glasses: true,
      smile: true,
      body: "body7",
      hair: "hair13",
      iris: "529663",
    },
  });
  assert.deepEqual(loaded.appearance, {
    body: "body7",
    hair: "hair13",
    iris: "529663",
  });
  assert.deepEqual(loaded.look, prior.look);
});

test("each XP slider keeps the requested percentage and apportions the rest", () => {
  for (const weights of [
    [0, 0, 100, 0, 0],
    [20, 20, 20, 20, 20],
    [23, 1, 63, 0, 13],
  ]) {
    for (let index = 0; index < 5; index++)
      for (let value = 0; value <= 100; value++) {
        const next = distributeWeights(weights, index, value);
        assert.equal(next[index], value);
        assert.equal(
          next.reduce((a, b) => a + b, 0),
          100,
        );
        assert.ok(next.every((v) => Number.isInteger(v) && v >= 0));
      }
  }
  assert.deepEqual(
    distributeWeights([25, 0, 50, 25, 0], 2, 10),
    [45, 0, 10, 45, 0],
  );
  assert.deepEqual(
    distributeWeights([0, 0, 100, 0, 0], 2, 0),
    [25, 25, 0, 25, 25],
  );
});

test("no-XP tasks keep their history and partial progress with no awards", () => {
  const s = fresh();
  add(s, { ...task(), title: "Personal", target: 3, noXP: true });
  const q = s.quests[0];
  assert.deepEqual(remainingXP(q, 1.3), [0, 0, 0, 0, 0, 0]);
  complete(s, q.key, 2);
  const restored = validate(JSON.parse(JSON.stringify(s)));
  complete(restored, q.key, 3);
  assert.deepEqual(totals(validate(restored)), [0, 0, 0, 0, 0, 0, 0]);
  assert.equal(restored.quests[0].state, "done");
  assert.equal(restored.events.at(-1)?.completedWithoutXP, true);
  assert.deepEqual(restored.events.at(-1)?.items, []);
  restored.events.at(-1)!.xp[0] = 1;
  assert.throws(() => validate(restored));
});

test("a no-XP plan task grants no discipline and keeps separate plan rewards auditable", () => {
  const s = fresh(),
    p = blank();
  p.title="Weekly plan";
  p.goal="Read a chapter";
  p.rules[0].title="Read";
  p.rules[0].noXP = true;
  savePlan(s, p);
  const q = s.quests[0];
  assert.ok(q.noXP);
  complete(s, q.key, 1);
  assert.deepEqual(totals(validate(s)), [0, 0, 0, 0, 0, 0, 0]);
  finish(s, s.plans[0].id);
  assert.equal(totals(validate(s))[6], 500);
});
