import test from "node:test";
import assert from "node:assert/strict";
import { config, flash } from "../server/engine/config.ts";
import { Store } from "../server/engine/store.ts";
import { Engine } from "../server/engine/orchestrator.ts";
import { Gateway, messages, type Transport } from "../server/engine/gateway.ts";
import { metrics } from "../server/engine/metrics.ts";
import { registry } from "../server/engine/registry.ts";

const env = {
  OPENROUTER_API_KEY: "server-only-key",
  AI_TOTAL_USD: "1",
  AI_PRICES: JSON.stringify({ [flash]: [0.1, 0.6] }),
};
const signal = new AbortController().signal;
const work = { title: "Прочитать книгу", target: 1, unit: "раз" };
const rating = {
  scale: 2,
  difficulty: 1,
  weights: [0, 0, 0, 100, 0],
  preliminary: false,
};
const brief = {
  title: "Writing",
  goal: "Publish a story",
  level: "",
  minutes: 30,
  type: 0,
  start: "2026-12-30",
  end: "",
  days: [4, 1],
  sessions: 1,
  answers: [],
};
const response = (value: unknown) =>
  Response.json({
    usage: {
      cost: 0.00001,
      prompt_tokens: 210,
      completion_tokens: 36,
      prompt_tokens_details: { cached_tokens: 12 },
    },
    choices: [
      { message: { content: JSON.stringify(value) }, finish_reason: "stop" },
    ],
  });
function setup(send: Transport, settings = {}) {
  const store = new Store(config({ ...env, ...settings }));
  return new Engine(store, new Gateway(store.cfg, store, send));
}
test("Provider messages mask common contact fields and tokens", () => {
  const data = messages("fixed", {
    title: "Call +12345678901 or a@b.com",
    description: "sk-or-v1-1234567890123456",
    start: "2026-12-30",
  });
  assert.deepEqual(JSON.parse(data[1].content), {
    title: "Call [phone] or [email]",
    description: "[secret]",
    start: "2026-12-30",
  });
});
test("Flash uses strict schemas, local XP, scoped aliases and measured cost", async () => {
  const engine = setup(async (url, init) => {
    assert.equal(url.href, "https://openrouter.ai/api/v1/chat/completions");
    const b = JSON.parse(String(init.body));
    assert.equal(b.model, flash);
    assert.equal(b.temperature, 0);
    assert.equal(b.reasoning.effort, "none");
    assert.equal(b.response_format.type, "json_schema");
    assert.equal(b.response_format.json_schema.strict, true);
    assert.equal(
      b.response_format.json_schema.schema.additionalProperties,
      false,
    );
    assert.equal(b.max_tokens, 208);
    assert.ok(!JSON.stringify(b).includes("private"));
    return response({ ratings: [rating] });
  });
  const run = (title: string) =>
    engine.run("classify-quest", { ...work, title, name: "private" }, signal);
  const first = await run(work.title);
  assert.deepEqual(first, await run("Прочесть книгу"));
  assert.deepEqual(first, await run(work.title));
  await engine.run("progress", { total: 5, completed: 5 }, signal);
  const m = metrics(engine.store);
  assert.equal(m.totals.calls, 1);
  assert.equal(m.totals.cached, 12);
  assert.equal(m.indicators.withoutLLM, 0.75);
  assert.equal(m.indicators.ratingHitRate, 2 / 3);
  assert.equal(m.indicators.actualUSDPer1000, 0.0025);
  assert.equal(m.indicators.validResponseRate, 1);
  assert.equal(m.counts.semantic, 1);
  assert.equal(m.counts["source-code"], 1);
  const other = new Engine(engine.store, engine.gateway, undefined, "another");
  await other.run(
    "classify-quest",
    { ...work, title: "Прочесть книгу" },
    signal,
  );
  assert.equal(engine.store.spend().requests, 2);
  engine.store.db.close();
});
test("Strict plans keep ratings inline and merge concurrent generations", async () => {
  for (const sessions of [1, 6, 16]) {
    const engine = setup(async (_, init) => {
      const b = JSON.parse(String(init.body));
      assert.ok(b.temperature > 0);
      assert.deepEqual(JSON.parse(b.messages[1].content).days, [1, 4]);
      assert.equal(b.response_format.json_schema.name, registry.plan.id);
      return response({
        tasks: Array.from({ length: sessions }, (_, i) => ({
          ...work,
          title: "Step " + i,
          description: "Write a page",
          skill: "Writing",
          stage: "Draft",
          activity: "Write",
          rating,
        })),
      });
    });
    const run = () => engine.run("plan", { ...brief, sessions }, signal);
    const [a, b] = await Promise.all([run(), run()]);
    assert.deepEqual(a, b);
    assert.ok(Array.isArray(a) && a.length === sessions);
    assert.equal(engine.store.spend().requests, 1);
    engine.store.db.close();
  }
});
test("Reject unwrapped outputs, invalid weights and model-assigned XP", async () => {
  for (const value of [
    [rating],
    { ratings: [{ ...rating, baseXP: 1000 }] },
    { ratings: [{ ...rating, weights: [0, 0, 0, 0, 0] }] },
  ]) {
    const e = setup(async () => response(value));
    await assert.rejects(e.run("classify-quest", work, signal), /ratings/);
    assert.equal(metrics(e.store).entries, 0);
    assert.equal(metrics(e.store).indicators.validResponseRate, 0);
    e.store.db.close();
  }
});
test("Templates require the entire matching goal and decline personal constraints", async () => {
  const e = setup(async () => response({ steps: ["Personalized"] }));
  const title = "Повторить 10 английских слов";
  const input = { ...brief, title, goal: title };
  assert.deepEqual(await e.run("questions", input, signal), { questions: [] });
  const plan = await e.run("plan", input, signal);
  assert.ok(Array.isArray(plan) && plan.length === 1 && plan[0].baseXP > 0);
  await e.run("decompose", { ...work, title }, signal);
  assert.equal(e.store.spend().requests, 0);
  await e.run(
    "decompose",
    { ...work, title, description: "Use flashcards" },
    signal,
  );
  assert.equal(e.store.spend().requests, 1);
  e.store.db.close();
});
test("Permanent provider errors stop immediately, transient failures retry once", async () => {
  for (const [status, reason] of [
    [401, "credentials"],
    [402, "budget"],
    [429, "provider-limit"],
    [503, "temporary"],
  ] as const) {
    const e = setup(async () => new Response(null, { status }), {
      AI_RETRIES: "1",
    });
    await assert.rejects(
      e.run("classify-quest", work, signal),
      new RegExp(reason),
    );
    const m = metrics(e.store);
    assert.equal(m.totals.calls, status < 429 ? 1 : 2);
    assert.equal(m.indicators.retryShare, status < 429 ? 0 : 0.5);
    assert.equal(m.indicators.actualUSDPerOperation, null);
    e.store.db.close();
  }
});
test("OpenRouter credentials never go to another endpoint and disabled budgets stay closed", async () => {
  assert.equal(
    config({ ...env, AI_BASE_URL: "https://example.com" }).apiKey,
    "",
  );
  const e = setup(async () => assert.fail("Unexpected call"), {
    AI_TOTAL_USD: "0",
  });
  await assert.rejects(e.run("classify-quest", work, signal), /budget/);
  e.store.db.close();
});
