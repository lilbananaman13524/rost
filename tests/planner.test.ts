import { quadrant } from "../src/planner";
import test from "node:test";
import assert from "node:assert/strict";
import { fresh, task, day, shift, weekday, schema } from "../src/model";
import {
  scheduleTask,
  complete,
  remainingXP,
  totals,
  consistency,
  expand,
  moveTask,
  stopRoutine,
  tickStep,
  setTaskState,
} from "../src/domain";
import { validate } from "../src/storage";
import { groupTasks, sortTasks } from "../src/Tasks";

test("A star alone never enrolls a task in the matrix", () => {
  assert.equal(quadrant(task()), undefined);
  assert.equal(quadrant({ ...task(), important: true }), undefined);
  assert.equal(quadrant({ ...task(), important: false, urgent: false }), 3);
});
test("All four priorities survive profile validation", () => {
  const state = fresh();
  for (const important of [true, false])
    for (const urgent of [true, false])
      scheduleTask(
        state,
        { ...task(), title: "Priority", urgent, important, noXP: true },
        true,
        important,
      );
  assert.deepEqual(
    schema.parse(state).quests.map((q) => [q.important, q.urgent]),
    [
      [true, true],
      [true, false],
      [false, true],
      [false, false],
    ],
  );
});
function example() {
  return {
    ...task(),
    title: "Daily task",
    time: "08:15",
    days: [0, 1, 2, 3, 4, 5, 6],
    target: 3,
    steps: [{ title: "First", done: false }],
  };
}
test("a local routine has stable occurrences, independent steps and no plan credit", () => {
  const s = fresh();
  const r = example();
  const first = scheduleTask(s, r, false, true)!;
  expand(s);
  assert.equal(s.quests.length, 31);
  tickStep(s, first.key, 0, true);
  assert.equal(s.quests[1].steps![0].done, false);
  assert.equal(totals(s)[6], 0);
  assert.equal(consistency(s), 1);
  complete(s, first.key, 1);
  const pending = remainingXP(first, 1);
  assert.equal(pending[2], 34);
  setTaskState(s, first.key, "skip");
  assert.throws(() => complete(s, first.key, 3));
  setTaskState(s, first.key, "open");
  moveTask(s, first.key, shift(day(), 2), "16:00");
  const saved = validate(JSON.parse(JSON.stringify(s)));
  expand(saved);
  assert.equal(saved.quests.length, 31);
  const restored = saved.quests.find((q) => q.key === first.key)!;
  assert.equal(restored.steps![0].done, true);
  assert.equal(restored.time, "16:00");
  complete(saved, restored.key, 3);
  assert.throws(() => complete(saved, restored.key, 3));
  assert.deepEqual(totals(validate(saved)), [0, 0, 50, 0, 0, 0, 50]);
  stopRoutine(saved, r.id);
  expand(saved, shift(day(), 80));
  assert.equal(saved.quests.filter((q) => q.state === "open").length, 0);
  assert.equal(totals(validate(saved))[6], 50);
});

test("series edits preserve history and individual exceptions across cursor expansion", () => {
  const s = fresh(),
    r = example();
  const q = scheduleTask(s, r, false, false)!;
  complete(s, q.key, 3);
  const second = s.quests[1];
  moveTask(s, second.key, shift(day(), 9));
  setTaskState(s, s.quests[2].key, "skip");
  stopRoutine(s, r.id, true);
  scheduleTask(s, { ...r, title: "Revision", time: "11:20" }, false, true);
  expand(s, shift(day(), 60));
  assert.equal(s.quests.length, 61);
  assert.equal(
    s.quests.find((v) => v.key === second.key)?.date,
    shift(day(), 9),
  );
  assert.equal(s.quests[0].state, "done");
  assert.equal(s.quests[2].state, "skip");
  assert.equal(s.quests[3].title, "Revision");
  assert.equal(totals(validate(s))[6], 50);
});

test("weekday bounds and moving individual repeats after the last scheduled day", () => {
  const s = fresh(),
    r = example();
  r.days = [weekday(shift(day(), 1))];
  r.until = day();
  assert.throws(() => scheduleTask(s, r, false, false));
  r.until = shift(day(), 8);
  const q = scheduleTask(s, r, false, false)!;
  assert.equal(s.quests.length, 2);
  moveTask(s, q.key, shift(day(), 12));
  setTaskState(s, q.key, "cancel");
  assert.equal(groupTasks(s.quests, day()).archive.length, 1);
  setTaskState(s, q.key, "open");
  assert.equal(validate(s).quests.length, 2);
  assert.equal(groupTasks(s.quests, day()).habit[0].date, shift(day(), 8));
});

test("existing saves remain valid and time breaks date ties", () => {
  const s = fresh();
  assert.equal(schema.parse(s).routines, undefined);
  assert.equal(schema.parse(s).taskTemplates, undefined);
  for (const time of [undefined, "18:30", "08:45"])
    scheduleTask(s, { ...example(), days: [], time }, false, false);
  assert.deepEqual(
    sortTasks(s.quests, "date", false).map((q) => q.time),
    ["08:45", "18:30", undefined],
  );
  assert.ok(
    !schema.safeParse({
      ...s,
      taskTemplates: [{ ...example(), time: "24:30" }],
    }).success,
  );
});

import { copyRule, suggestedRule } from "../src/planner";

test("a local template strips completion data and suggestions can only change estimates", () => {
  const s = fresh();
  const q = scheduleTask(s, example(), false, false)!;
  complete(s, q.key, 3);
  const copy = copyRule(q);
  assert.notEqual(copy.id, q.id);
  assert.equal(copy.steps?.[0].done, false);
  assert.equal("progress" in copy, false);
  const patch = {
    scale: 1,
    difficulty: 1,
    weights: [100, 0, 0, 0, 0],
    preliminary: false,
  };
  const result = suggestedRule(copy, {
    ...patch,
    id: q.id,
    steps: [],
    target: 9,
    progress: 3,
  });
  assert.equal(result.id, copy.id);
  assert.deepEqual(result.steps, copy.steps);
  assert.equal(result.target, 3);
  assert.throws(() =>
    suggestedRule(copy, { ...patch, weights: [120, 0, 0, 0, 0] }),
  );
  setTaskState(s, q.key, "cancel");
  assert.equal(groupTasks(s.quests, day()).done.length, 0);
  setTaskState(s, q.key, "open");
  assert.throws(() => complete(s, q.key, 3));
  assert.equal(totals(validate(s))[6], 50);
});
