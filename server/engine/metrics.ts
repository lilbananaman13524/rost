import type { Store } from "./store.ts";
import { versions, revision } from "./config.ts";
export function metrics(store: Store) {
  const { db, cfg } = store;
  const counts = Object.fromEntries(
    db
      .prepare("SELECT source,sum(n) n FROM events GROUP BY source")
      .all()
      .map((row) => [row.source, Number(row.n)]),
  );
  const totals = db
    .prepare(
      `SELECT count(*) calls, count(*) FILTER(WHERE status NOT IN ('ok','pending')) errors,avg(ms) meanMs,sum(input) input,sum(output) output,sum(cached) cached,count(input) measured,
 sum(cost) FILTER(WHERE kind='actual') actual,sum(cost) FILTER(WHERE kind='estimated') estimated,sum(cost) FILTER(WHERE kind='reserved') reserved,count(*) FILTER(WHERE kind='unknown') unknown FROM calls`,
    )
    .get()!;
  const groups = db
    .prepare(
      "SELECT model,op,kind,count(*) n,sum(cost) cost FROM calls GROUP BY model,op,kind ORDER BY cost DESC",
    )
    .all();
  const { amounts, weekly, requests } = store.spend();
  const operations = db
    .prepare(
      "SELECT count(*) n,avg(ms) ms FROM events WHERE source IN ('ok','failed') AND op<>'feedback'",
    )
    .get()!;
  const ratio = (n: number, d: number) => (d ? n / d : null);
  const summary = db
    .prepare(
      `SELECT count(*) n,sum(source='failed') errors,avg(ms) meanMs FROM events WHERE source IN ('ok','failed') AND op<>'feedback' AND version=?`,
    )
    .get(revision)!;
  const n = Number(summary.n);
  const p95 =
    db
      .prepare(
        "SELECT ms FROM events WHERE source IN ('ok','failed') AND op<>'feedback' AND version=? ORDER BY ms LIMIT 1 OFFSET ?",
      )
      .get(revision, Math.max(0, Math.ceil(n * 0.95) - 1))?.ms ?? null;
  const calls = db
    .prepare(
      `SELECT count(*) n,count(*) FILTER(WHERE kind='actual') billed,sum(cost) cost,sum(status='ok') valid,count(*) FILTER(WHERE status IN ('ok','json','validation','truncated')) responses FROM calls WHERE version=?`,
    )
    .get(revision)!;
  const actualUSD = calls.n === calls.billed ? Number(calls.cost) / 1e9 : null;
  const sources = db
    .prepare(
      "SELECT op,source,sum(n) n FROM events WHERE version=? GROUP BY op,source",
    )
    .all(revision);
  const count = (key: string) =>
    sources.reduce(
      (sum, row) => sum + (row.source === key ? Number(row.n) : 0),
      0,
    );
  const hits = count("exact") + count("semantic");
  const indicators = {
    ...summary,
    p95Ms: p95,
    sources,
    actualUSDPer1000: actualUSD === null ? null : ratio(actualUSD * 1000, n),
    actualUSDPerOperation: actualUSD === null ? null : ratio(actualUSD, n),
    withoutLLM: ratio(
      count("source-code") + count("source-cache") + count("source-semantic"),
      n,
    ),
    ratingHitRate: ratio(hits, hits + count("lookup-miss")),
    validResponseRate: ratio(Number(calls.valid), Number(calls.responses)),
    errorRate: ratio(Number(summary.errors), n),
    retryShare: ratio(count("retry"), Number(calls.n)),
  };
  return {
    indicators,
    versions,
    counts,
    totals,
    groups,
    operations,
    amounts,
    weekly,
    requests,
    limits: cfg.limits,
    daily: cfg.dailyRequests,
    shadow: cfg.shadow,
    cache: cfg.cache,
    entries: db
      .prepare("SELECT count(*) n FROM cache WHERE expires>?")
      .get(Date.now())!.n,
  };
}
