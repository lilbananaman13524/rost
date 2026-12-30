import { z } from "zod";
import { requests, stageTimeoutMs } from "../../src/aiContract.ts";
import { amount } from "../../src/xp.ts";
import { Cache, type Shadow } from "./cache.ts";
import { Gateway } from "./gateway.ts";
import {
  checkScope,
  normalize,
  proposed,
  parseQuestions,
  strictRating,
  unpack,
  type Rating,
  type Work,
} from "./skills.ts";
import type { Store } from "./store.ts";
import { breakdown, studyPlan } from "./templates.ts";
import { registry, context } from "./registry.ts";
import { trace, source, type Trace } from "./trace.ts";
export type Action = keyof typeof requests;
export class Engine {
  readonly cache: Cache;
  private readonly running = new Map<string, ReturnType<Engine["dispatch"]>>();
  private readonly inflight = new Map<string, Promise<Rating>>();
  constructor(
    readonly store: Store,
    readonly gateway = new Gateway(store.cfg, store),
    readonly shadow?: Shadow,
    owner = "",
  ) {
    this.cache = new Cache(store, owner);
  }
  async evaluate(raw: unknown[], signal: AbortSignal, single = false) {
    if (!this.store.cfg.modelFor("score").enabled) throw Error("disabled");
    const items = raw.map(normalize);
    const ids = items.map((w) => this.cache.id(w));
    const missing = new Map<string, Work>(),
      found = new Map<string, Promise<Rating>>();
    ids.forEach((id, i) => {
      const exact = this.cache.read(id);
      const hit = exact ?? this.cache.equivalent(items[i]);
      const pending = found.get(id) ?? this.inflight.get(id);
      if (hit) {
        found.set(id, Promise.resolve(hit));
        source(exact ? "cache" : "semantic");
        this.store.event(exact ? "exact" : "semantic");
      } else if (pending) {
        source("joined");
        found.set(id, pending);
        this.store.event("joined");
      } else if (missing.has(id)) this.store.event("joined");
      else missing.set(id, items[i]);
    });
    if (missing.size) {
      this.store.event("lookup-miss", missing.size);
      const batch = [...missing.values()];
      const promise = this.score([...missing.keys()], batch, signal, single);
      [...missing.keys()].forEach((id, i) => {
        const value = promise
          .then((values) => values[i])
          .finally(() => this.inflight.delete(id));
        this.inflight.set(id, value);
        found.set(id, value);
      });
    }
    return Promise.all(ids.map((id) => found.get(id)!));
  }
  private async score(
    ids: string[],
    items: Work[],
    signal: AbortSignal,
    single: boolean,
  ) {
    const candidates = await Promise.all(
      items.map(async (w, i) => {
        try {
          return await this.shadow?.lookup(w, ids[i]);
        } catch {
          this.store.event("embedding-error");
          return undefined;
        }
      }),
    );
    const ratings = await this.gateway.ask(
      {
        op: "score",
        field: "ratings",
        prompt: registry.score.prompt,
        input: items,
        timeout: single ? stageTimeoutMs.single : stageTimeoutMs.ratings,
        maxOutput: items.length * 144 + 64,
        parse: (v) =>
          unpack("ratings", z.array(strictRating).length(items.length), v).map(
            (value, i) => checkScope(items[i], value),
          ),
      },
      signal,
    );
    ratings.forEach((v, i) => {
      const candidate = candidates[i];
      if (candidate) {
        this.store.event("shadow");
        if (candidate.match)
          this.store.event(
            JSON.stringify(v) === JSON.stringify(candidate.match)
              ? "match"
              : "mismatch",
          );
      }
      if (candidate?.match)
        this.store.event(
          "shadow-xp-error",
          Math.abs(amount(v, 1) - amount(candidate.match, 1)),
        );
      this.cache.write(ids[i], v, candidate, items[i]);
    });
    this.store.event("external", items.length);
    return ratings;
  }
  async run(action: Action, raw: unknown, signal: AbortSignal) {
    const start = performance.now();
    const info: Trace = { source: "code", retries: 0 };
    try {
      const result = await trace.run(info, async () => {
        const input = requests[action].parse(raw);
        if (
          action === "feedback" ||
          action === "classify-quest" ||
          action === "score-batch"
        )
          return this.dispatch(action, input, signal);
        const key = this.store.key(JSON.stringify([action, input]));
        const existing = this.running.get(key);
        if (existing) {
          source("joined");
          return existing;
        }
        const pending = this.dispatch(action, input, signal);
        this.running.set(key, pending);
        try {
          return await pending;
        } finally {
          this.running.delete(key);
        }
      });
      this.store.event("ok", 1, performance.now() - start, action);
      return result;
    } catch (error) {
      this.store.event("failed", 1, performance.now() - start, action);
      throw error;
    } finally {
      if (action !== "feedback") {
        this.store.event(
          "source-" + info.source,
          1,
          performance.now() - start,
          action,
        );
        if (info.retries) this.store.event("retry", info.retries, 0, action);
      }
    }
  }
  private async dispatch(action: Action, raw: unknown, signal: AbortSignal) {
    if (action === "feedback") {
      this.store.event(requests.feedback.parse(raw).vote);
      return { saved: true };
    }
    if (action === "classify-quest" || action === "score-batch") {
      const ratings = await this.evaluate(
        action === "score-batch" ? requests[action].parse(raw) : [raw],
        signal,
        action === "classify-quest",
      );
      const values = ratings.map((r) => ({ ...r, baseXP: amount(r, 1) }));
      return action === "score-batch" ? values : values[0];
    }
    if (action === "decompose") {
      const template = breakdown(normalize(raw));
      if (template) {
        source("semantic");
        return registry.decompose.output.parse(template);
      }
    }
    if (action === "progress") {
      const { completed, total } = requests.progress.parse(raw);
      if (completed === total)
        return {
          summary: `Выполнено ${total} из ${total}`,
          next: "Подведите итоги и отдохните.",
        };
    }
    if (
      action === "classify" ||
      action === "progress" ||
      action === "decompose"
    )
      return this.gateway.ask(
        {
          op: action,
          input: context(action, raw),
          field: action,
          prompt: registry[action].prompt,
          timeout: stageTimeoutMs.single,
          parse: (v) => registry[action].output.parse(v),
        },
        signal,
      );
    const input = requests[action].parse(raw);
    if (
      (input.end && input.end < input.start) ||
      new Set(input.days).size !== input.days.length
    )
      throw Error("input");
    const template = action === "revise-plan" ? undefined : studyPlan(input);
    if (template) source("semantic");
    if (action === "questions") {
      if (template) return { questions: [] };
      const questions = await this.gateway.ask(
        {
          op: "questions",
          field: "questions",
          prompt: registry.questions.prompt,
          input: context("questions", input),
          parse: parseQuestions,
          timeout: stageTimeoutMs.questions,
        },
        signal,
      );
      return { questions };
    }
    const previous =
      action === "revise-plan"
        ? requests["revise-plan"].parse(raw).tasks
        : undefined;
    const op = previous ? "revise" : "plan";
    const schema = previous
      ? z.array(proposed).length(previous.length)
      : z.array(proposed).min(1).max(input.sessions);
    const tasks = template
      ? registry.plan.output.parse(template).tasks
      : await this.gateway.ask(
          {
            op,
            field: "tasks",
            input: context(op, input),
            prompt: registry[op].prompt,
            maxOutput: 160 + 360 * (previous?.length ?? input.sessions),
            timeout: stageTimeoutMs.tasks,
            parse: (v) => {
              const tasks = unpack("tasks", schema, v);
              for (const task of tasks)
                if (task.rating) checkScope(normalize(task), task.rating);
              return tasks;
            },
          },
          signal,
        );
    const missing: Work[] = [];
    const ratings = tasks.map((task) => {
      const work = normalize(task),
        cached = this.cache.read(this.cache.id(work));
      if (cached) {
        this.store.event("plan-exact");
        return cached;
      }
      if (task.rating) {
        checkScope(work, task.rating);
        this.store.event("inline");
        return task.rating;
      }
      missing.push(work);
    });
    const batch = missing.length ? await this.evaluate(missing, signal) : [];
    return tasks.map(({ rating, ...task }, i) => {
      const value = ratings[i] ?? batch.shift()!;
      return {
        ...task,
        stage: previous?.[i].stage ?? task.stage,
        ...value,
        baseXP: amount(value, 1),
      };
    });
  }
}
