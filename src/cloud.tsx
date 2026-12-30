import { useSyncExternalStore, useState } from "react";
type Status = {
  public?: boolean;
  enabled: boolean;
  login?: boolean;
  csrf?: string;
  score?: number;
  plan?: number;
  reset?: number;
  admin?: boolean;
  features: string[];
  error?: boolean;
};
let state: Status = { enabled: false, features: [] };
let consent = "",
  sequence = 0;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
function publish(next: Status) {
  state = next;
  listeners.forEach((f) => f());
}
export const current = () => state;
export const useCloud = () => useSyncExternalStore(subscribe, current);
export function permitted() {
  return (
    state.enabled && (!state.public || (!!consent && consent === state.csrf))
  );
}
export async function refresh() {
  if (!__AI_TEST__) return;
  const ticket = ++sequence;
  try {
    if (!navigator.onLine) throw Error();
    const res = await fetch("/api/v1/ai/status", {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw Error();
    const data = await res.json();
    if (ticket !== sequence) return;
    if (consent !== data.csrf) consent = "";
    publish({
      ...data,
      features: (
        res.headers.get("X-AI-Features") ?? "score,questions,plan,revise"
      ).split(","),
    });
  } catch {
    if (ticket === sequence)
      publish({ ...state, enabled: false, error: true, features: [] });
  }
}
export function Cloud() {
  const s = useCloud();
  const [issue, warn] = useState("");
  if (!s.public && !s.error) return null;
  if (s.error)
    return (
      <button type="button" onClick={() => void refresh()}>
        Локально · Проверить связь с ИИ
      </button>
    );
  const remaining = "Оценки " + s.score + " · Планы " + s.plan;
  return (
    <details className="cloud">
      <summary>
        {s.csrf
          ? remaining + (permitted() ? " · ИИ включён" : " · Локально")
          : "ИИ · " + (s.login ? "Войти" : "Недоступен")}
      </summary>
      <p>
        Профиль, задачи и XP остаются в этом браузере. Вход меняет только доступ
        к ИИ. На общем устройстве прогресс виден другим пользователям браузера.
      </p>
      {!s.enabled && (
        <p>Облачные функции отключены. Доступны локальные правила.</p>
      )}
      {s.csrf ? (
        <>
          <p>
            Обновление квот {new Date(s.reset!).toLocaleString("ru-RU")}.
            Уточнения резервируют план на 15 минут, максимум до обновления.
          </p>
          {s.enabled && (
            <>
              <p>
                При быстром вводе, оценке и сохранении новых или изменённых
                задач OpenRouter и внешняя модель получат название, описание,
                шаги, количество и единицу. Для плана также передаются цель,
                опыт, время, даты, дни, тип, число занятий, ответы и при правке
                этапы и задачи. Не указывай личные данные.
              </p>
              <button
                type="button"
                onClick={() => {
                  consent = permitted() ? "" : s.csrf!;
                  publish({ ...s });
                }}
              >
                {permitted() ? "Отключить ИИ" : "Включить ИИ в этой вкладке"}
              </button>
            </>
          )}
          {s.admin && <a href="/ai-admin"> Статистика </a>}
          <button
            type="button"
            onClick={async () => {
              try {
                const r = await fetch("/auth/logout", {
                  method: "POST",
                  headers: { "X-CSRF": s.csrf! },
                  signal: AbortSignal.timeout(5000),
                });
                if (!r.ok) throw Error();
                consent = "";
                warn("");
              } catch {
                warn("Выход не подтверждён. Повтори попытку.");
              }
              await refresh();
            }}
          >
            Выйти
          </button>
          {issue}
        </>
      ) : (
        s.login && (
          <a href="/auth/login" target="_blank" rel="noopener">
            Войти для ИИ
          </a>
        )
      )}
    </details>
  );
}
