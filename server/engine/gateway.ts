import { z } from "zod";
import { setTimeout as delay } from "node:timers/promises";
import { trace, source } from "./trace.ts";
import { registry } from "./registry.ts";
import { flash, type Config, type Operation } from "./config.ts";

export type Attempt = {
  op: Operation;
  model: string;
  reserve: number;
  priced: boolean;
};
export type Usage = {
  input: number | null;
  output: number | null;
  cached: number | null;
  cost: number;
  kind: "actual" | "estimated" | "reserved" | "unknown";
  status: string;
  ms: number;
};
export interface Ledger {
  reserve(a: Attempt): number;
  finish(id: number, u: Usage): void;
}
export type Transport = (url: URL, options: RequestInit) => Promise<Response>;
export type Job<T> = {
  op: Operation;
  field: string;
  prompt: string;
  input: unknown;
  parse: (data: unknown) => T;
  timeout: number;
  maxOutput?: number;
};
const count = z.int().nonnegative();
const usageSchema = z.object({
  prompt_tokens: count.optional(),
  completion_tokens: count.optional(),
  cost: z.number().nonnegative().optional(),
  prompt_tokens_details: z
    .object({ cached_tokens: count.optional() })
    .nullish(),
});
export function messages(prompt: string, input: unknown) {
  return [
    { role: "system", content: prompt },
    {
      role: "user",
      content: JSON.stringify(input, (_, value) =>
        typeof value === "string"
          ? value
              .replace(
                /[\w.+-]{1,64}@[\w.-]{1,190}\.[a-z]{2,24}\b/gi,
                "[email]",
              )
              .replace(/\+\d(?:[ ()-]?\d){9,14}\b/g, "[phone]")
              .replace(/\bsk-(?:or-v1-)?[\w-]{16,}/g, "[secret]")
          : value,
      ),
    },
  ];
}
export function responseFormat(op: Operation, strict: boolean) {
  const spec = registry[op];
  return strict
    ? {
        type: "json_schema",
        json_schema: { name: spec.id, strict: true, schema: spec.schema },
      }
    : { type: "json_object" };
}
export const inputBound = (prompt: string, input: unknown) =>
  Buffer.byteLength(JSON.stringify(messages(prompt, input))) + 64;
