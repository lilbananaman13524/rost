import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHmac } from "node:crypto";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { revision, type Config } from "./config.ts";
import type { Ledger, Attempt, Usage } from "./gateway.ts";

const day = 86400000;
export function openStore(cfg: Config, memory = false, name = "ai") {
  if (!memory) mkdirSync(".rost-private", { recursive: true });
  return new Store(
    cfg,
    memory ? ":memory:" : resolve(".rost-private", name + ".sqlite"),
  );
}
export class Store implements Ledger {
  readonly db: DatabaseSync;
  private readonly secret: Uint8Array;
  constructor(
    readonly cfg: Config,
    path = ":memory:",
  ) {
    const db = (this.db = new DatabaseSync(path));
    db.exec(
      "PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON",
    );
    this.atomic(() => {
      const version = db.prepare("PRAGMA user_version").get()!.user_version;
      if (version === 0)
        db.exec(`
 CREATE TABLE secrets(id INTEGER PRIMARY KEY, key BLOB NOT NULL);
 CREATE TABLE cache(id TEXT PRIMARY KEY, version TEXT, expires INTEGER, rating TEXT, signature TEXT, vector BLOB, encoder TEXT);
 CREATE TABLE calls(id INTEGER PRIMARY KEY, at INTEGER, op TEXT, model TEXT, version TEXT, status TEXT, kind TEXT, cost INTEGER, input INTEGER, output INTEGER, cached INTEGER, ms INTEGER);
 CREATE INDEX calls_at ON calls(at);
 CREATE TABLE totals(id INTEGER PRIMARY KEY, spent INTEGER);
 INSERT INTO totals VALUES(1,0);
 CREATE TABLE events(at INTEGER, source TEXT, n INTEGER, version TEXT, ms INTEGER, op TEXT);
 CREATE INDEX events_at ON events(at);
 CREATE TABLE reports(at INTEGER, suite TEXT, result TEXT);
 PRAGMA user_version=1;`);
      if (version === 0 || version === 1)
        db.exec(`
CREATE TABLE sessions(id TEXT PRIMARY KEY, owner TEXT, admin INTEGER, expires INTEGER);
CREATE TABLE actions(owner TEXT, id TEXT, day INTEGER, kind TEXT, units INTEGER, fingerprint TEXT, state TEXT, expires INTEGER, result TEXT, PRIMARY KEY(owner,id));
CREATE INDEX personal ON actions(owner,day,kind);
PRAGMA user_version=2;`);
      else if (version !== 2) throw Error("Unsupported AI database");
      db.prepare("INSERT OR IGNORE INTO secrets VALUES(1,?)").run(
        randomBytes(32),
      );
    });
    this.secret = db.prepare("SELECT key FROM secrets").get()!
      .key as Uint8Array;
    this.clean();
  }
  atomic<T>(fn: () => T) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const value = fn();
      this.db.exec("COMMIT");
      return value;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  key(value: string) {
    return createHmac("sha256", this.secret).update(value).digest("hex");
  }
  clean() {
    const now = Date.now();
    this.db.prepare("DELETE FROM sessions WHERE expires<=?").run(now);
    this.db
      .prepare("DELETE FROM actions WHERE expires<=? AND state!='running'")
      .run(now);
    this.db
      .prepare("DELETE FROM cache WHERE expires<=? OR version<>?")
      .run(now, revision);
    for (const table of ["events", "calls", "reports"])
      this.db
        .prepare("DELETE FROM " + table + " WHERE at<?")
        .run(now - 90 * day);
    this.db
      .prepare(
        "UPDATE calls SET status='interrupted' WHERE status='pending' AND at<?",
      )
      .run(now - 180000);
  }
  event(source: string, n = 1, ms = 0, op = "score") {
    this.db
      .prepare("INSERT INTO events VALUES(?,?,?,?,?,?)")
      .run(Date.now(), source, n, revision, Math.round(ms), op);
  }
  spend(now = Date.now()) {
    const today = Math.floor(now / day) * day,
      date = new Date(today);
    const month = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1);
    const sums = this.db
      .prepare(
        `SELECT coalesce(sum(cost) FILTER(WHERE at>=?),0) daily,coalesce(sum(cost) FILTER(WHERE at>=?),0) monthly,
 coalesce(sum(cost) FILTER(WHERE at>=?),0) weekly,count(*) FILTER(WHERE at>=?) requests,count(*) FILTER(WHERE at>=?) rpm,count(*) FILTER(WHERE status='pending' AND at>=?) active FROM calls WHERE at>=?`,
      )
      .get(
        today,
        month,
        today - 6 * day,
        today,
        now - 60000,
        now - 180000,
        Math.min(month, today - 6 * day),
      )!;
    return {
      amounts: [
        Number(this.db.prepare("SELECT spent FROM totals").get()!.spent),
        Number(sums.daily),
        Number(sums.monthly),
      ],
      weekly: Number(sums.weekly),
      requests: Number(sums.requests),
      rpm: Number(sums.rpm),
      active: Number(sums.active),
    };
  }
  paused?: () => boolean;
  reserve(a: Attempt) {
    if (this.paused?.()) throw Error("disabled");
    return this.atomic(() => {
      const now = Date.now(),
        s = this.spend(now);
      if (s.rpm >= this.cfg.rpm || s.active >= this.cfg.parallel)
        throw Error("limit");
      if (s.requests >= this.cfg.dailyRequests) throw Error("limit");
      if (s.requests >= this.cfg.providerDaily || s.rpm >= this.cfg.providerRpm)
        throw Error("provider-limit");
      if (
        s.amounts.some(
          (v, i) => v + a.reserve > Math.floor(this.cfg.limits[i] * 1e9),
        )
      )
        throw Error("budget");
      this.db.prepare("UPDATE totals SET spent=spent+?").run(a.reserve);
      return Number(
        this.db
          .prepare(
            "INSERT INTO calls(at,op,model,version,status,kind,cost) VALUES(?,?,?,?,'pending',?,?)",
          )
          .run(
            now,
            a.op,
            a.model,
            revision,
            a.priced ? "reserved" : "unknown",
            a.reserve,
          ).lastInsertRowid,
      );
    });
  }
  finish(id: number, u: Usage) {
    this.atomic(() => {
      const row = this.db
        .prepare("SELECT cost FROM calls WHERE id=? AND status='pending'")
        .get(id);
      if (!row) return;
      this.db
        .prepare("UPDATE totals SET spent=spent+?")
        .run(u.cost - Number(row.cost));
      this.db
        .prepare(
          "UPDATE calls SET cost=?,kind=?,input=?,output=?,cached=?,ms=?,status=? WHERE id=?",
        )
        .run(u.cost, u.kind, u.input, u.output, u.cached, u.ms, u.status, id);
    });
  }
  report(suite: string, data: unknown) {
    this.db
      .prepare("INSERT INTO reports VALUES(?,?,?)")
      .run(Date.now(), suite, JSON.stringify(data));
  }
}
