import { amount } from "./xp";
export { amount } from "./xp";
import { byId, type Requirement } from "./wardrobe/catalog";
import { editions } from "./wardrobe/collection";
import {
  day,
  shift,
  weekday,
  uid,
  stats,
  rule,
  type State,
  type Quest,
  type Plan,
  type Rule,
  type Proposal,
} from "./model";
export const rewards = [
  ["Коврик", "Гантели", "Фитбол", "Спортивный уголок"],
  ["Скетчбук", "Мольберт", "Палитра", "Творческое пространство"],
  ["Блокнот", "Ноутбук", "Монитор", "Два монитора"],
  ["Книга", "Стопка книг", "Книжный шкаф", "Библиотека"],
  ["Фоторамка", "Альбом", "Телефон", "Радио"],
  ["Календарь", "Часы", "Органайзер", "Планер"],
  ["Растение", "Картина", "Торшер", "Расширение комнаты"],
];
export const thresholds = [2, 5, 10, 20];
export const extras = [
  "Чтение",
  "За работой",
  "Рисование",
  "Разминка",
  "Золотые очки",
  "Гитара",
];
export const extraRequirements = [
  "Эрудиция 2",
  "Интеллект 2",
  "Творчество 2",
  "Сила 2",
  "Общий уровень 5",
  "Музыка или гитара · XP творчества",
];
export const zero = () => [0, 0, 0, 0, 0, 0];
export function totals(s: State) {
  const a = zero();
  for (const e of s.events) e.xp.forEach((v, i) => (a[i] += v));
  return [...a, a.slice(0, 5).reduce((x, y) => x + y, 0)];
}
const levelCost = (n: number) => Math.floor(100 * n ** 0.8);
export function wardrobeProgress(values: number[], req: Requirement) {
  let target = 0;
  for (let n = 1; n < req.level; n++) target += levelCost(n);
  const xp = values[req.stat];
  return { xp, target, available: xp >= target };
}
export function level(x: number) {
  let n = 1;
  while (true) {
    const need = levelCost(n);
    if (x < need) return { n, x, need };
    x -= need;
    n++;
  }
}
export const unlocked = (s: State) =>
  s.events.flatMap((e) => e.items.filter((id) => !byId.get(id)?.unlock));
