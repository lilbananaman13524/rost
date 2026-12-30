import { useEffect, useState } from "react";
import { base64url } from "jose";
import { seal, unseal } from "./privacy";
import {
  backupQueue,
  nextCopy,
  confirmCopy,
  enableCopies,
  defaultCopies,
  disableCopies,
  recoveryCode,
  restorePoint,
  installCopy,
} from "./storage";

async function keys(code: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(code)) throw Error("Invalid code");
  const derive = async (label: string) =>
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(label + code),
      ),
    );
  return {
    auth: base64url.encode(await derive("rost-auth-v1:")),
    key: await derive("rost-data-v1:"),
  };
}

async function request(auth: string, data: object) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch("/api/backup", {
      method: "POST",
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      headers: {
        Authorization: "Bearer " + auth,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
      signal: controller.signal,
    });
    if (!response.ok) throw Error(String(response.status));
    const result = await response.json();
    if (
      typeof result?.id !== "string" ||
      !/^[A-Za-z0-9_-]{32}$/.test(result.id) ||
      !Number.isSafeInteger(result.sent) ||
      result.sent <= 0
    )
      throw Error("Invalid response");
    return result;
  } finally {
    clearTimeout(timer);
  }
}

async function upload() {
  const copy = await nextCopy();
  if (!copy) return;
  const { auth, key } = await keys(copy.code);
  const { id, parent } = copy;
  const token = await seal(key, "rost-copy-v1", { id, profile: copy.profile });
  const result = await request(auth, { action: "save", id, parent, token });
  if (result.id !== id) throw Error("Invalid confirmation");
  await confirmCopy(id, result.sent);
}

export function useBackups(ready: boolean) {
  const [status, setStatus] = useState({
    enabled: false,
    sent: 0,
    message: "",
  });
  useEffect(() => {
    if (__BACKUPS__ && ready)
      defaultCopies().catch(() =>
        setStatus((old) => ({
          ...old,
          message: "Не удалось включить автокопии",
        })),
      );
  }, [ready]);
  useEffect(() => {
    if (!__BACKUPS__) return;
    let timer: ReturnType<typeof setTimeout>;
    let busy = false;
    let pending = false;
    let disposed = false;
    let delay = 2000;
    let stopped = false;
    const message = (message: string) =>
      setStatus((old) => ({ ...old, message }));
    function schedule(wait: number) {
      clearTimeout(timer);
      if (!pending || disposed || stopped || busy) return;
      if (!navigator.onLine) {
        message("Ожидает подключения");
        return;
      }
      timer = setTimeout(send, wait);
    }
    async function send() {
      busy = true;
      message("Отправляем копию…");
      try {
        await upload();
        delay = 2000;
      } catch (error) {
        const reason = error instanceof Error ? error.message : "";
        stopped = reason === "409" || reason === "413";
        if (reason === "409")
          message(
            "С другого устройства пришла новая версия. Отправка остановлена. Сохрани местную копию перед восстановлением.",
          );
        else if (reason === "413")
          message("Копия слишком большая. Скачай её вручную.");
        else
          message(
            navigator.onLine
              ? "Ошибка отправки. Повторим автоматически."
              : "Ожидает подключения",
          );
        delay = Math.min(delay * 2, 300000);
      } finally {
        busy = false;
        schedule(delay);
      }
    }
    const subscription = backupQueue.subscribe({
      next(current) {
        pending = Boolean(current?.flight || current?.pending);
        if (!current) stopped = false;
        setStatus((old) => ({
          enabled: Boolean(current),
          sent: current?.sent ?? 0,
          message: pending ? old.message || "Ожидает отправки" : "",
        }));
        schedule(750);
      },
      error() {
        message("Не удалось прочитать очередь копий. Перезапусти приложение.");
      },
    });
    function resume() {
      if (!document.hidden) schedule(0);
    }
    window.addEventListener("online", resume);
    window.addEventListener("focus", resume);
    window.addEventListener("pageshow", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      disposed = true;
      clearTimeout(timer);
      subscription.unsubscribe();
      window.removeEventListener("online", resume);
      window.removeEventListener("focus", resume);
      window.removeEventListener("pageshow", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, []);
  return status;
}

export function Backups({
  status,
  setup = false,
}: {
  status: ReturnType<typeof useBackups>;
  setup?: boolean;
}) {
  const [code, show] = useState("");
  const [input, edit] = useState("");
  const [error, report] = useState("");
  const [busy, lock] = useState(false);
  async function run(work: () => Promise<void>) {
    report("");
    lock(true);
    try {
      await work();
    } catch {
      report(
        "Операция не завершена. Проверь подключение, код и доступ к хранилищу.",
      );
    } finally {
      lock(false);
    }
  }
  async function recover() {
    const previous = await restorePoint();
    const value = input.trim();
    const { auth, key } = await keys(value);
    const result = await request(auth, { action: "latest" });
    const data = await unseal(key, "rost-copy-v1", result.token);
    if (data.id !== result.id) throw Error("Invalid version");
    if (
      !confirm(
        "Заменить местный профиль и черновики копией от " +
          new Date(result.sent).toLocaleString("ru-RU") +
          "?",
      )
    )
      return;
    await installCopy(data.profile, value, result.id, result.sent, previous);
    location.reload();
  }
  return (
    <section className="backups">
      {!setup && <h2>Облачные копии</h2>}
      {!setup && (
        <>
          <label className="row">
            Автокопии
            <input
              className="backupSwitch"
              type="checkbox"
              role="switch"
              checked={status.enabled}
              disabled={busy}
              onChange={() =>
                run(async () => {
                  if (status.enabled) {
                    await disableCopies();
                    show("");
                  } else show(await enableCopies());
                })
              }
            />
          </label>
          <small>
            Хранятся три последние версии. При повторном включении код
            изменится.
          </small>
        </>
      )}
      {status.enabled ? (
        <>
          <p>
            {status.sent
              ? "Последняя отправка · " +
                new Date(status.sent).toLocaleString("ru-RU")
              : "Первая копия ещё не отправлена"}
          </p>
          <p role="status">{status.message}</p>
          {code ? (
            <>
              <label>
                Код восстановления
                <input
                  readOnly
                  value={code}
                  onFocus={(e) => e.target.select()}
                />
              </label>
              <p>
                Сохрани код отдельно от телефона. Он даёт доступ к твоему
                прогрессу.
              </p>
              <button onClick={() => show("")}>Скрыть код</button>
            </>
          ) : (
            <button
              disabled={busy}
              onClick={() => run(async () => show(await recoveryCode()))}
            >
              Показать код восстановления
            </button>
          )}
        </>
      ) : (
        <>
          {!setup && (
            <>
              <p>
                При подключении к сети «Рост» отправит зашифрованный прогресс в
                хранилище резервных копий без черновиков.
              </p>
              <p role="status">{status.message}</p>
            </>
          )}
          <details>
            <summary>Восстановить из облака</summary>
            <label>
              Код восстановления
              <input
                type="password"
                autoComplete="off"
                value={input}
                onChange={(e) => edit(e.target.value)}
              />
            </label>
            <button
              disabled={busy || !input.trim()}
              onClick={() => run(recover)}
            >
              Загрузить последнюю копию
            </button>
          </details>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
