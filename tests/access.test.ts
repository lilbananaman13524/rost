import test from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error The public HTTP layer runs as JavaScript.
import { Access } from "../server/access.js";
import { Store } from "../server/engine/store.ts";
import { Gateway, type Transport } from "../server/engine/gateway.ts";
import { config } from "../server/engine/config.ts";
import { randomBytes, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
const env = {
  RESULT_KEY: randomBytes(32).toString("base64url"),
  OPENROUTER_API_KEY: "fake-key",
  AI_MODEL: "openrouter/free",
  AI_RPM: "500",
};
const signal = new AbortController().signal;
const work = (i: number) => ({
  title: "Task " + i,
  description: "",
  target: 1,
  unit: "item",
});
const good = {
  weights: [0, 0, 100, 0, 0],
  scale: 2,
  difficulty: 1,
  preliminary: false,
};
const reply = (value: unknown) =>
  Response.json({ choices: [{ message: { content: JSON.stringify(value) } }] });
const transport: Transport = async (_, options) => {
  const { messages } = JSON.parse(String(options.body)),
    input = JSON.parse(messages[1].content);
  await delay(4);
  return reply(
    Array.isArray(input)
      ? { ratings: input.map(() => good) }
      : messages[0].content.includes('"questions"')
        ? { questions: ["What?"] }
        : {
            tasks: [
              {
                ...work(99),
                stage: "A",
                skill: "B",
                activity: "C",
                description: "D",
              },
            ],
          },
  );
};
function setup(send = transport, overrides = {}) {
  const store = new Store(config({ ...env, ...overrides }));
  const access = new Access(store, env, new Gateway(store.cfg, store, send));
  return {
    access,
    store,
    score: (i: number, user = "A", id = randomUUID()) =>
      access.run(user, id, "classify-quest", work(i), signal),
  };
}
test("owner, overlap, receipts, midnight and last unit", async () => {
  const { access, store, score } = setup();
  const id = randomUUID();
  await Promise.all([score(0, "A", id), score(0), score(0, "A", id)]);
  assert.equal(store.spend().requests, 1);
  await access.run(
    "A",
    randomUUID(),
    "score-batch",
    [
      work(0),
      work(1),
      work(1),
      ...Array.from({ length: 7 }, (_, i) => work(i + 2)),
    ],
    signal,
  );
  assert.equal(access.balance("A").score, 1);
  const results = await Promise.allSettled([score(9), score(10)]);
  assert.deepEqual(
    results.map((r) => r.status),
    ["fulfilled", "rejected"],
  );
  await assert.rejects(score(11), /quota/);
  await score(0);
  await score(0, "B");
  assert.equal(store.spend().requests, 4);
  assert.equal(access.balance("B").score, 9);
  assert.equal(access.balance("A", access.balance("A").reset).score, 10);
  store.db.close();
});
test("questions, internal batch and redelivery are one plan", async () => {
  const { store, access } = setup(),
    id = randomUUID();
  const brief = {
    title: "Study",
    goal: "Study",
    level: "",
    minutes: 15,
    type: 0,
    start: "2026-12-01",
    end: "",
    days: [],
    sessions: 3,
    answers: [],
  };
  const run = (action: string, data: unknown) =>
    access.run("A", id, action, data, signal);
  await run("questions", brief);
  await run("questions", brief);
  const input = { ...brief, answers: [{ question: "What?", answer: "Read" }] };
  await run("plan", input);
  await run("plan", input);
  assert.equal(store.spend().requests, 3);
  assert.equal(access.balance("A").score, 10);
  assert.equal(access.balance("A").plan, 0);
  await assert.rejects(
    access.run("A", randomUUID(), "plan", brief, signal),
    /quota/,
  );
  const revision = {
    ...brief,
    change: "Сделать легче",
    tasks: [{ ...work(4), stage: "Start" }],
  };
  await assert.rejects(
    access.run("A", randomUUID(), "revise-plan", revision, signal),
    /quota/,
  );
  const updated = await access.run(
    "B",
    randomUUID(),
    "revise-plan",
    revision,
    signal,
  );
  assert.equal(updated[0].stage, "Start");
  assert.equal(access.balance("B").plan, 0);
  assert.equal(access.balance("B").score, 10);
  const token = randomUUID();
  await access.run("C", token, "questions", brief, signal);
  assert.equal(access.balance("C").plan, 0);
  await assert.rejects(
    access.run("C", token, "plan", { ...input, title: "Other" }, signal),
    /expired/,
  );
  store.db.prepare("UPDATE actions SET expires=0 WHERE owner=?").run("C");
  await assert.rejects(
    access.run("C", token, "plan", input, signal),
    /expired/,
  );
  assert.equal(access.balance("C").plan, 1);
  store.db.close();
});
test("provider cap and local cap are independent", async () => {
  for (const [settings, pattern] of [
    [{ PROVIDER_DAY_REQUESTS: "1" }, /provider-limit/],
    [{ AI_DAY_REQUESTS: "1" }, /^Error: limit$/],
  ] as const) {
    const { store, score, access } = setup(transport, settings);
    await score(0);
    await assert.rejects(score(1), pattern);
    assert.equal(store.spend().requests, 1);
    assert.equal(access.balance("A").score, 9);
    store.db.close();
  }
});
test("provider failures release units, retain attempts and uncertain costs", async () => {
  for (const status of [401, 403, 429, 500, 502, 200, 408]) {
    const { store, score, access } = setup(
      async () => new Response("{}", { status }),
      { AI_MODEL: "paid", AI_PRICES: '{"paid":[1,1]}', AI_TOTAL_USD: "1" },
    );
    await assert.rejects(
      score(1),
      status === 429
        ? /provider-limit/
        : status === 200
          ? /ratings/
          : status < 405
            ? /credentials/
            : /temporary/,
    );
    assert.equal(access.balance("A").score, 10);
    assert.equal(store.spend().requests, 1);
    assert.ok(store.spend().amounts[0] > 0);
    store.db.close();
  }
  const { store, score } = setup(
    async () => {
      assert.fail();
    },
    { AI_MODEL: "paid", AI_PRICES: '{"paid":[1,1]}' },
  );
  await assert.rejects(score(1), /budget/);
  assert.equal(store.spend().requests, 0);
  store.db.close();
});
test("interruption, cancellation and timeout", async () => {
  const { store, access } = setup(
    async (_, o) => {
      await delay(200, undefined, { signal: o.signal! });
      return reply({});
    },
    { AI_SCORE_TIMEOUT_MS: "25" },
  );
  for (const abort of [true, false]) {
    const controller = new AbortController();
    const result = access.run(
      "A",
      randomUUID(),
      "classify-quest",
      work(0),
      controller.signal,
    );
    if (abort) setTimeout(() => controller.abort(), 5);
    await assert.rejects(result, {
      name: abort ? "AbortError" : "TimeoutError",
    });
    assert.equal(access.balance("A").score, 10);
  }
  store.db.exec(
    "INSERT INTO actions VALUES('A','id',0,'score',1,'x','running',1,NULL)",
  );
  store.reserve({ op: "score", model: "m", reserve: 0, priced: true });
  new Access(store, env);
  assert.equal(store.db.prepare("SELECT count(*) n FROM actions").get()?.n, 0);
  assert.equal(store.spend().active, 0);
  store.db.close();
});