export function record(
  s: State,
  text: string,
  source = "",
  xp = zero(),
  items: string[] = [],
) {
  const before = totals(s);
  const event: State["events"][number] = {
    id: uid(),
    time: new Date().toISOString(),
    text,
    source,
    xp,
    items,
    version: 1 as const,
  };
  s.events.push(event);
  const owned = new Set(unlocked(s));
  function give(item: string, slot: string) {
    if (!owned.has(item)) {
      items.push(item);
      owned.add(item);
      s.slots[slot] ??= item;
    }
  }
  totals(s).forEach((value, i) => {
    const n = level(value).n;
    const previous = level(before[i]).n;
    if (n === previous) return;
    event.text += " · " + stats[i] + " → " + n;
    thresholds.forEach((t, j) => {
      if (n >= t) give(rewards[i][j], String(i));
    });
    if (n >= 2 && i < 4) give(extras[[3, 2, 1, 0][i]], "action");
    if (i === 6 && n >= 5) give(extras[4], "wear");
    for (const { id, unlock } of editions) {
      if (unlock.stat === i && previous < unlock.level && n >= unlock.level)
        items.push(id);
    }
  });
  if (
    source &&
    xp[1] &&
    /музык|гитар/i.test(s.quests.find((q) => q.key === source)?.skill || "")
  )
    give("Гитара", "1");
  if (items.some((i) => i.startsWith("Диплом"))) s.slots.award ??= items[0];
  return event;
}
export function add(
  s: State,
  r: Rule & { undated?: boolean; important?: boolean },
  plan = "",
  date = r.date,
  keys?: Set<string>,
) {
  const key = r.id + "@" + date;
  if (keys ? keys.has(key) : s.quests.some((q) => q.key === key)) return;
  keys?.add(key);
  const now = new Date().toISOString();
  const quest: Quest = {
    ...structuredClone(r),
    createdAt: now,
    updatedAt: now,
    date,
    key,
    origin: date,
    plan,
    progress: 0,
    bonus: 1,
    state: "open",
  };
  s.quests.push(quest);
  return quest;
}
export function expand(s: State, to = shift(day(), 30)) {
  if (!s.routines?.length && !s.plans.some((p) => p.status === "active"))
    return;
  const keys = new Set(s.quests.map((q) => q.key));
  for (const routine of s.routines ?? []) {
    const { rule: r } = routine;
    const start = r.date > routine.cursor ? r.date : routine.cursor;
    const horizon = shift(r.date, 6);
    const end = to > horizon ? to : horizon;
    const last = r.until && r.until < end ? r.until : end;
    if (!r.days.length || last < start) continue;
    if ((Date.parse(last) - Date.parse(start)) / 86400000 > 36600)
      throw Error("Слишком много повторений для одной операции");
    for (let d = start; d <= last; d = shift(d, 1)) {
      if (r.days.includes(weekday(d)))
        add(s, { ...r, important: routine.important }, "", d, keys);
    }
    routine.cursor = shift(last, 1);
  }
  for (const p of s.plans) {
    if (p.status !== "active") continue;

    const last = p.end && p.end < to ? p.end : to;
    for (const r of p.rules) {
      if (p.finished.includes(r.stage)) continue;
      if (!r.days.length) {
        add(s, r, p.id, r.date, keys);
        continue;
      }
      const start = r.date > p.cursor ? r.date : p.cursor;
      if (
        start < last &&
        (Date.parse(last) - Date.parse(start)) / 86400000 > 36600
      )
        throw Error("Слишком много повторений для одной операции");
      for (
        let d = r.date > p.cursor ? r.date : p.cursor;
        d <= last && (!r.until || d <= r.until);
        d = shift(d, 1)
      ) {
        if (r.days.includes(weekday(d))) add(s, r, p.id, d, keys);
      }
    }
    if (last >= p.cursor) p.cursor = shift(last, 1);
  }
}
export function clearFuture(s: State, p: Plan, pause = false) {
  s.quests = s.quests.filter(
    (q) =>
      q.plan !== p.id ||
      (pause && !q.days.length) ||
      q.state !== "open" ||
      q.progress ||
      q.customized ||
      q.steps?.some((t) => t.done) ||
      q.date < day() ||
      q.date !== q.origin,
  );
  p.cursor = day();
}
export function closedStageIssue(plan: Plan | undefined, draft: Proposal) {
  if (!plan?.finished.length) return "";
  const previous = new Map(plan.rules.map((r) => [r.id, r]));
  for (const r of draft.rules) {
    if (!plan.finished.includes(r.stage)) continue;
    const old = previous.get(r.id);
    if (
      !old ||
      JSON.stringify(rule.parse(old)) !== JSON.stringify(rule.parse(r))
    )
      return (
        "Этап «" +
        r.stage +
        "» завершён. Выбери открытый этап для задачи «" +
        r.title +
        "»."
      );
  }
  return "";
}

