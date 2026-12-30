import { config, revision } from "../../server/engine/config.ts";
import {
  embed,
  nearest,
  compatibleKey,
  encoder,
} from "../../server/engine/semantic.ts";
import { openStore } from "../../server/engine/store.ts";
import { amount } from "../../src/xp.ts";
import { rows, mean, percentile } from "./dataset.ts";
import { loadEnv } from "vite";
const cfg = config(loadEnv("development", process.cwd(), "AI_"));
const store = openStore(cfg);
const before = process.memoryUsage().rss,
  times: number[] = [];
let peak = before;
for (const set of ["dev", "holdout"]) {
  const history: { row: (typeof rows)[number]; vector: Float32Array }[] = [];
  const errors: number[] = [],
    xp: number[] = [],
    difficulty: number[] = [],
    weights: number[] = [];
  let raw = 0,
    wrong = 0;
  for (const row of rows.filter((r) => r.set === set)) {
    const start = performance.now();
    const vector = await embed(row.work);
    times.push(performance.now() - start);
    peak = Math.max(peak, process.memoryUsage().rss);
    const top = nearest(vector, history, cfg.topK).filter(
      (x) => x.score >= cfg.threshold,
    );
    if (top.length) {
      raw++;
      wrong += Number(top[0].row.row.group !== row.group);
    }
    const hit = top.find(
      (c) => compatibleKey(c.row.row.work) === compatibleKey(row.work),
    )?.row.row;
    if (hit) {
      errors.push(Number(hit.group !== row.group));
      xp.push(Math.abs(amount(hit.gold, 1) - amount(row.gold, 1)));
      difficulty.push(Math.abs(hit.gold.difficulty - row.gold.difficulty));
      weights.push(
        ...row.gold.weights.map((w, i) => Math.abs(w - hit.gold.weights[i])),
      );
    }
    if (!row.gold.preliminary) history.push({ row, vector });
  }
  const n = rows.filter((r) => r.set === set).length;
  const report = {
    revision,
    encoder,
    set,
    n,
    threshold: cfg.threshold,
    k: cfg.topK,
    raw,
    wrong,
    hits: errors.length,
    hitRate: errors.length / n,
    precision: errors.length ? 1 - mean(errors)! : null,
    falseMatchRate: mean(errors),
    xpMAE: mean(xp),
    difficultyMAE: mean(difficulty),
    weightsMAE: mean(weights),
    actualSavedCalls: 0,
    potentialSavedCalls: errors.length,
  };
  console.log(JSON.stringify(report, null, 2));
  store.report("semantic", report);
}
const metrics = {
  coldMs: times[0],
  meanMs: mean(times.slice(1)),
  p50Ms: percentile(times.slice(1), 0.5),
  p95Ms: percentile(times.slice(1), 0.95),
  peakSampledMiB: peak / 2 ** 20,
  deltaMiB: (peak - before) / 2 ** 20,
};
console.log(JSON.stringify(metrics, null, 2));
store.report("cpu", metrics);
store.db.close();
