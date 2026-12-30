import { readFileSync } from "node:fs";
import { z } from "zod";
import { strictRating, normalize } from "../../server/engine/skills.ts";
const group = strictRating.extend({
  group: z.int().positive(),
  set: z.enum(["dev", "holdout"]),
  topic: z.string(),
  reviewed: z.boolean(),
  titles: z.array(z.string()).min(1),
});
export const rows = readFileSync("docs/ai/dataset.jsonl", "utf8")
  .trim()
  .split(/\r?\n/)
  .flatMap((line) => {
    const {
      titles,
      group: id,
      set,
      topic,
      reviewed,
      ...gold
    } = group.parse(JSON.parse(line));
    return titles.map((title, i) => ({
      id: id + "-" + i,
      group: id,
      set,
      topic,
      reviewed,
      gold,
      work: normalize({ title, target: 1, unit: "раз" }),
    }));
  });
if (
  new Set(rows.map((r) => r.id)).size !== rows.length ||
  new Set(rows.map((r) => r.work.title)).size !== rows.length
)
  throw Error("Duplicate evaluation rows");
export const mean = (values: number[]) =>
  values.length ? values.reduce((a, b) => a + b) / values.length : null;
export const percentile = (list: number[], p: number) =>
  [...list].sort((a, b) => a - b)[Math.ceil(list.length * p) - 1] ?? null;
