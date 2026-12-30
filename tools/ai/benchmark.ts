import { amount } from "../../src/xp.ts";
import { z } from "zod";
import { loadEnv } from "vite";
import { setTimeout as delay } from "node:timers/promises";
import { config, revision, flash } from "../../server/engine/config.ts";
import { openStore } from "../../server/engine/store.ts";
import {
  charge,
  responseFormat,
  inputBound,
  Gateway,
  type Transport,
  type Usage,
} from "../../server/engine/gateway.ts";
import {
  checkScope,
  skills,
  strictRating,
  unpack,
  type Rating,
} from "../../server/engine/skills.ts";
import { rows, mean, percentile } from "./dataset.ts";
const candidates: Record<string, [number, number]> = {
  [flash]: [0.1, 0.6],
  "openai/gpt-oss-20b": [0.03, 0.13],
  "z-ai/glm-4.7-flash": [0.0605, 0.4],
};
const mode = z
  .enum(["mock", "estimate", "live"])
  .parse(process.argv[2] || "mock");
const split = z.enum(["dev", "holdout"]).parse(process.argv[3] || "dev");
const env = loadEnv("development", process.cwd(), "AI_BENCH_");
const repeats = z.coerce
  .number()
  .int()
  .min(2)
  .max(5)
  .parse(env.AI_BENCH_REPEATS || 2);
const prices = env.AI_BENCH_PRICES
  ? config({ AI_PRICES: env.AI_BENCH_PRICES }).prices
  : candidates;
const models = mode === "mock" ? ["mock"] : Object.keys(prices);
const cases = rows.filter((row) => row.set === split);
const prompt = skills.score;
const batchSize = z.coerce
  .number()
  .int()
  .min(1)
  .max(16)
  .parse(process.argv[4] ?? 1);