export function savePlan(s: State, d: Proposal, id = "") {
  const old = s.plans.find((p) => p.id === id);
  if (old) {
    if (old.status === "done") throw Error("План уже закрыт");
    const issue = closedStageIssue(old, d);
    if (issue) throw Error(issue);
    clearFuture(s, old);
    Object.assign(old, d);
    old.version++;
  } else
    s.plans.push({
      ...d,
      id: uid(),
      version: 1,
      status: "active",
      finished: [],
      cursor: d.start,
    });
  record(
    s,
    (old ? "Изменён план · " : "Создан план · ") + d.title,
    old?.id || s.plans.at(-1)!.id,
  );
  expand(s);
}
export function consistency(s: State) {
  const now = day(),
    start = shift(now, -27);
  const list = s.quests.filter(
    (q) =>
      q.plan &&
      q.state !== "cancel" &&
      q.date >= start &&
      q.date <= now &&
      (q.state !== "open" ||
        s.plans.find((p) => p.id === q.plan)?.status === "active" ||
        q.progress),
  );
  return list.length
    ? 1 +
        (0.3 * list.reduce((v, q) => v + q.progress / q.target, 0)) /
          list.length
    : 1;
}
// Allocate each point to the largest deficit so partial credits stay monotone.
export function split(total: number, w: number[]) {
  const a = zero();
  for (let n = 1; n <= total; n++) {
    const deficits = w.map((v, i) => n * v - 100 * a[i]);
    a[deficits.indexOf(Math.max(...deficits))]++;
  }
  return a;
}
export function complete(s: State, key: string, value: number) {
  const q = s.quests.find((q) => q.key === key);
  if (
    !q ||
    q.state !== "open" ||
    !Number.isInteger(value) ||
    value <= q.progress ||
    value > q.target
  )
    throw Error("Проверьте прогресс");
  requireTask(s, key);
  if (!q.progress) q.bonus = consistency(s);
  const full = amount(q, q.bonus);
  const points = (n: number) => Math.floor((full * n) / q.target);
  const prior = split(points(q.progress), q.weights);
  const xp = split(points(value), q.weights).map((v, i) => v - prior[i]);
  q.progress = value;
  q.updatedAt = new Date().toISOString();
  if (value === q.target) {
    q.state = "done";
    q.steps?.forEach((step) => {
      step.done = true;
    });
    if (q.plan && !q.noXP) xp[5] = 5;
  }
  const event = record(
    s,
    q.title +
      " · " +
      value +
      "/" +
      q.target +
      " " +
      q.unit +
      (q.noXP
        ? " · без XP"
        : " · бонус " + Math.round((q.bonus - 1) * 100) + "%"),
    key,
    xp,
  );
  if (q.noXP && q.state === "done") event.completedWithoutXP = true;
}
export function finish(s: State, id: string, stage = "") {
  const p = s.plans.find((p) => p.id === id)!;
  if (p.status !== "active" || p.finished.includes(stage))
    throw Error("Уже завершено");
  const list = s.quests.filter(
    (q) => q.plan === id && (!stage || q.stage === stage),
  );
  const done = list.filter((q) => q.state === "done");
  if (!done.length) throw Error("Сначала выполните хотя бы одну задачу");
  const completed = new Map(done.map((q) => [q.key, q]));
  let last: Quest | undefined;
  for (let i = s.events.length - 1; i >= 0 && !last; i--) {
    const event = s.events[i];
    if (event.xp[5] === 5 || event.completedWithoutXP)
      last = completed.get(event.source);
  }
  if (!last) throw Error("В журнале нет записи о выполнении задачи");
  for (const q of list) {
    if (q.state !== "open") continue;
    q.state = "cancel";
    q.updatedAt = new Date().toISOString();
  }
  if (stage) {
    p.finished.push(stage);
  } else p.status = "done";
  const xp = split(stage ? 200 : 500, last.weights);
  record(
    s,
    (stage ? "Завершён этап · " + stage : "Завершён план · " + p.title) +
      " · выполнено " +
      done.length,
    id,
    xp,
    stage ? [] : ["Диплом · " + p.title + " · " + id.slice(0, 6)],
  );
}

export function requireTask(s: State, key: string) {
  const q = s.quests.find((item) => item.key === key);
  if (!q) throw Error("Задача уже изменилась. Обнови список.");
  const plan = s.plans.find((p) => p.id === q.plan);
  if (q.plan && (plan?.status !== "active" || plan.finished.includes(q.stage)))
    throw Error("Этап завершён или план приостановлен");
  return q;
}

export function remainingXP(q: Quest, bonus: number) {
  const full = amount(q, q.progress ? q.bonus : bonus);
  const earned = Math.floor((full * q.progress) / q.target);
  const prior = split(earned, q.weights);
  const gains = split(full, q.weights).map((xp, i) => xp - prior[i]);
  if (q.plan && !q.noXP) gains[5] = 5;
  return gains;
}