export const charge = (
  prices: [number, number],
  input: number,
  output: number,
) => Math.ceil((input * prices[0] + output * prices[1]) * 1000);
async function read(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) throw Error("json");
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((total += value.length) > 512000) {
      await reader.cancel();
      throw Error("json");
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw Error("json");
  }
}
export class Gateway {
  constructor(
    readonly cfg: Config,
    readonly ledger: Ledger,
    readonly transport: Transport = fetch,
  ) {}
  async ask<T>(job: Job<T>, connection: AbortSignal): Promise<T> {
    const { cfg } = this;
    const settings = cfg.modelFor(job.op);
    if (!settings.enabled || !cfg.url) throw Error("disabled");
    const spec = registry[job.op];
    const signal = AbortSignal.any([
      connection,
      AbortSignal.timeout(Math.min(settings.timeout, job.timeout)),
    ]);
    const models = Array<string>(cfg.retries + 1).fill(settings.model);
    if (settings.fallback) models.push(settings.fallback);
    for (const [index, model] of models.entries()) {
      signal.throwIfAborted();
      const freeRouter =
        cfg.provider === "openrouter" && model === "openrouter/free";
      const freeScore = freeRouter && job.op === "score";
      // Free routing may select a model that counts reasoning toward the output cap.
      const max_tokens = freeScore
        ? settings.output
        : Math.min(settings.output, job.maxOutput ?? settings.output);
      const rate: [number, number] | undefined = freeRouter
        ? [0, 0]
        : Object.hasOwn(cfg.prices, model)
          ? cfg.prices[model]
          : undefined;
      if (
        !rate &&
        (model !== settings.model || cfg.limits.some(Number.isFinite))
      )
        throw Error("budget");
      const strict =
        cfg.provider === "openrouter" &&
        settings.json &&
        (settings.structured === "1" ||
          (settings.structured === "auto" && model === flash));
      const format = responseFormat(job.op, strict);
      const bound =
        inputBound(job.prompt, job.input) +
        (strict ? Buffer.byteLength(JSON.stringify(format)) : 0);
      if (bound > settings.input) throw Error("size");
      const noReasoning =
        settings.reasoningOff === "1" ||
        (settings.reasoningOff === "auto" && model === flash);
      const reserve = rate ? charge(rate, bound, max_tokens) : 0;
      const id = this.ledger.reserve({
        op: job.op,
        model,
        reserve,
        priced: !!rate,
      });
      source("llm");
      const current = trace.getStore();
      if (index && current) current.retries++;
      const start = performance.now();
      let retry = 0;
      const u: Usage = {
        input: null,
        output: null,
        cached: null,
        cost: reserve,
        kind: rate ? "reserved" : "unknown",
        status: "provider",
        ms: 0,
      };
      try {
        const response = await this.transport(cfg.url, {
          method: "POST",
          redirect: "error",
          signal,
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + cfg.apiKey,
          },
          body: JSON.stringify({
            model,
            temperature: settings.temperature,
            max_tokens,
            messages: messages(job.prompt, job.input),
            ...(settings.json && { response_format: format }),
            ...((noReasoning || freeScore) &&
              cfg.provider === "openrouter" && {
                reasoning: { effort: "none" },
              }),
            ...(noReasoning &&
              cfg.provider === "deepseek" && {
                thinking: { type: "disabled" },
              }),
            ...(cfg.provider === "openrouter" &&
              rate && {
                provider: {
                  require_parameters: true,
                  max_price: {
                    prompt: rate[0],
                    completion: rate[1],
                    request: 0,
                  },
                },
              }),
          }),
        });
        if (!response.ok) {
          await response.body?.cancel();
          if ([401, 403].includes(response.status)) throw Error("credentials");
          if (response.status === 402) throw Error("budget");
          if (response.status === 429) {
            const header = response.headers.get("retry-after");
            if (header)
              retry = /^\d+$/.test(header)
                ? Number(header) * 1000
                : Date.parse(header) - Date.now();
            throw Error("limit");
          }
          throw Error(
            response.status >= 500 || response.status === 408
              ? "temporary"
              : "rejected",
          );
        }
        const data = await read(response);
        signal.throwIfAborted();
        const usage = usageSchema.safeParse(data?.usage).data;
        u.input = usage?.prompt_tokens ?? null;
        u.output = usage?.completion_tokens ?? null;
        u.cached = usage?.prompt_tokens_details?.cached_tokens ?? null;
        if (usage?.cost != null && cfg.provider === "openrouter") {
          u.cost = Math.round(usage.cost * 1e9);
          u.kind = "actual";
        } else if (rate && u.input !== null && u.output !== null) {
          u.cost = charge(rate, u.input, u.output);
          u.kind = "estimated";
        }
        const choice = data?.choices?.[0];
        if (choice?.finish_reason === "length") throw Error("truncated");
        if (
          typeof choice?.message?.content !== "string" ||
          (choice.finish_reason && choice.finish_reason !== "stop")
        )
          throw Error("json");
        let result: unknown;
        try {
          result = JSON.parse(
            choice.message.content
              .trim()
              .replace(/^```(?:json)?\s*|\s*```$/gi, ""),
          );
        } catch {
          throw Error("json");
        }
        if (JSON.stringify(result).includes(cfg.apiKey))
          throw Error("rejected");
        let value: T;
        try {
          value = job.parse(strict ? spec.output.parse(result) : result);
        } catch {
          throw Error("validation");
        }
        u.status = "ok";
        return value;
      } catch (err) {
        if (signal.aborted) {
          u.status = connection.aborted ? "cancelled" : "timeout";
          throw new DOMException(
            job.field,
            connection.aborted ? "AbortError" : "TimeoutError",
          );
        }
        const code = err instanceof Error ? err.message : "provider";
        u.status = [
          "credentials",
          "budget",
          "limit",
          "temporary",
          "truncated",
          "validation",
          "json",
          "rejected",
        ].includes(code)
          ? code
          : "provider";
        if (["json", "validation"].includes(u.status)) throw Error(job.field);
        if (
          index + 1 >= models.length ||
          !["temporary", "provider", "limit"].includes(u.status) ||
          !Number.isFinite(retry) ||
          retry > 3000
        )
          throw Error(u.status === "limit" ? "provider-limit" : u.status);
      } finally {
        u.ms = Math.round(performance.now() - start);
        this.ledger.finish(id, u);
      }
      try {
        await delay(Math.max(150 * 2 ** index, retry), undefined, { signal });
      } catch {
        throw new DOMException(
          job.field,
          connection.aborted ? "AbortError" : "TimeoutError",
        );
      }
    }
    throw Error("provider");
  }
}
