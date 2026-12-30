import { Engine } from "./engine/orchestrator.ts";
import { normalize } from "./engine/skills.ts";
import { seal, unseal } from "../src/privacy.ts";
import { z } from "zod";

const day = 86400000;
export const limit = (value, fallback) =>
  z.coerce
    .number()
    .int()
    .min(0)
    .max(100000)
    .parse(value || fallback);

export class Access {
  queues = new Map();
  pending = new Map();
  constructor(store, env, gateway) {
    this.store = store;
    this.gateway = gateway;
    this.max = {
      score: limit(env.AI_USER_SCORES, 10),
      plan: limit(env.AI_USER_PLANS, 1),
    };
    this.key = Buffer.from(env.RESULT_KEY || "", "base64url");
    if (this.key.length !== 32) throw Error("Invalid result key");
    store.atomic(() => {
      store.db.exec(
        "DELETE FROM actions WHERE state='running'; UPDATE calls SET status='interrupted' WHERE status='pending'",
      );
    });
  }
  balance(owner, now = Date.now()) {
    const start = Math.floor(now / day) * day;
    const left = { ...this.max, reset: start + day };
    for (const row of this.store.db
      .prepare(
        "SELECT kind,sum(units) n FROM actions WHERE owner=? AND day=? AND (expires>? OR state='running') GROUP BY kind",
      )
      .all(owner, start, now))
      left[row.kind] = Math.max(0, left[row.kind] - row.n);
    return left;
  }
  async run(owner, id, action, input, signal) {
    if (!z.uuid().safeParse(id).success) throw Error("input");
    const key = this.store.key(JSON.stringify([owner, action, input]));
    const shared = action === "feedback" ? undefined : this.pending.get(key);
    const previous = this.queues.get(owner);
    const task = (async () => {
      if (previous) await previous.catch(() => undefined);
      signal.throwIfAborted();
      return this.execute(owner, id, action, input, signal, shared);
    })();
    this.queues.set(owner, task);
    if (!shared) this.pending.set(key, task);
    try {
      return await task;
    } finally {
      if (this.pending.get(key) === task) this.pending.delete(key);
      if (this.queues.get(owner) === task) this.queues.delete(owner);
    }
  }
  async execute(owner, id, action, input, signal, shared) {
    const { store } = this,
      db = store.db;
    const engine = new Engine(store, this.gateway, undefined, owner);
    if (action === "feedback") return engine.run(action, input, signal);
    const scores =
      action === "classify-quest"
        ? [input]
        : action === "score-batch"
          ? input
          : null;
    const kind = scores ? "score" : "plan";
    const questions = action === "questions";
    const now = Date.now();
    const fingerprint = store.key(JSON.stringify([action, input]));
    const context = store.key(JSON.stringify({ ...input, answers: [] }));
    if (questions && input.answers.length) throw Error("input");
    const tag = store.key(JSON.stringify([owner, id, action]));
    const prior = store.atomic(() => {
      const old = db
        .prepare("SELECT * FROM actions WHERE owner=? AND id=?")
        .get(owner, id);
      if (old && old.expires <= now) throw Error("expired");
      if (old?.fingerprint === fingerprint && old.result) return old.result;
      const left = this.balance(owner, now);
      const continued =
        old?.state === "waiting" &&
        action === "plan" &&
        old.fingerprint === context;
      if (
        old &&
        !continued &&
        !(questions && old.state === "waiting" && old.fingerprint === context)
      )
        throw Error("expired");
      if (old && questions) return old.result;
      const units = scores
        ? new Set(
            scores
              .map(normalize)
              .filter((x) => !engine.cache.equivalent(x))
              .map((x) => engine.cache.id(x))
              .filter((k) => !engine.cache.read(k)),
          ).size
        : 1;
      if (!continued && left[kind] < units) throw Error("quota");
      db.prepare(
        "INSERT OR REPLACE INTO actions VALUES(?,?,?,?,?,?,'running',?,NULL)",
      ).run(
        owner,
        id,
        left.reset - day,
        kind,
        units,
        questions ? context : fingerprint,
        now + 2 * day,
      );
    });
    if (prior) return unseal(this.key, tag, prior);
    try {
      const result = await (shared ?? engine.run(action, input, signal));
      if (shared) store.event("public-joined", 1, 0, action);
      const receipt = await seal(this.key, tag, result);
      db.prepare(
        "UPDATE actions SET state=?,expires=?,result=? WHERE owner=? AND id=?",
      ).run(
        questions ? "waiting" : "done",
        questions
          ? Math.min(now + 900000, this.balance(owner, now).reset)
          : now + 2 * day,
        receipt,
        owner,
        id,
      );
      return result;
    } catch (error) {
      db.prepare(
        "DELETE FROM actions WHERE owner=? AND id=? AND state='running'",
      ).run(owner, id);
      throw error;
    }
  }
}
