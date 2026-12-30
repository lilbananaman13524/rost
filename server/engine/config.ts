import { z } from "zod";
export const operations = [
  "score",
  "classify",
  "questions",
  "plan",
  "revise",
  "decompose",
  "progress",
] as const;
export type Operation = (typeof operations)[number];
export type Env = Record<string, string | undefined>;
export const versions = { prompt: "6", criteria: "3", schema: "3" };
export const revision = Object.values(versions).join(".");
export const flash = "deepseek/deepseek-v4.1-flash-1214";
export const profiles = {
  score: [0, 2304],
  classify: [0, 96],
  questions: [0.1, 512],
  plan: [0.35, 6000],
  revise: [0.2, 6000],
  decompose: [0.2, 960],
  progress: [0, 256],
} as const;
const price = z.number().positive().max(10000);
const rates = z.record(z.string(), z.tuple([price, price]));
export function config(env: Env) {
  const base = (env.AI_BASE_URL ?? "https://openrouter.ai/api/v1")
    .trim()
    .replace(/\/+$/, "");
  let url: URL | undefined;
  try {
    const u = new URL(base + "/chat/completions");
    if (
      !u.username &&
      !u.password &&
      !u.search &&
      !u.hash &&
      (u.protocol === "https:" ||
        (u.protocol === "http:" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)))
    )
      url = u;
  } catch {
    url = undefined;
  }
  const number = (key: string, def: number, max = 1e6, min = 0) =>
    env[key]?.trim()
      ? z.coerce.number().min(min).max(max).parse(env[key])
      : def;
  const integer = (key: string, def: number, max = 1e6, min = 1) =>
    z.int().parse(number(key, def, max, min));
  const provider =
    url?.hostname === "openrouter.ai"
      ? "openrouter"
      : url?.hostname === "api.deepseek.com"
        ? "deepseek"
        : "compatible";
  const prices = rates.parse(JSON.parse(env.AI_PRICES?.trim() || "{}"));
  const limits = [
    number("AI_TOTAL_USD", provider === "compatible" ? Infinity : 0),
    number("AI_DAY_USD", Infinity),
    number("AI_MONTH_USD", Infinity),
  ];
  const apiKey =
    (provider === "openrouter"
      ? env.OPENROUTER_API_KEY?.trim() ||
        (env.AI_MODEL === "openrouter/free"
          ? env.AI_API_KEY?.trim()
          : undefined)
      : env.AI_API_KEY?.trim()) || "";
  const modelFor = (op: Operation) => {
    const prefix = "AI_" + op.toUpperCase() + "_";
    const model =
      env[prefix + "MODEL"]?.trim() ||
      env.AI_MODEL?.trim() ||
      (provider === "openrouter" ? flash : "");
    const fallback =
      env[prefix + "FALLBACK"]?.trim() || env.AI_FALLBACK?.trim();
    const enabled = !!(
      model &&
      url &&
      apiKey &&
      env[prefix + "ENABLED"] !== "0" &&
      env.AI_ENABLED !== "0"
    );
    return {
      enabled,
      model,
      fallback: fallback === model ? undefined : fallback,
      input: integer(prefix + "INPUT", 24000, 128000),
      output: integer(prefix + "OUTPUT", profiles[op][1], 32768),
      temperature: number(prefix + "TEMPERATURE", profiles[op][0], 2),
      structured: env[prefix + "STRUCTURED"] || env.AI_STRUCTURED || "auto",
      timeout: integer(
        prefix + "TIMEOUT_MS",
        ["score", "plan", "revise"].includes(op) ? 90000 : 45000,
        90000,
      ),
      json:
        (env[prefix + "JSON"] ||
          env.AI_JSON ||
          (provider === "compatible" ? "0" : "1")) === "1",
      reasoningOff:
        env[prefix + "NO_REASONING"] || env.AI_NO_REASONING || "auto",
    };
  };
  const models = new Map(operations.map((op) => [op, modelFor(op)]));
  return {
    url,
    apiKey,
    provider,
    modelFor: (op: Operation) => models.get(op)!,
    prices,
    limits,
    providerDaily: integer(
      "PROVIDER_DAY_REQUESTS",
      env.PUBLIC_ORIGIN ? 50 : 1000000,
    ),
    providerRpm: integer("PROVIDER_RPM", env.PUBLIC_ORIGIN ? 20 : 1000000),
    dailyRequests: integer("AI_DAY_REQUESTS", 100),
    rpm: integer("AI_RPM", 20),
    parallel: integer("AI_PARALLEL", 4, 16),
    retries: integer("AI_RETRIES", 0, 2, 0),
    epoch: env.AI_CACHE_EPOCH || "1",
    cache: env.AI_CACHE !== "0",
    ttl: integer("AI_TTL_DAYS", 30, 180) * 86400000,
    shadow: env.AI_SHADOW === "1",
    threshold: number("AI_THRESHOLD", 0.95, 1),
    topK: integer("AI_TOP_K", 5, 32),
    sample: integer("AI_SHADOW_SAMPLE", 10, 100, 0),
    admin: env.AI_ADMIN_TOKEN?.trim() || "",
  };
}
export type Config = ReturnType<typeof config>;