export function scheduleTask(
  s: State,
  rule: Rule,
  undated: boolean,
  important: boolean,
) {
  if (undated) rule = { ...rule, time: undefined };
  if (!rule.days.length && s.quests.some((q) => !q.plan && q.id === rule.id))
    throw Error("Такая задача уже сохранена");
  if (!rule.days.length) {
    const added = add(s, { ...rule, undated, important });
    if (!added) throw Error("Такая задача уже сохранена");
    record(s, "Добавлена задача · " + rule.title, rule.id);
    return added;
  }
  if (undated) throw Error("Укажи начало повторения");
  let first = rule.date;
  for (
    let offset = 0;
    offset < 7 && !rule.days.includes(weekday(first));
    offset++
  )
    first = shift(first, 1);
  if (!rule.days.includes(weekday(first))) throw Error("Укажи дни недели");
  if (rule.until && first > rule.until)
    throw Error("До конца периода нет выбранных дней");
  if (s.routines?.some((r) => r.rule.id === rule.id))
    throw Error("Расписание уже сохранено");
  (s.routines ??= []).push({
    rule: structuredClone(rule),
    cursor: first,
    important,
  });
  record(s, "Создана привычка · " + rule.title, rule.id);
  expand(s);
  return s.quests.find(
    (v) => v.id === rule.id && v.origin === first && !v.plan,
  );
}

export function stopRoutine(s: State, id: string, replacing = false) {
  const found = s.routines?.find((v) => v.rule.id === id);
  if (!found) throw Error("Повторение уже остановлено");
  s.routines = s.routines?.filter((v) => v.rule.id !== id);
  const now = day();
  // Keep the original occurrence keys for completed, moved, skipped or started days.
  s.quests = s.quests.filter((q) => {
    if (
      q.id !== id ||
      q.plan ||
      q.state !== "open" ||
      q.origin < now ||
      q.progress ||
      q.customized ||
      q.steps?.some((t) => t.done)
    )
      return true;
    if (replacing) return false;
    q.state = "cancel";
    q.hidden = true;
    q.updatedAt = new Date().toISOString();
    return true;
  });
  record(
    s,
    (replacing ? "Изменено расписание · " : "Остановлено повторение · ") +
      found.rule.title,
    id,
  );
}

export function moveTask(s: State, key: string, date: string, time?: string) {
  const q = requireTask(s, key);
  if (q.state !== "open") throw Error("Задача закрыта");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw Error("Проверь дату переноса");
  q.date = date;
  q.time = time;
  if (q.days.length) q.until = "";
  q.undated = false;
  q.customized = true;
  q.updatedAt = new Date().toISOString();
  record(
    s,
    "Перенесено · " + q.title + " · " + date + (time ? " " + time : ""),
    key,
  );
}

export function setTaskState(
  s: State,
  key: string,
  state: "skip" | "cancel" | "open",
) {
  const q = s.quests.find((item) => item.key === key);
  if (!q) throw Error("Задача не найдена");
  if (
    q.state === "done" &&
    ((state === "cancel" && !q.hidden) || (state === "open" && q.hidden))
  ) {
    q.hidden = state === "cancel";
    q.customized = true;
    q.updatedAt = new Date().toISOString();
    record(
      s,
      (q.hidden ? "Убрано в архив · " : "Возвращено в выполненные · ") +
        q.title,
      key,
    );
    return;
  }
  requireTask(s, key);
  const valid =
    state === "open"
      ? q.state === "skip" || (q.state === "cancel" && q.hidden)
      : q.state === "open";
  if (!valid) throw Error("Статус уже изменился");
  q.state = state;
  q.customized = true;
  q.hidden = state === "cancel";
  q.updatedAt = new Date().toISOString();
  record(
    s,
    { open: "Восстановлено", skip: "Пропущено", cancel: "Удалено" }[state] +
      " · " +
      q.title,
    key,
  );
}
export function tickStep(s: State, key: string, index: number, done: boolean) {
  const q = requireTask(s, key);
  const step = q.steps?.[index];
  if (!step || q.state !== "open") throw Error("Список шагов изменился");
  step.done = done;
  q.customized = true;
  q.updatedAt = new Date().toISOString();
}
