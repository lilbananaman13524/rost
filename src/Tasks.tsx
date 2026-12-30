import { useState } from "react";
import { Choice } from "./Forms";
import {
  Repeat2,
  Archive,
  CalendarClock,
  CalendarPlus,
  Copy,
  BookmarkPlus,
  Trash2,
  CornerUpLeft,
  BellOff,
  CalendarDays,
  CalendarRange,
  CircleCheck,
  Layers,
  ListChecks,
  Plus,
  SlidersHorizontal,
  Star,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { shift, day, difficulties, type Quest, type Plan } from "./model";

const categories = [
  ["today", "Сегодня", CalendarDays, "#db6955"],
  ["next", "Впереди", CalendarClock, "#5084c4"],
  ["habit", "Повторы", Repeat2, "#318971"],
  ["all", "Открытые", ListChecks, "#318971"],
  ["scheduled", "С датой", CalendarRange, "#518acf"],
  ["important", "Важные", Star, "#d99928"],
  ["undated", "Без даты", BellOff, "#9266c6"],
  ["archive", "Архив", Archive, "#927459"],
  ["done", "Готово", CircleCheck, "#748581"],
] as const;
export type Category = (typeof categories)[number][0];
export type TaskView = Category | "calendar";
export type TaskOrder =
  "date" | "createdAt" | "updatedAt" | "title" | "difficulty";
const names = new Intl.Collator("ru", { numeric: true, sensitivity: "base" });

export function sortTasks(
  rows: Quest[],
  order: TaskOrder,
  descending: boolean,
) {
  return rows.sort((a, b) => {
    const left = order === "date" && a.undated ? undefined : a[order];
    const right = order === "date" && b.undated ? undefined : b[order];
    if (order === "difficulty")
      return (a.difficulty - b.difficulty) * (descending ? -1 : 1);
    if (!left || !right) return Number(!!right) - Number(!!left);
    const result =
      order === "title"
        ? names.compare(String(left), String(right))
        : String(left).localeCompare(String(right)) ||
          (order === "date"
            ? (a.time ?? "24:00").localeCompare(b.time ?? "24:00")
            : 0);
    return descending ? -result : result;
  });
}

const sortFields = [
  ["date", "По дате задачи"],
  ["createdAt", "По времени добавления"],
  ["updatedAt", "По последнему изменению"],
  ["title", "По названию"],
  ["difficulty", "По сложности"],
] as const;

export function TaskSort({
  order,
  descending,
  change,
}: {
  order: TaskOrder;
  descending: boolean;
  change: (order: TaskOrder, descending: boolean) => void;
}) {
  return (
    <div className="row taskSort">
      <Choice
        label="Сортировка задач"
        list={sortFields.map(([, title]) => title)}
        value={sortFields.findIndex(([value]) => value === order)}
        change={(index) => {
          const value = sortFields[index][0];
          change(value, value === "createdAt" || value === "updatedAt");
        }}
      />
      <button
        aria-label={descending ? "По убыванию" : "По возрастанию"}
        onClick={() => change(order, !descending)}
      >
        {descending ? <ArrowDown size={18} /> : <ArrowUp size={18} />}
      </button>
    </div>
  );
}

export function groupTasks(rows: Quest[], today: string) {
  const open = rows.filter((q) => q.state === "open").reverse();
  const nearest = new Map<string, Quest>();
  for (const q of open) {
    if (!q.days.length || q.date <= today || q.customized) continue;
    const series = q.plan + "@" + q.id;
    const prev = nearest.get(series);
    if (!prev || prev.date > q.date) nearest.set(series, q);
  }
  const all = open.filter(
    (q) =>
      !q.days.length ||
      q.date <= today ||
      q.customized ||
      nearest.get(q.plan + "@" + q.id) === q,
  );
  const recurring = new Map<string, Quest>();
  for (const q of all) {
    if (!q.days.length) continue;
    const id = q.plan + "@" + q.id;
    const prev = recurring.get(id);
    // Prefer today, then the closest upcoming day, then the last missed day.
    const nearer =
      prev &&
      (prev.date < today
        ? q.date > prev.date
        : q.date >= today && q.date < prev.date);
    if (!prev || nearer) recurring.set(id, q);
  }
  return {
    all,
    today: all.filter((q) => !q.undated && q.date === today),
    scheduled: open.filter((q) => !q.undated),
    next: all.filter((q) => !q.undated && q.date > today),
    habit: Array.from(recurring.values()),
    archive: rows
      .filter((q) =>
        q.hidden ? q.customized : q.state === "skip" || q.state === "cancel",
      )
      .reverse(),
    important: all.filter((q) => q.important),
    undated: all.filter((q) => q.undated),
    done: rows.filter((q) => q.state === "done" && !q.hidden).reverse(),
  };
}

export function TaskMenu({
  groups,
  selected,
  choose,
}: {
  groups: ReturnType<typeof groupTasks>;
  selected: Category | "calendar";
  choose: (value: Category) => void;
}) {
  return (
    <div className="taskMenu" role="group" aria-label="Списки задач">
      {categories.map(([id, title, Icon, color]) => (
        <button
          key={id}
          aria-pressed={selected === id}
          onClick={() => choose(id)}
        >
          <Icon size={21} color={color} />
          <b>{groups[id].length}</b>
          <span>{title}</span>
        </button>
      ))}
    </div>
  );
}

export function QuickTask({
  save,
  configure,
  category,
  date,
  title,
  setTitle,
  scheduled,
  schedule,
  hasDraft,
  discard,
}: {
  discard: () => void;
  hasDraft: boolean;
  title: string;
  setTitle: (value: string) => void;
  scheduled?: string;
  schedule: (value?: string) => void;
  save: (title: string, date: string, undated?: boolean) => Promise<boolean>;
  configure: (title: string, date: string, undated?: boolean) => void;
  category: TaskView;
  date: string;
}) {
  const [saving, setSaving] = useState(false);
  const [when, pickDue] = useState<"today" | "tomorrow" | "none">();
  const due = hasDraft
    ? date
    : when === "tomorrow"
      ? shift(day(), 1)
      : when === "today"
        ? day()
        : category === "scheduled" || category === "next"
          ? (scheduled ?? date)
          : date;
  const customizable =
    !hasDraft && ["all", "important", "undated", "today"].includes(category);
  const undated = customizable && when ? when === "none" : undefined;
  return (
    <form
      className="quickTask"
      onSubmit={async (event) => {
        event.preventDefault();
        if (saving || (!hasDraft && !title.trim())) return;
        if (hasDraft) {
          configure(title.trim(), due);
          return;
        }
        setSaving(true);
        try {
          if (await save(title.trim(), due, undated)) {
            setTitle("");
            pickDue(undefined);
          }
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="row">
        <input
          autoComplete="off"
          aria-label="Новая задача"
          placeholder="Новая задача"
          maxLength={160}
          enterKeyHint="done"
          value={title}
          readOnly={saving}
          onChange={(event) => setTitle(event.target.value)}
        />
        {!hasDraft && (
          <button
            type="button"
            aria-label="Настроить задачу"
            disabled={saving || !due}
            onClick={() => configure(title.trim(), due, undated)}
          >
            <SlidersHorizontal size={19} />
          </button>
        )}
        <button
          className="primary"
          aria-label={hasDraft ? "Настроить задачу" : "Добавить задачу"}
          disabled={saving || (!hasDraft && (!title.trim() || !due))}
        >
          {hasDraft ? <SlidersHorizontal size={18} /> : <Plus size={22} />}
        </button>
      </div>
      {customizable && title.trim() ? (
        <div className="quickDates">
          {(["today", "tomorrow", "none"] as const).map((v, i) => (
            <button
              type="button"
              key={v}
              aria-pressed={
                (when ?? (category === "today" ? "today" : "none")) === v
              }
              onClick={() => pickDue(v)}
            >
              {["Сегодня", "Завтра", "Без даты"][i]}
            </button>
          ))}
        </div>
      ) : hasDraft ? (
        <div className="row draftTools">
          <small>Черновик задачи</small>
          <button
            type="button"
            onClick={() => {
              if (confirm("Убрать черновик задачи?")) discard();
            }}
          >
            Сбросить
          </button>
        </div>
      ) : category === "scheduled" || category === "next" ? (
        <label className="row">
          Дата задачи
          <input
            autoComplete="off"
            type="date"
            required
            value={due}
            onChange={(e) => schedule(e.target.value)}
          />
        </label>
      ) : (
        <small>
          {category === "important" ? (
            <>
              <Star size={14} /> Важная задача
            </>
          ) : category === "done" ? (
            <>
              <CircleCheck size={14} /> Сразу отметить выполненной
            </>
          ) : category === "habit" ? (
            <>
              <Repeat2 size={14} />
              Каждый день с {new Date(date + "T12:00").toLocaleDateString("ru")}
            </>
          ) : category === "calendar" || category === "today" ? (
            <>
              <CalendarDays size={14} />
              {new Date(date + "T12:00").toLocaleDateString("ru")}
            </>
          ) : (
            <>
              <BellOff size={14} /> Без даты и оповещения
            </>
          )}
        </small>
      )}
    </form>
  );
}

export function PlanList({
  plans,
  create,
  select,
}: {
  plans: Plan[];
  create: () => void;
  select: (plan: Plan) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const recent = plans.slice().reverse();
  return (
    <>
      <div className="row">
        <h2>Мои планы</h2>
        <button onClick={create}>
          <Plus size={16} /> Создать план
        </button>
      </div>
      {!plans.length && <p>Планов пока нет</p>}
      {(expanded ? recent : recent.slice(0, 2)).map((p) => (
        <button className="planLink" key={p.id} onClick={() => select(p)}>
          <Layers size={19} />
          <span className="grow">{p.title}</span>
          <small>
            {{ active: "Активен", paused: "Пауза", done: "Завершён" }[p.status]}
          </small>
        </button>
      ))}
      {plans.length > 2 && (
        <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? "Свернуть планы" : "Все планы · " + plans.length}
        </button>
      )}
    </>
  );
}

export function TaskActions({
  q,
  active,
  restore,
  move,
  edit,
  remove,
  skip,
  copy,
  template,
  complete,
}: {
  q: Quest;
  active: boolean;
  restore?: () => void;
  move: (date: string, time?: string) => void;
  edit: () => void;
  remove: () => void;
  skip: () => void;
  copy: () => void;
  template: () => void;
  complete: (n: number) => void;
}) {
  const [date, pick] = useState(q.undated ? day() : q.date);
  const [time, setTime] = useState(q.time ?? "");
  const [progress, setProgress] = useState("");
  const [moving, showMove] = useState(false);
  const now = day();
  return (
    <div className="taskCommands">
      {active && (
        <>
          <div className="taskButtons">
            <button className="primary" onClick={() => complete(q.target)}>
              Выполнить
            </button>
            <button onClick={edit}>Изменить / перенести</button>
          </div>
          {q.target > 1 && (
            <div className="row">
              <label className="grow">
                Сделано из {q.target} {q.unit}
                <input
                  autoComplete="off"
                  type="number"
                  inputMode="numeric"
                  min={q.progress + 1}
                  max={q.target}
                  placeholder={String(q.progress)}
                  value={progress}
                  onChange={(e) => setProgress(e.target.value)}
                />
              </label>
              <button
                disabled={
                  !Number.isInteger(+progress) ||
                  +progress <= q.progress ||
                  +progress > q.target
                }
                onClick={() => {
                  complete(+progress);
                  setProgress("");
                }}
              >
                Частично
              </button>
            </div>
          )}
          <button
            aria-expanded={moving}
            onClick={() => {
              pick(q.undated ? now : q.date);
              setTime(q.time ?? "");
              showMove(!moving);
            }}
          >
            <CalendarPlus size={16} /> Перенести
          </button>
          {moving && (
            <div className="reschedule">
              <div className="taskButtons">
                {["Сегодня", "Завтра", "Через неделю"].map((name, i) => {
                  const due = shift(now, [0, 1, 7][i]);
                  return (
                    <button key={i} onClick={() => move(due, q.time)}>
                      {name}
                    </button>
                  );
                })}
              </div>
              <div className="taskDates">
                <label>
                  Новая дата
                  <input
                    autoComplete="off"
                    type="date"
                    value={date}
                    onChange={(e) => pick(e.target.value)}
                  />
                </label>
                <label>
                  Новое время
                  <input
                    autoComplete="off"
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                  />
                </label>
              </div>
              <button
                disabled={!date}
                onClick={() => move(date, time || undefined)}
              >
                Применить перенос
              </button>
            </div>
          )}
        </>
      )}
      <div className="taskButtons">
        {restore && (
          <button onClick={restore}>
            <CornerUpLeft size={16} />
            Восстановить
          </button>
        )}
        <button onClick={copy}>
          <Copy size={16} />
          Дублировать
        </button>
        <button onClick={template}>
          <BookmarkPlus size={16} />В шаблоны
        </button>
        {active && <button onClick={skip}>Пропустить</button>}
        {(active || (q.state === "done" && !q.hidden)) && (
          <button onClick={remove}>
            <Trash2 size={16} />
            Удалить
          </button>
        )}
      </div>
      {q.days.length > 0 && active && (
        <small>
          Изменения относятся к одному дню.{" "}
          {q.plan
            ? "Расписание доступно в плане."
            : "Управление серией в разделе «Повторы»."}
        </small>
      )}
    </div>
  );
}

export function TaskGroups({
  rows,
  mode,
  plans,
  render,
}: {
  rows: Quest[];
  mode: number;
  plans: Plan[];
  render: (list: Quest[]) => React.ReactNode;
}) {
  if (!mode || !rows.length) return render(rows);
  const groups = new Map<string, Quest[]>();
  for (const q of rows) {
    const label =
      mode === 1
        ? q.undated
          ? "Без даты"
          : new Date(q.date + "T12:00").toLocaleDateString("ru", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })
        : mode === 2
          ? (plans.find((p) => p.id === q.plan)?.title ?? "Личные задачи")
          : mode === 3
            ? q.skill
            : difficulties[q.difficulty];
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label)!.push(q);
  }
  return Array.from(groups, ([title, items]) => (
    <section key={title}>
      <h3 className="taskGroupTitle">
        {title}
        <small>{items.length}</small>
      </h3>
      {render(items)}
    </section>
  ));
}

export function DaySummary({ rows, today }: { rows: Quest[]; today: string }) {
  const list = rows.filter(
    (q) =>
      !q.undated &&
      q.date === today &&
      (q.state === "open" || q.state === "done"),
  );
  const done = list.filter((q) => q.state === "done").length;
  return (
    <div className="daySummary">
      <div className="row">
        <b>{done === list.length ? "На сегодня всё" : "Готово за день"}</b>
        <span>
          {done} из {list.length}
        </span>
      </div>
      <progress
        max={list.length}
        value={done}
        aria-label="Выполнение задач за день"
      />
    </div>
  );
}
