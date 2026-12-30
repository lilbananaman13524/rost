import { resolve, sep } from "node:path";
import { revision } from "./config.ts";
import type { Store } from "./store.ts";
import { strictRating, type Work } from "./skills.ts";
import type { Candidate, Shadow } from "./cache.ts";
export const repo = "Xenova/multilingual-e5-small";
export const commit = "761b726dd34fb83930e26aab4e9ac3899aa1fa78";
export const encoder = repo + "@" + commit + ":q8:mean:query:1";
async function load() {
  const name = "@huggingface/transformers";
  const { pipeline, env } = await import(name);
  env.allowRemoteModels = false;
  env.localModelPath = resolve(".rost-private", "models") + sep;
  return pipeline("feature-extraction", repo, {
    dtype: "q8",
    device: "cpu",
    local_files_only: true,
    session_options: { intraOpNumThreads: 2, interOpNumThreads: 1 },
  });
}
let model: ReturnType<typeof load> | undefined;
export async function embed(work: Work): Promise<Float32Array> {
  const pipe = await (model ??= load());
  const text = [
    work.title,
    work.description,
    ...(work.steps ?? []).map((s) => s.title),
    work.target + " " + work.unit,
  ]
    .filter(Boolean)
    .join(" · ");
  const result = await pipe("query: " + text, {
    pooling: "mean",
    normalize: true,
  });
  const vector = new Float32Array(result.data);
  result.dispose?.();
  if (
    vector.length !== 384 ||
    Math.abs(Math.hypot(...vector) - 1) > 0.001 ||
    !vector.every(Number.isFinite)
  )
    throw Error("Invalid embedding");
  return vector;
}
export function cosine(a: Float32Array, b: Float32Array) {
  if (a.length !== b.length) return -1;
  let dot = 0,
    aa = 0,
    bb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    aa += a[i] * a[i];
    bb += b[i] * b[i];
  }
  const value = dot / Math.sqrt(aa * bb);
  return Number.isFinite(value) ? Math.min(1, Math.max(-1, value)) : -1;
}
export function nearest<T extends { vector: Float32Array }>(
  query: Float32Array,
  rows: T[],
  k: number,
) {
  return rows
    .map((row) => ({ row, score: cosine(query, row.vector) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}
// Only allow explicit lexical equivalences. Keep order, numbers, units, negatives and modifiers.
export function compatibleKey(work: Work) {
  const title = work.title
    .replace(/^Прочесть /u, "Прочитать ")
    .replace(/^Ежедневно /u, "Каждый день ")
    .replace(/^Выполнить /u, "Сделать ")
    .replace(/^Прогуляться /u, "Гулять ")
    .replace(/^Реализовать функцию /u, "Написать функцию ")
    .replace(/^Создать функцию /u, "Написать функцию ");
  return JSON.stringify({ ...work, title });
}
export class ShadowSearch implements Shadow {
  constructor(
    readonly store: Store,
    readonly encode = embed,
  ) {}
  async lookup(work: Work, id: string): Promise<Candidate | undefined> {
    const { cfg } = this.store;
    if (
      !cfg.cache ||
      !cfg.shadow ||
      parseInt(id.slice(0, 8), 16) % 100 >= cfg.sample
    )
      return;
    const signature = this.store.key(
      JSON.stringify([
        cfg.url?.href,
        cfg.modelFor("score").model,
        compatibleKey(work),
      ]),
    );
    const vector = await this.encode(work);
    const rows = this.store.db
      .prepare(
        "SELECT signature,vector,rating FROM cache WHERE encoder=? AND version=? AND expires>? AND id<>?",
      )
      .all(encoder, revision, Date.now(), id);
    const valid = rows.flatMap((row) =>
      row.vector instanceof Uint8Array &&
      row.vector.byteLength === vector.byteLength
        ? [
            {
              vector: new Float32Array(row.vector.slice().buffer),
              signature: row.signature,
              rating: row.rating,
            },
          ]
        : [],
    );
    const hit = nearest(vector, valid, cfg.topK).find(
      (x) => x.score >= cfg.threshold && x.row.signature === signature,
    );
    const match = hit
      ? strictRating.parse(JSON.parse(String(hit.row.rating)))
      : undefined;
    return { encoder, signature, vector, match };
  }
}
