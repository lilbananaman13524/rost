import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { config } from "../../server/engine/config.ts";
import { Store } from "../../server/engine/store.ts";
import { Gateway } from "../../server/engine/gateway.ts";
import { Engine } from "../../server/engine/orchestrator.ts";
const rows = readFileSync("docs/ai/dataset.jsonl", "utf8")
  .trim()
  .split(/\r?\n/)
  .map((line) => JSON.parse(line));
const titles: string[] = rows.map((row) => row.titles[0]);
titles.push(
  ...titles.slice(0, 10),
  "Прочесть книгу",
  "Прочитать книгу",
  "Сделать разминку",
  "Выполнить разминку",
);
const runs = [];
for (let i = 0; i < 5; i++) {
  const store = new Store(
    config({
      OPENROUTER_API_KEY: "offline-only",
      AI_MODEL: "openrouter/free",
      AI_RPM: "100",
    }),
  );
  let calls = 0,
    bytes = 0;
  const engine = new Engine(
    store,
    new Gateway(store.cfg, store, async (_, options) => {
      calls++;
      const { messages } = JSON.parse(String(options.body));
      bytes += Buffer.byteLength(JSON.stringify(messages));
      const ratings = JSON.parse(messages[1].content).map(
        ({ title }: { title: string }) => ({
          weights: [0, 0, 100, 0, 0],
          scale: 1,
          difficulty: 1,
          preliminary:
            rows.find((row) => row.titles[0] === title)?.preliminary ?? false,
        }),
      );
      return Response.json({
        choices: [{ message: { content: JSON.stringify({ ratings }) } }],
      });
    }),
  );
  const start = performance.now();
  for (const title of titles) {
    const result = await engine.run(
      "classify-quest",
      { title, target: 1, unit: "раз" },
      AbortSignal.timeout(5000),
    );
    assert.ok("baseXP" in result && Number.isFinite(result.baseXP));
  }
  runs.push({
    operations: titles.length,
    calls,
    bytes,
    ms: Math.round(performance.now() - start),
  });
  store.db.close();
}
console.log(runs);
