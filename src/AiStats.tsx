import { refresh, useCloud } from "./cloud";
import { useState, useRef, useEffect } from "react";
type Metrics = {
  versions: Record<string, string>;
  counts: Record<string, number>;
  entries: number;
  daily: number;
  requests: number;
  shadow: boolean;
  cache: boolean;
  amounts: number[];
  limits: (number | null)[];
  weekly: number;
  operations: { n: number; ms: number | null };
  totals: {
    calls: number;
    errors: number;
    meanMs: number | null;
    input: number | null;
    output: number | null;
    cached: number | null;
    measured: number;
    actual: number | null;
    estimated: number | null;
    reserved: number | null;
    unknown: number;
  };
  groups: {
    model: string;
    op: string;
    kind: string;
    n: number;
    cost: number;
  }[];
};
const money = (n: number | null) =>
  n === null
    ? "—"
    : "$" + (n / 1e9).toLocaleString("ru-RU", { maximumFractionDigits: 9 });
const ratio = (n: number, d: number) =>
  d ? ((100 * n) / d).toFixed(1) + "%" : "—";
const timing = (n: number | null) => (n === null ? "—" : Math.round(n) + " мс");
function Overview({ data: d }: { data: Metrics }) {
  const c = d.counts,
    t = d.totals;
  const tasks =
    (c.external || 0) + (c.exact || 0) + (c.joined || 0) + (c.inline || 0);
  const matches = (c.match || 0) + (c.mismatch || 0);
  const total = (t.actual ?? 0) + (t.estimated ?? 0);
  const kinds: Record<string, string> = {
    actual: "По счёту",
    estimated: "Расчёт",
    reserved: "Резерв",
    unknown: "Нет цены",
  };
  return (
    <>
      <p>Последние 90 дней · версии {Object.values(d.versions).join(" / ")}</p>
      <article>
        <h2>Оценка задач</h2>
        <div className="grid">
          <strong>{tasks} задач</strong>
          <strong>{t.calls} запросов к API</strong>
        </div>
        <p>
          Из точного кеша · {c.exact || 0} ({ratio(c.exact || 0, tasks)}) ·{" "}
          {d.cache ? d.entries + " записей" : "выключен"}
        </p>
        <p>
          В составе плана · {c.inline || 0} · объединено повторов ·{" "}
          {c.joined || 0}
        </p>
        <p>Семантический поиск · {d.shadow ? "наблюдение" : "выключен"}</p>
        <p>
          Кандидаты · {matches} из {c.shadow || 0} ({ratio(matches, c.shadow)}).
          Совпали с моделью · {ratio(c.match || 0, matches)}. Расхождений ·{" "}
          {c.mismatch || 0}
        </p>
        <small>
          Ошибки векторов · {c["embedding-error"] || 0} · кеша ·{" "}
          {c["cache-error"] || 0}
        </small>
        <p>
          Отзывы · подходит {c.useful || 0} · не подходит {c.incorrect || 0}
        </p>
      </article>
      <article>
        <h2>Бюджет · UTC</h2>
        <p>
          Запросов сегодня · {d.requests} из {d.daily}
        </p>
        {["Всего", "Сегодня", "Месяц"].map((label, i) => (
          <p key={label}>
            {label} · {money(d.amounts[i])}{" "}
            {d.limits[i] === null
              ? "· без лимита"
              : "· осталось " +
                money(Math.max(0, d.limits[i]! * 1e9 - d.amounts[i]))}
          </p>
        ))}
        <p>За 7 дней · {money(d.weekly)}</p>
        <small>Включены резервы. Запросы без цены исключены из сумм.</small>
        {t.unknown > 0 && (
          <p role="alert">Стоимость неизвестна для {t.unknown} запросов.</p>
        )}
      </article>
      <article>
        <h2>Расходы</h2>
        <p>
          По счёту · {money(t.actual)} · расчёт · {money(t.estimated)} · резерв
          · {money(t.reserved)}
        </p>
        <p>
          Среднее за операцию ·{" "}
          {money(
            !d.operations.n || t.unknown || t.reserved
              ? null
              : total / d.operations.n,
          )}
        </p>
        {d.groups.map((g) => (
          <p key={JSON.stringify(g)}>
            <b>{g.model}</b> · {g.op} × {g.n}
            <br />
            {kinds[g.kind]} · {money(g.kind === "unknown" ? null : g.cost)}
          </p>
        ))}
      </article>
      <article>
        <h2>Скорость и токены</h2>
        <p>
          Операция · {timing(d.operations.ms)} · провайдер · {timing(t.meanMs)}
        </p>
        <p>
          Ошибки API · {t.errors} ({ratio(t.errors, t.calls)}) · неудачные
          операции · {c.failed || 0}
        </p>
        <p>
          Вход · {t.input ?? "—"} · выход · {t.output ?? "—"} · из кеша
          провайдера · {t.cached ?? "—"}
        </p>
        <small>
          Доступны данные о входных токенах для {t.measured} из {t.calls}{" "}
          запросов.
        </small>
      </article>
    </>
  );
}
export default function AiStats() {
  const [data, set] = useState<Metrics>(),
    [error, fail] = useState(false),
    [busy, wait] = useState(false);
  const account = useCloud();
  useEffect(() => {
    void refresh();
  }, []);
  const token = useRef<HTMLInputElement>(null);
  async function loadMetrics() {
    wait(true);
    fail(false);
    try {
      const r = await fetch("/api/v1/ai/metrics", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(account.csrf
            ? { "X-CSRF": account.csrf }
            : { Authorization: "Bearer " + token.current!.value }),
        },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      });
      if (!r.ok) throw Error();
      set(await r.json());
    } catch {
      set(undefined);
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <main>
      <div className="shell">
        <a href="/">← Рост</a>
        <h1>Статистика ИИ</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadMetrics();
          }}
        >
          {!account.public && (
            <label>
              Токен разработчика
              <input ref={token} required autoComplete="off" type="password" />
            </label>
          )}
          <div className="actions">
            <button disabled={busy}>
              {busy ? "Загрузка…" : data ? "Обновить" : "Открыть"}
            </button>
            {data && !account.public && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  token.current!.value = "";
                  set(undefined);
                }}
              >
                Выйти
              </button>
            )}
          </div>
        </form>
        {error && (
          <p role="alert">Нет доступа. Проверь вход и настройки сервера.</p>
        )}
        {data && <Overview data={data} />}
      </div>
    </main>
  );
}