const groups = Array.from(
  { length: Math.ceil(cases.length / batchSize) },
  (_, i) => cases.slice(i * batchSize, (i + 1) * batchSize),
);
const maxOutput = (n: number) => Math.min(2304, 144 * n + 64);
const budget = models.map((model) => ({
  model,
  requests: groups.length * repeats,
  ceilingUSD:
    mode === "mock"
      ? 0
      : (groups.reduce(
          (sum, r) =>
            sum +
            charge(
              prices[model],
              inputBound(
                prompt,
                r.map((x) => x.work),
              ) +
                (model === flash
                  ? Buffer.byteLength(
                      JSON.stringify(responseFormat("score", true)),
                    )
                  : 0),
              maxOutput(r.length),
            ),
          0,
        ) *
          repeats) /
        1e9,
}));
const ceiling = budget.reduce((sum, m) => sum + m.ceilingUSD, 0);
console.log(
  JSON.stringify(
    {
      mode,
      split,
      revision,
      repeats,
      batchSize,
      budget,
      ceiling,
      unreviewed: cases.filter((c) => !c.reviewed).length,
    },
    null,
    2,
  ),
);
if (mode === "estimate") process.exit(0);
if (mode === "live") {
  const allowed = z.coerce.number().positive().parse(env.AI_BENCH_APPROVED_USD);
  if (!env.AI_BENCH_KEY || allowed < ceiling || cases.some((c) => !c.reviewed))
    throw Error("Check benchmark key, reviewed labels and approved budget");
  const catalog = await (
    await fetch("https://openrouter.ai/api/v1/models", {
      signal: AbortSignal.timeout(15000),
    })
  ).json();
  for (const model of models) {
    const entry = catalog.data.find((v: { id: string }) => v.id === model);
    if (
      !entry ||
      !["temperature", "max_tokens", "response_format"].every((k) =>
        entry.supported_parameters.includes(k),
      ) ||
      entry.pricing.prompt * 1e6 > prices[model][0] + 1e-8 ||
      entry.pricing.completion * 1e6 > prices[model][1] + 1e-8
    )
      throw Error("Recheck model availability, parameters or price: " + model);
  }
}
const mock: Transport = async (_, options) => {
  const batch = JSON.parse(
    JSON.parse(String(options.body)).messages[1].content,
  );
  const title = batch[0].title;
  const category = [
    /гуля|бег|беж|размин/i,
    /рисо|эскиз|портрет/i,
    /реш|код|проект/i,
    /чит|учеб/i,
    /друг|звон/i,
  ].findIndex((re) => re.test(title));
  return Response.json({
    choices: [
      {
        message: {
          content: JSON.stringify({
            ratings: batch.map(() => ({
              scale: 1,
              difficulty: 1,
              preliminary: category < 0,
              weights: [0, 1, 2, 3, 4].map((i) =>
                i === (category < 0 ? 2 : category) ? 100 : 0,
              ),
            })),
          }),
        },
      },
    ],
  });
};
const dominant = (r: Rating) => r.weights.indexOf(Math.max(...r.weights));
const database = "benchmark-" + Date.now();
for (const model of models) {
  const cfg = config({
    AI_MODEL: model,
    OPENROUTER_API_KEY: mode === "mock" ? "offline-test" : env.AI_BENCH_KEY,
    AI_TOTAL_USD: mode === "mock" ? "1" : env.AI_BENCH_APPROVED_USD,
    AI_PRICES: JSON.stringify(mode === "mock" ? { mock: [1, 1] } : prices),
    AI_DAY_REQUESTS: String(cases.length * repeats * models.length + 1),
    AI_RPM: "60",
  });
  const store = openStore(cfg, mode === "mock", database);
  const usage: Usage[] = [],
    predictions: { gold: Rating; value: Rating }[] = [],
    stable: number[] = [];
  const gateway = new Gateway(
    cfg,
    {
      reserve: (a) => (mode === "mock" ? 0 : store.reserve(a)),
      finish: (id, u) => {
        usage.push(u);
        if (mode !== "mock") store.finish(id, u);
      },
    },
    mode === "mock" ? mock : fetch,
  );
  const ranges: number[][] = [[], [], []];
  for (const group of groups) {
    const repeated: Rating[][] = group.map(() => []);
    for (let i = 0; i < repeats; i++) {
      if (mode === "live") await delay(1050);
      try {
        const value = await gateway.ask(
          {
            op: "score",
            field: "ratings",
            prompt,
            input: group.map((r) => r.work),
            timeout: 45000,
            maxOutput: maxOutput(group.length),
            parse: (v) =>
              unpack(
                "ratings",
                z.array(strictRating).length(group.length),
                v,
              ).map((value, i) => checkScope(group[i].work, value)),
          },
          new AbortController().signal,
        );
        value.forEach((v, i) => {
          predictions.push({ gold: group[i].gold, value: v });
          repeated[i].push(v);
        });
      } catch (e) {
        if (
          !(e instanceof Error) ||
          (e.name !== "TimeoutError" &&
            ![
              "ratings",
              "temporary",
              "provider",
              "provider-limit",
              "truncated",
            ].includes(e.message))
        )
          throw e;
      }
    }
    for (const samples of repeated)
      if (samples.length === repeats) {
        [
          samples.map((v) => v.scale),
          samples.map((v) => v.difficulty),
          samples.map((v) => amount(v, 1)),
        ].forEach((a, i) => ranges[i].push(Math.max(...a) - Math.min(...a)));
        stable.push(
          Number(
            samples.every(
              (v) => JSON.stringify(v) === JSON.stringify(samples[0]),
            ),
          ),
        );
      }
  }
  const times = usage.map((u) => u.ms);
  const f1 = [0, 1, 2, 3, 4].flatMap((label) => {
    const pos = predictions.filter((x) => dominant(x.gold) === label),
      pred = predictions.filter((x) => dominant(x.value) === label);
    return pos.length + pred.length
      ? [
          (2 * pos.filter((x) => dominant(x.value) === label).length) /
            (pos.length + pred.length),
        ]
      : [];
  });
  const tokens = (key: "input" | "output" | "cached") =>
    usage.every((u) => u[key] != null)
      ? usage.reduce((a, u) => a + u[key]!, 0)
      : null;
  const report = {
    revision,
    model,
    split,
    mode,
    valid: predictions.length,
    validRate: predictions.length / (cases.length * repeats),
    batchSize,
    meanRangeScaleDifficultyXP: ranges.map(mean),
    scaleMAE: mean(
      predictions.map((x) => Math.abs(x.gold.scale - x.value.scale)),
    ),
    requests: usage.length,
    difficultyMAE: mean(
      predictions.map((x) => Math.abs(x.gold.difficulty - x.value.difficulty)),
    ),
    macroF1: mean(f1),
    weightsMAE: mean(
      predictions.flatMap((x) =>
        x.gold.weights.map((w, i) => Math.abs(w - x.value.weights[i])),
      ),
    ),
    stability: mean(stable),
    jsonRate: mean(
      usage.map((u) => Number(["ok", "validation"].includes(u.status))),
    ),
    validationErrorRate: mean(
      usage.map((u) => Number(u.status === "validation")),
    ),
    meanMs: mean(times),
    p50: percentile(times, 0.5),
    p95: percentile(times, 0.95),
    input: tokens("input"),
    output: tokens("output"),
    cached: tokens("cached"),
    usdPer1000:
      mode === "mock" || usage.some((u) => u.kind === "reserved")
        ? null
        : predictions.length
          ? usage.reduce((sum, u) => sum + u.cost, 0) / 1e6 / predictions.length
          : null,
    costSources: mode === "mock" ? [] : [...new Set(usage.map((u) => u.kind))],
  };
  console.log(JSON.stringify(report, null, 2));
  store.report("benchmark", report);
  store.db.close();
}
