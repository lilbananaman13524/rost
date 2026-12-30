import { current, useCloud, refresh, permitted } from "./cloud";
import { importJWK, base64url } from "jose";
import { seal, unseal, random } from "./privacy";
import { suggestedRule } from "./planner";
import { createContext, useEffect } from "react";
import { z } from "zod";
import {
  brief,
  questionList,
  rating,
  requests,
  stageTimeoutMs,
  step,
} from "./aiContract";
import {
  proposal,
  rule,
  shift,
  uid,
  weekday,
  type Proposal,
  type Rule,
} from "./model";

export const AiEnabled = createContext(false);
export const AiFeatures = createContext<string[]>([]);
const api = "/api/v1/ai/";

export function useAiStatus() {
  const status = useCloud();
  useEffect(() => {
    void refresh();
    const events = ["online", "offline", "focus", "pageshow"];
    events.forEach((e) => window.addEventListener(e, refresh));
    document.addEventListener("visibilitychange", refresh);
    return () => {
      events.forEach((e) => window.removeEventListener(e, refresh));
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  useEffect(() => {
    if (!status.reset || status.error) return;
    const timer = setTimeout(
      refresh,
      Math.max(5000, status.reset - Date.now() + 500),
    );
    return () => clearTimeout(timer);
  }, [status]);
  return permitted() ? status.features : [];
}
export class AiError extends Error {
  constructor(
    message: string,
    readonly code = "",
  ) {
    super(message);
  }
}
const deliveries = new Map<string, string>();
async function request(
  action: keyof typeof requests,
  input: unknown,
  operation: string = crypto.randomUUID(),
) {
  if (!__AI_TEST__) throw Error("Unavailable in this build");
  const s = current();
  if (s.public && !permitted())
    throw new AiError("Войди и включи ИИ или выбери локальную оценку.");
  try {
    const timeout =
      action === "plan" || action === "revise-plan"
        ? stageTimeoutMs.tasks + stageTimeoutMs.ratings
        : action === "questions"
          ? stageTimeoutMs.questions
          : action === "score-batch"
            ? stageTimeoutMs.ratings
            : stageTimeoutMs.single;
    const signal = AbortSignal.timeout(timeout + 5_000);
    const options = { cache: "no-store", redirect: "error", signal } as const;
    const publicKey = await fetch(api + "public-key", options);
    if (publicKey.status === 503)
      throw new AiError("ИИ отключён. Продолжай локально.");
    if (publicKey.status === 401)
      throw new AiError("Сессия истекла. Войди снова.");
    if (publicKey.status === 429)
      throw new AiError("Общий лимит запросов. Повтори через минуту.");
    if (!publicKey.ok) throw Error("Unavailable");
    const key = await importJWK(await publicKey.json(), "ECDH-ES");
    const reply = random(32);
    const body = JSON.stringify(
      await seal(
        key,
        "request-" + action,
        { reply, input: requests[action].parse(input) },
        "ECDH-ES",
      ),
    );
    const fingerprint = s.csrf
      ? base64url.encode(
          new Uint8Array(
            await crypto.subtle.digest(
              "SHA-256",
              new TextEncoder().encode(
                JSON.stringify([s.csrf, action, requests[action].parse(input)]),
              ),
            ),
          ),
        )
      : "";
    if (fingerprint) {
      if (!permitted() || current().csrf !== s.csrf)
        throw new AiError("Вход изменился. Проверь аккаунт.");
      operation = deliveries.get(fingerprint) ?? operation;
      if (deliveries.size >= 64)
        deliveries.delete(deliveries.keys().next().value!);
      deliveries.set(fingerprint, operation);
    }
    const response = await fetch(api + action, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(s.csrf && { "X-CSRF": s.csrf, "X-Operation": operation }),
      },
      body,
      ...options,
    });
    const data = await response.json();
    if (response.ok) {
      const result = await unseal(
        base64url.decode(reply),
        "response-" + action,
        data,
      );
      deliveries.delete(fingerprint);
      return result;
    }
    deliveries.delete(fingerprint);
    if (response.status === 401 || response.status === 403)
      throw new AiError("Проверь вход и снова включи ИИ.");
    if (data.error === "quota")
      throw new AiError(
        "Личная квота исчерпана. Выбери локальные правила или дождись обновления.",
      );
    if (data.error === "expired")
      throw new AiError("Уточнения устарели. Начни план заново.", "expired");
    if (data.error === "provider-limit")
      throw new AiError(
        "Лимит провайдера ИИ. Повтори позже или продолжай вручную.",
      );
    if (data.error === "budget")
      throw new AiError(
        "Бюджет ИИ исчерпан или не настроен. Доступны локальные правила.",
      );
    if (data.error === "disabled")
      throw new AiError("Эта функция ИИ отключена на сервере.");
    if (data.error === "size")
      throw new AiError("Описание слишком длинное для модели. Сократи его.");
    if (data.error === "credentials")
      throw new AiError("Провайдер отклонил ключ. Проверь настройки сервера.");
    if (data.error === "limit")
      throw new AiError("Общий лимит запросов. Повтори позже.");
    if (data.error === "questions")
      throw new AiError(
        "ИИ вернул уточняющие вопросы в неверном формате. Повтори запрос.",
      );
    if (data.error === "tasks")
      throw new AiError(
        "ИИ вернул некорректный список задач. Попробуй составить план ещё раз.",
      );
    if (data.error === "truncated")
      throw new AiError(
        "Модель достигла лимита ответа. Повтори запрос или выбери другую модель.",
      );
    if (data.error === "ratings")
      throw new AiError(
        "ИИ ошибся в оценке сложности или распределении XP. Повтори запрос.",
      );
    if (data.error === "timeout") {
      if (data.stage === "questions")
        throw new AiError(
          "ИИ не успел подготовить уточняющие вопросы. Повтори запрос.",
        );
      if (data.stage === "tasks")
        throw new AiError(
          "ИИ не успел составить список задач. Попробуй сократить период плана.",
        );
      if (data.stage === "ratings")
        throw new AiError(
          "ИИ не успел оценить задачи и распределить XP. Повтори запрос.",
        );
      throw new AiError("Время ожидания ответа ИИ истекло. Повтори запрос.");
    }
    if (data.error === "provider")
      throw new AiError(
        "Не удалось получить ответ от провайдера ИИ. Повтори запрос позже.",
      );
    if (data.error === "input")
      throw new AiError(
        "Сервер отклонил запрос. Обнови страницу и проверь введённые данные.",
      );
    throw new AiError(
      "Не удалось получить корректный ответ ИИ. Проверь настройки или повтори запрос.",
    );
  } catch (error) {
    if (error instanceof AiError) throw error;
    if (error instanceof Error && error.name === "TimeoutError")
      throw new AiError(
        "Время ожидания ответа сервера истекло. Проверь подключение.",
      );
    throw new AiError("Ответ прерван. Проверь связь и повтори запрос.");
  } finally {
    if (s.public) await refresh();
  }
}

export async function assess(r: Rule) {
  const result = await request("classify-quest", rule.parse(r));
  return { ...suggestedRule(r, result), estimate: "ai" as const };
}

export async function assessPlan(rules: Rule[]) {
  const pending = rules.filter((r) => !r.noXP && r.estimate === "pending");
  const status = current();
  if (
    status.public &&
    !confirm(
      "Отправить изменённые задачи на оценку? Всего " +
        pending.length +
        ", осталось " +
        status.score +
        ". " +
        (pending.length > status.score!
          ? "Пакет превышает остаток. Кеш и повторы бесплатны."
          : "") +
        " Отмена — оставить локальные оценки.",
    )
  )
    return rules;
  const updates = new Map<string, Rule>();
  for (let i = 0; i < pending.length; i += 16) {
    const group = pending.slice(i, i + 16);
    const values = z
      .array(rating)
      .length(group.length)
      .parse(await request("score-batch", group));
    group.forEach((r, j) =>
      updates.set(r.id, { ...suggestedRule(r, values[j]), estimate: "ai" }),
    );
  }
  return rules.map((r) => updates.get(r.id) ?? r);
}
export async function analyzeProgress(completed: number, total: number) {
  const label = z.string().trim().min(1).max(160);
  return z
    .object({ summary: label, next: label })
    .parse(await request("progress", { completed, total }));
}
export async function feedback(vote: "useful" | "incorrect") {
  z.object({ saved: z.literal(true) }).parse(
    await request("feedback", { vote }),
  );
}
export async function decompose(r: Rule) {
  const result = await request("decompose", r);
  return z
    .object({
      steps: z.array(z.string().trim().min(1).max(160)).min(1).max(12),
    })
    .parse(result)
    .steps.map((title) => ({ title, done: false }));
}

export type Answer = z.infer<typeof brief>["answers"][number];
function dates(p: Proposal) {
  const result: string[] = [];
  let date = p.start;
  for (
    let i = 0;
    i < 112 && result.length < 16 && (!p.end || date <= p.end);
    i++
  ) {
    if (!p.days.length || p.days.includes(weekday(date))) result.push(date);
    date = shift(date, 1);
  }
  return result;
}
export async function questions(p: Proposal, operation?: string) {
  const input = { ...p, sessions: dates(p).length, answers: [] };
  const data = questionList.parse(await request("questions", input, operation));
  return data.questions.map((question) => ({ question, answer: "" }));
}
export async function makePlan(
  p: Proposal,
  answers: Answer[],
  change?: string,
  operation?: string,
) {
  const schedule = dates(p);
  const input = { ...p, sessions: schedule.length, answers };
  if (change) proposal.parse(p);
  const data = change
    ? await request(
        "revise-plan",
        { ...input, tasks: p.rules, change },
        operation,
      )
    : await request("plan", input, operation);
  const tasks = z.array(step.extend(rating.shape)).min(1).max(16).parse(data);
  if (change && tasks.length !== p.rules.length)
    throw new AiError("Число задач изменилось. Повтори запрос.");
  const rules = tasks.map((task, i) => {
    if (change) {
      const previous = p.rules[i];
      return {
        ...previous,
        ...task,
        estimate: "ai" as const,
        stage: previous.stage,
      };
    }
    const date = schedule[i];
    const repeat = p.type === 1 && i === tasks.length - 1;
    return {
      ...task,
      estimate: "ai" as const,
      id: uid(),
      date,
      days: repeat ? (p.days.length ? p.days : [weekday(date)]) : [],
      until: repeat ? p.end : "",
    };
  });
  return proposal.parse({ ...p, rules });
}
