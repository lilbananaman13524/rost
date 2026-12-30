import assert from "node:assert/strict";
import test from "node:test";
import { complete, finish, savePlan, totals } from "../src/domain";
import { blank, fresh, proposal, task, uid } from "../src/model";
import { restore, validate } from "../src/storage";

function stagedPlan() {
  const s = fresh();
  savePlan(s, {
    ...blank(),
    title: "Practice",
    goal: "Learn",
    rules: [
      { ...task(), stage: "First", title: "Walk", weights: [100, 0, 0, 0, 0] },
      { ...task(), stage: "First", title: "Draw", weights: [0, 100, 0, 0, 0] },
      { ...task(), stage: "Next", title: "Read" },
    ],
  });
  complete(s, s.quests[1].key, 1);
  complete(s, s.quests[0].key, 1);
  finish(s, s.plans[0].id, "First");
  return s;
}

test("closed rules survive editing but reject new, moved and changed tasks", () => {
  const s = stagedPlan();
  const p = s.plans[0];
  const draft = proposal.parse(p);
  const before = structuredClone(s);
  draft.rules.push({ ...task(), stage: "First", title: "More" });
  assert.throws(() => savePlan(s, draft, p.id));
  draft.rules[3].stage = "Next";
  draft.rules[2].stage = "First";
  assert.throws(() => savePlan(s, draft, p.id));
  draft.rules[2].stage = "Next";
  draft.rules[0].title = "Changed";
  assert.throws(() => savePlan(s, draft, p.id));
  assert.deepEqual(s, before);
  draft.rules[0].title = "Walk";
  savePlan(s, draft, p.id);
  assert.equal(
    validate(s).quests.find((q) => q.title === "More")?.state,
    "open",
  );
});

test("stage and plan follow completion order and retain legacy awards", () => {
  const s = stagedPlan();
  finish(s, s.plans[0].id);
  assert.deepEqual(
    s.events.slice(-2).map((e) => e.xp[0]),
    [200, 500],
  );
  assert.deepEqual(totals(validate(s)), totals(s));
  for (const e of s.events.slice(-2)) {
    e.xp[1] = e.xp[0];
    e.xp[0] = 0;
  }
  assert.deepEqual(totals(validate(s)), totals(s));
});

test("restore rejects missing, duplicate, orphaned and incorrect XP", async () => {
  const s = stagedPlan();
  finish(s, s.plans[0].id);
  for (const index of [-2, -1]) {
    const copy = structuredClone(s);
    const event = copy.events.at(index)!;
    copy.events.push({ ...event, id: uid() });
    await assert.rejects(restore(copy, ""));
    copy.events.pop();
    event.xp[0]--;
    await assert.rejects(restore(copy, ""));
    event.xp.fill(0);
    await assert.rejects(restore(copy, ""));
    copy.events.splice(index, 1);
    await assert.rejects(restore(copy, ""));
  }
  for (const source of ["", "unknown", s.quests[2].key]) {
    const copy = structuredClone(s);
    copy.events.push({ ...copy.events.at(-1)!, source, id: uid() });
    await assert.rejects(restore(copy, ""));
  }
});
