import { quadrants, quadrant } from "./planner";
import { DateTime } from "./DateTime";
import { distributeWeights } from "./xp";
import { Check, ChevronDown } from "lucide-react";
import { useContext, useId, useRef, useEffect, useState } from "react";
import {
  AiEnabled,
  AiFeatures,
  AiError,
  assess,
  assessPlan,
  feedback,
  decompose,
  makePlan,
  questions,
  type Answer,
} from "./online";
import {
  stats,
  scales,
  difficulties,
  kinds,
  blank,
  rule,
  proposal,
  uid,
  type State,
  type Rule,
  type Proposal,
  type Plan,
} from "./model";
import { skills } from "./model";
import { assistant } from "./assistant";
import { draft } from "./storage";
import { split, consistency, amount, closedStageIssue } from "./domain";
export const days = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
export function Choice({
  label,
  list,
  value,
  change,
}: {
  label: string;
  list: string[];
  value: number;
  change: (n: number) => void;
}) {
  return <Picker label={label} list={list} selected={value} choose={change} />;
}

function Picker({
  label,
  list,
  selected,
  choose,
  edit,
}: {
  label: string;
  list: string[];
  selected: number;
  choose: (index: number) => void;
  edit?: { text: string; change: (value: string) => void };
}) {
  const id = useId(),
    root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const [query, search] = useState("");
  const indices = list
    .map((_, i) => i)
    .filter((i) => list[i].toLowerCase().includes(query.toLowerCase()));
  const expanded = active !== null && indices.length > 0;
  function close() {
    setActive(null);
    search("");
  }
  useEffect(() => {
    if (active === null) return;
    function outside(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) close();
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [active]);
  useEffect(() => {
    if (expanded) {
      document.getElementById(id)?.scrollIntoView({ block: "nearest" });
      document
        .getElementById(id + "-" + active)
        ?.scrollIntoView({ block: "nearest" });
    }
  }, [active, expanded, id]);
  function toggle() {
    if (expanded) close();
    else {
      search("");
      setActive(Math.max(0, selected));
    }
  }
  const props = {
    role: "combobox",
    "aria-label": label,
    "aria-expanded": expanded,
    "aria-controls": id,
    "aria-activedescendant":
      expanded && active !== -1 ? id + "-" + active : undefined,
    onBlur: close,
    onClick: toggle,
  };
  return (
    <div
      className="picker"
      ref={root}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          close();
          return;
        }
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          if (!expanded) {
            toggle();
            return;
          }
          const next =
            indices.indexOf(active) + (e.key === "ArrowDown" ? 1 : -1);
          setActive(indices[Math.max(0, Math.min(indices.length - 1, next))]);
        } else if (
          expanded &&
          (e.key === "Enter" || (!edit && e.key === " "))
        ) {
          e.preventDefault();
          if (active >= 0) choose(active);
          close();
        } else if (expanded && !edit && ["Home", "End"].includes(e.key)) {
          e.preventDefault();
          setActive(e.key === "Home" ? 0 : list.length - 1);
        }
      }}
    >
      {label}
      <div className="control">
        {edit ? (
          <input
            autoComplete="off"
            {...props}
            maxLength={160}
            value={edit.text}
            onChange={(e) => {
              edit.change(e.target.value);
              search(e.target.value);
              setActive(-1);
            }}
          />
        ) : (
          <button type="button" {...props}>
            {list[selected]}
          </button>
        )}
        <ChevronDown size={17} />
      </div>
      {expanded && (
        <div role="listbox" aria-label={label} id={id}>
          {indices.map((i) => (
            <div
              role="option"
              key={i}
              id={id + "-" + i}
              aria-selected={selected === i}
              className={active === i ? "highlight" : ""}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                choose(i);
                close();
              }}
            >
              {list[i]}
              {selected === i && <Check size={17} />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
export function Field({
  label,
  value,
  change,
  type = "text",
  list,
}: {
  label: string;
  value: string | number;
  change: (v: string) => void;
  type?: string;
  list?: string[];
}) {
  if (type === "date")
    return (
      <div>
        {label}
        <DateTime
          label={label}
          value={String(value)}
          change={change}
          optional={label !== "Дата" && label !== "Начало"}
        />
      </div>
    );
  if (list?.length)
    return (
      <Picker
        label={label}
        list={list}
        selected={list.indexOf(String(value))}
        choose={(i) => change(list[i])}
        edit={{ text: String(value), change }}
      />
    );
  return (
    <label>
      {label}
      <input
        autoComplete="off"
        type={type}
        maxLength={160}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  );
}
function Week({
  value,
  change,
}: {
  value: number[];
  change: (v: number[]) => void;
}) {
  return (
    <div className="week">
      {days.map((d, i) => (
        <button
          key={i}
          aria-pressed={value.includes(i)}
          className={value.includes(i) ? "primary" : ""}
          onClick={() =>
            change(
              value.includes(i) ? value.filter((n) => n !== i) : [...value, i],
            )
          }
        >
          {d}
        </button>
      ))}
    </div>
  );
}
type Edit = {
  s: State;
  r: Rule;
  set: (v: Rule) => void;
  plan?: boolean;
  locked?: boolean;
  base?: boolean;
  repeatable?: boolean;
};
function Editor({
  s,
  r,
  set,
  plan,
  locked,
  base,
  unscheduled,
  repeatable,
}: Edit & {
  unscheduled?: { value: boolean; change: (value: boolean) => void };
}) {
  const enabled = useContext(AiEnabled);
  const ai = __AI_TEST__ && enabled;
  const features = useContext(AiFeatures);
  const [failed, fail] = useState("");
  const [voted, vote] = useState(false);
  const [busy, wait] = useState(false);
  const latest = useRef<Pick<Edit, "r" | "set"> | null>(null);
  useEffect(() => {
    latest.current = { r, set };
    return () => {
      latest.current = null;
    };
  }, [r, set]);
  const [measured, setMeasured] = useState(r.target > 1);
  const dragWeights = useRef<number[] | null>(null);
  const patch = (p: Partial<Rule>) => {
    fail("");
    const next = { ...r, ...p };
    if (
      !locked &&
      (p.scale !== undefined ||
        p.difficulty !== undefined ||
        p.weights ||
        p.noXP !== undefined)
    ) {
      next.estimate = "manual";
      next.preliminary = false;
    } else if (
      !locked &&
      ai &&
      !next.noXP &&
      ((["title", "description", "unit", "target"] as const).some(
        (key) => key in p && p[key] !== r[key],
      ) ||
        (p.steps &&
          JSON.stringify(p.steps.map((t) => t.title)) !==
            JSON.stringify(r.steps?.map((t) => t.title))))
    ) {
      next.estimate = "pending";
      next.preliminary = true;
      vote(false);
    }
    set(next);
  };
  return (
    <>
      {!base && (
        <>
          <Field
            label="Название задачи"
            value={r.title}
            change={(title) => patch({ title })}
          />
          <label>
            Описание <span className="optionalHint">· необязательно</span>
            <textarea
              autoComplete="off"
              aria-label="Описание"
              value={r.description ?? ""}
              maxLength={2000}
              rows={3}
              onChange={(e) => patch({ description: e.target.value })}
            />
          </label>
          <TaskSteps r={r} patch={patch} />
          {__AI_TEST__ &&
            features.includes("decompose") &&
            !locked &&
            !r.steps?.length &&
            r.title.trim() && (
              <button
                disabled={busy}
                onClick={async () => {
                  wait(true);
                  fail("");
                  try {
                    const steps = await decompose(r);
                    if (latest.current?.r === r) patch({ steps });
                  } catch (error) {
                    if (latest.current?.r === r)
                      fail(
                        __AI_TEST__ && error instanceof AiError
                          ? error.message
                          : "Не удалось составить шаги.",
                      );
                  } finally {
                    wait(false);
                  }
                }}
              >
                Разбить на шаги с ИИ
              </button>
            )}
          {plan && (
            <Field
              label="Этап"
              value={r.stage}
              change={(stage) => patch({ stage })}
            />
          )}
          {unscheduled && (
            <label className="row">
              Без даты и оповещения
              <input
                autoComplete="off"
                type="checkbox"
                role="switch"
                checked={unscheduled.value}
                onChange={(e) => unscheduled.change(e.target.checked)}
              />
            </label>
          )}
          {!unscheduled?.value && (
            <div className="grid taskDates">
              <Field
                label="Дата"
                value={r.date}
                type="date"
                change={(date) => patch({ date })}
              />
              <div>
                Время
                <DateTime
                  time
                  label="Время"
                  value={r.time ?? ""}
                  change={(time) => patch({ time: time || undefined })}
                />
              </div>
            </div>
          )}
          {repeatable && !unscheduled?.value && (
            <Schedule r={r} patch={patch} />
          )}
          <button
            className="measureToggle"
            aria-expanded={measured}
            onClick={() => setMeasured(!measured)}
          >
            Объём по частям <ChevronDown size={16} />
          </button>
          {measured && (
            <div className="grid taskDates">
              <label>
                Количество
                <input
                  autoComplete="off"
                  type="number"
                  disabled={locked}
                  min={1}
                  max={100000}
                  value={r.target || ""}
                  onChange={(e) => patch({ target: Number(e.target.value) })}
                />
              </label>
              <Field
                label="Единица измерения"
                value={r.unit}
                change={(unit) => patch({ unit })}
              />
            </div>
          )}
        </>
      )}
      {!base && (
        <section className="priority">
          <label className="row">
            Матрица Эйзенхауэра
            <input
              type="checkbox"
              role="switch"
              checked={r.urgent !== undefined}
              onChange={(e) =>
                patch({ urgent: e.target.checked ? false : undefined })
              }
            />
          </label>
          {r.urgent !== undefined && (
            <div
              className="priorityChoices"
              role="group"
              aria-label="Квадрант матрицы"
            >
              {quadrants.map((title, i) => (
                <button
                  type="button"
                  key={title}
                  aria-pressed={quadrant(r) === i}
                  onClick={() =>
                    patch({ important: i < 2, urgent: i % 2 === 0 })
                  }
                >
                  {title}
                </button>
              ))}
            </div>
          )}
        </section>
      )}
      <fieldset disabled={locked}>
        <Choice
          label="Навык"
          list={skills.includes(r.skill) ? skills : [...skills, r.skill]}
          value={
            skills.includes(r.skill) ? skills.indexOf(r.skill) : skills.length
          }
          change={(i) => patch({ skill: skills[i] ?? r.skill })}
        />
        {!base && (
          <>
            {plan && <Schedule r={r} patch={patch} />}
            <div className="grid">
              <Choice
                label="Масштаб"
                list={scales}
                value={r.scale}
                change={(scale) => patch({ scale })}
              />
              <Choice
                label="Сложность"
                list={difficulties}
                value={r.difficulty}
                change={(difficulty) => patch({ difficulty })}
              />
            </div>
            {!r.noXP && (
              <button
                disabled={busy}
                onClick={async () => {
                  wait(true);
                  fail("");
                  try {
                    const result =
                      __AI_TEST__ && ai
                        ? await assess(r)
                        : await assistant.classify(r);
                    if (latest.current?.r === r)
                      latest.current.set({
                        ...result,
                        preliminary: ai && result.preliminary,
                        estimate: ai ? "ai" : "manual",
                      });
                  } catch (error) {
                    if (latest.current?.r === r)
                      fail(
                        __AI_TEST__ && error instanceof AiError
                          ? error.message
                          : "Проверь название, дату и параметры задачи.",
                      );
                  } finally {
                    wait(false);
                  }
                }}
              >
                {busy
                  ? "Оцениваю…"
                  : ai
                    ? "Оценить с ИИ"
                    : "Оценить по правилам"}
              </button>
            )}
            {!r.noXP && ai && r.estimate === "ai" && !locked && (
              <div>
                {voted ? (
                  <small>Отзыв сохранён</small>
                ) : (
                  <>
                    Оценка подходит?{" "}
                    {(["useful", "incorrect"] as const).map((v) => (
                      <button
                        key={v}
                        disabled={busy}
                        onClick={async () => {
                          wait(true);
                          try {
                            await feedback(v);
                            if (latest.current?.r === r) vote(true);
                          } catch {
                            fail("Не удалось сохранить отзыв.");
                          } finally {
                            wait(false);
                          }
                        }}
                      >
                        {v === "useful" ? "Да" : "Нет"}
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
            {r.preliminary && !locked && (
              <p>
                Оценка предварительная. Уточни результат в описании и оцени
                задачу ещё раз.
              </p>
            )}
          </>
        )}
        {failed && (
          <p className="validation" role="alert">
            {failed}
          </p>
        )}
        <div className="weights">
          <div className="xpSettings">
            <h3>Распределение XP</h3>
            <label>
              <input
                type="checkbox"
                role="switch"
                checked={!!r.noXP}
                onChange={(e) => patch({ noXP: e.target.checked })}
              />
              Без XP
            </label>
          </div>
          {r.noXP ? (
            <small>
              Выполнение сохранится в истории без начисления опыта.
              {plan && " Награды за этап и план начисляются отдельно."}
            </small>
          ) : (
            <>
              <div className="taskButtons weightTools">
                <button
                  type="button"
                  onClick={() => patch({ weights: r.weights.map(() => 20) })}
                >
                  Поровну
                </button>
                <small>Всего 100%</small>
              </div>
              <small>
                Остальные доли меняются автоматически. Нажми на характеристику,
                чтобы отдать ей все XP.
              </small>
              {r.weights.map((v, i) => (
                <div className="row" key={i}>
                  <button
                    type="button"
                    onClick={() =>
                      patch({
                        weights: r.weights.map((_, j) => (i === j ? 100 : 0)),
                      })
                    }
                  >
                    {stats[i]}
                  </button>
                  <input
                    autoComplete="off"
                    aria-label={stats[i]}
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={v}
                    aria-valuetext={v + "%"}
                    onPointerDown={() => {
                      dragWeights.current = r.weights;
                    }}
                    onPointerUp={() => {
                      dragWeights.current = null;
                    }}
                    onPointerCancel={() => {
                      dragWeights.current = null;
                    }}
                    onBlur={() => {
                      dragWeights.current = null;
                    }}
                    onChange={(e) =>
                      patch({
                        weights: distributeWeights(
                          dragWeights.current ?? r.weights,
                          i,
                          e.currentTarget.valueAsNumber,
                        ),
                      })
                    }
                  />
                  {v}%
                </div>
              ))}
            </>
          )}
        </div>
      </fieldset>
    </>
  );
}
function TaskSteps({
  r,
  patch,
}: {
  r: Rule;
  patch: (p: Partial<Rule>) => void;
}) {
  const steps = r.steps ?? [];
  const save = (next: typeof steps) => patch({ steps: next });
  return (
    <section className="checkEditor">
      {steps.map((step, i) => (
        <div className="row" key={i}>
          <input
            autoComplete="off"
            type="checkbox"
            role="switch"
            aria-label={"Отметка шага " + (i + 1)}
            checked={step.done}
            onChange={() =>
              save(steps.map((t, j) => (i === j ? { ...t, done: !t.done } : t)))
            }
          />
          <input
            autoComplete="off"
            aria-label={"Подзадача " + (i + 1)}
            placeholder="Название шага"
            value={step.title}
            maxLength={160}
            onChange={(e) =>
              save(
                steps.map((t, j) =>
                  i === j ? { ...t, title: e.target.value } : t,
                ),
              )
            }
          />
          <button
            aria-label={"Убрать шаг " + (i + 1)}
            onClick={() => save(steps.filter((_, j) => i !== j))}
          >
            ×
          </button>
        </div>
      ))}
      {steps.length < 60 && (
        <button
          onClick={(e) => {
            const section = e.currentTarget.parentElement!;
            save([...steps, { title: "", done: false }]);
            requestAnimationFrame(() =>
              section
                .querySelectorAll<HTMLInputElement>(
                  "input:not([type=checkbox])",
                )
                .item(steps.length)
                ?.focus(),
            );
          }}
        >
          + Подзадача
        </button>
      )}
      {!!steps.length && <small>Шаги входят в общую награду задачи.</small>}
    </section>
  );
}

function Schedule({
  r,
  patch,
}: {
  r: Rule;
  patch: (p: Partial<Rule>) => void;
}) {
  const update = (days: number[]) =>
    patch({ days, until: days.length ? r.until : "" });
  return (
    <section className="schedule">
      <b>Повторение</b>
      <small>Выбери дни недели или готовый вариант</small>
      <div className="repeatPresets">
        {[[], [0, 1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4]].map((set, i) => (
          <button
            key={i}
            aria-pressed={
              r.days.length === set.length &&
              set.every((v) => r.days.includes(v))
            }
            onClick={() => update(set)}
          >
            {["Один раз", "Ежедневно", "По будням"][i]}
          </button>
        ))}
      </div>
      <Week value={r.days} change={update} />
      {r.days.length > 0 && (
        <Field
          label="До даты включительно"
          type="date"
          value={r.until}
          change={(until) => patch({ until })}
        />
      )}
    </section>
  );
}
export function QuestForm({
  s,
  initial,
  save,
  locked,
  series,
  category,
  onDraft,
}: {
  s: State;
  series?: boolean;
  onDraft?: (rule: Rule, undated: boolean) => void;
  category?: "important" | "done";
  initial: Rule & { key?: string; plan?: string; undated?: boolean };
  save: (v: Rule, undated: boolean) => void;
  locked: boolean;
}) {
  const enabled = useContext(AiEnabled);
  const ai = __AI_TEST__ && enabled;
  const [invalid, mark] = useState(false);
  const [notice, notify] = useState("");
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [r, set] = useState<Rule>(initial);
  const [busy, wait] = useState(false);
  const points = amount(
    r,
    locked && "bonus" in initial ? Number(initial.bonus) : consistency(s),
  );
  const preview = split(points, r.weights);

  function update(next: Rule) {
    mark(false);
    set(next);
    onDraft?.(next, undated);
  }
  const [undated, setUndated] = useState(!!initial.undated);
  return (
    <>
      {series && (
        <p>
          Новое расписание заменит будущие повторы с сегодняшнего дня. История,
          отмеченные шаги и индивидуальные переносы сохранятся.
        </p>
      )}
      {category === "important" && r.important && (
        <p>Задача получит звезду и появится в списке «Важные».</p>
      )}
      {category === "done" && (
        <p>При сохранении задача сразу попадёт в «Готово».</p>
      )}
      <fieldset disabled={busy} style={{ display: "contents" }}>
        <div className="taskEditor">
          <Editor
            {...{ s, r, locked }}
            set={update}
            repeatable={!initial.key && category !== "done"}
            unscheduled={
              initial.plan || (initial.key && initial.days.length)
                ? undefined
                : {
                    value: undated,
                    change: (value) => {
                      const next = value
                        ? { ...r, time: undefined, days: [], until: "" }
                        : r;
                      set(next);
                      setUndated(value);
                      onDraft?.(next, value);
                    },
                  }
            }
          />
          {initial.key && initial.days.length > 0 && (
            <p>Изменения затронут только это повторение.</p>
          )}
        </div>
      </fieldset>
      {notice && <p role="status">{notice}</p>}
      <div className="impact" aria-live="polite">
        <b>
          {r.noXP
            ? "За выполнение · Без XP"
            : "За выполнение · " + points + " XP"}
        </b>
        {!r.noXP && (
          <small>
            {preview
              .map((v, i) => (v ? stats[i] + " +" + v : ""))
              .filter(Boolean)
              .join(" · ")}
            {initial.plan ? " · Дисциплина +5" : ""}
          </small>
        )}
        {locked && (
          <small>После первой отметки награда и цель закреплены.</small>
        )}
      </div>
      {invalid && (
        <p role="alert" className="validation">
          {rule
            .safeParse(r)
            .error?.issues.map(
              (issue) =>
                ({
                  title: "Введи название задачи",
                  steps: "Заполни названия подзадач или убери пустые строки",
                  skill: "Заполни навык",

                  target: "Укажи целое количество от 1 до 100 000",
                  unit: "Укажи единицу измерения",
                  date: "Проверь дату",
                  weights: "Сумма весов должна быть 100%",
                })[String(issue.path[0])] ?? "Проверь даты начала и окончания",
            )
            .join(". ")}
        </p>
      )}
      <button
        className="primary full"
        disabled={busy}
        onClick={async () => {
          const result = rule.safeParse(r);
          if (!result.success) {
            mark(true);
            requestAnimationFrame(() =>
              document
                .querySelector<HTMLElement>(".validation")
                ?.scrollIntoView({ block: "center" }),
            );
            return;
          }
          wait(true);
          try {
            let value = result.data;
            if (
              __AI_TEST__ &&
              ai &&
              !locked &&
              !value.noXP &&
              (value.estimate === "pending" ||
                (!initial.key && !series && !value.estimate))
            ) {
              notify("Оцениваю задачу…");
              try {
                value = await assess(value);
              } catch (error) {
                if (!mounted.current) return;
                notify(
                  (error instanceof AiError
                    ? error.message
                    : "ИИ недоступен.") +
                    " Можно сохранить с локальной оценкой.",
                );
                set({ ...value, estimate: "manual", preliminary: true });
                return;
              }
            }
            if (mounted.current) {
              notify("");
              await save(value, undated);
            }
          } finally {
            wait(false);
          }
        }}
      >
        {busy
          ? "Сохраняю…"
          : r.noXP
            ? "Сохранить · Без XP"
            : r.estimate === "pending" && ai
              ? "Оценить и сохранить"
              : "Сохранить · " + points + " XP"}
      </button>
    </>
  );
}
export function Builder({
  s,
  initial,
  save,
  cache,
}: {
  s: State;
  initial?: Plan;
  save: (v: Proposal) => void;
  cache: string;
}) {
  const features = useContext(AiFeatures);
  const ai = __AI_TEST__ && features.includes("plan");
  const operation = useRef<string>(crypto.randomUUID());
  const [answers, respond] = useState<Answer[]>([]);
  const [waiting, wait] = useState("");
  const [p, set] = useState(initial ?? blank),
    [preview, show] = useState(false),
    [attempt, retry] = useState(0),
    [issue, warn] = useState(""),
    [ready, load] = useState(false),
    [change, choose] = useState(0);
  useEffect(() => {
    let active = true;
    warn("");
    draft(cache)
      .then((v) => {
        if (!active) return;
        if (v)
          set({
            ...v,
            rules: v.rules.map((rule: Rule) => ({
              ...rule,
              activity: rule.activity?.trim() || "Дело",
              skill: rule.skill?.trim() || skills[0],
            })),
          });
        load(true);
      })
      .catch(() => {
        if (active)
          warn("Не удалось открыть черновик. Проверь доступ к хранилищу.");
      });
    return () => {
      active = false;
    };
  }, [cache, attempt]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [preview]);
  useEffect(() => {
    if (ready) draft(cache, p).catch(() => alert("Черновик не сохранён"));
  }, [p, ready]);
  const patch = (v: Partial<Proposal>) => {
    operation.current = crypto.randomUUID();
    respond([]);
    set({ ...p, ...v });
    show(false);
  };
  const update = (i: number, r: Rule) =>
    patch({ rules: p.rules.map((old, j) => (j === i ? r : old)) });
  const changes = ["Сделать легче", "Сделать сложнее", "Перенести на неделю"];
  async function build(mode: number) {
    if (waiting) return;
    wait("Готовлю план…");
    warn("");
    try {
      const title = p.title.trim() || p.goal.trim();
      const input = { ...p, title, goal: p.goal.trim() || title };
      if (
        !title ||
        !input.start ||
        !input.minutes ||
        (input.end && input.end < input.start)
      )
        throw Error();
      if (
        ai &&
        features.includes("questions") &&
        mode === 1 &&
        !answers.length
      ) {
        wait("Проверяю, что нужно уточнить…");
        const missing = await questions(input, operation.current);
        if (missing.length) {
          respond(missing);
          return;
        }
      }
      if (
        (ai && mode === 1) ||
        (__AI_TEST__ &&
          features.includes("revise") &&
          mode === 2 &&
          change !== 2)
      )
        wait(
          "Составляю задачи и рассчитываю XP. Это может занять до 2,5 минут.",
        );
      const result =
        (__AI_TEST__ && ai && mode === 1) ||
        (__AI_TEST__ &&
          features.includes("revise") &&
          mode === 2 &&
          change !== 2)
          ? await makePlan(
              input,
              answers,
              mode === 2 ? changes[change] : undefined,
              mode === 2 ? undefined : operation.current,
            )
          : mode === 1 || mode === 3
            ? await assistant.plan({ draft: input })
            : await assistant.revise({ draft: p, change: changes[change] });
      patch(result);
      const conflict = closedStageIssue(initial, result);
      if (conflict) return warn(conflict);
      show(true);
    } catch (error) {
      if (__AI_TEST__ && error instanceof AiError && error.code === "expired") {
        operation.current = crypto.randomUUID();
        respond([]);
      }
      warn(
        __AI_TEST__ && error instanceof AiError
          ? error.message
          : "Проверь название, параметры, веса и доступные дни.",
      );
    } finally {
      wait("");
    }
  }
  if (!ready)
    return issue ? (
      <>
        <p className="validation" role="alert">
          {issue}
        </p>
        <button onClick={() => retry(attempt + 1)}>Попробовать снова</button>
      </>
    ) : (
      <p role="status">Загрузка черновика…</p>
    );
  return preview ? (
    <>
      <h2>{p.title}</h2>
      {issue && <p role="status">{issue}</p>}
      <p>
        {p.goal} · {kinds[p.type]} · {p.minutes} мин
      </p>
      {p.rules.map((r) => (
        <article key={r.id}>
          <small>
            {r.stage} · {r.date} {r.days.map((i) => days[i]).join(" ")}
          </small>
          <h3>{r.title}</h3>
          {r.description && <p>{r.description}</p>}
          {r.preliminary && <small>Предварительная оценка · </small>}
          {r.target} {r.unit} · {r.noXP ? "Без XP" : amount(r, 1) + " XP"}
          {!r.noXP &&
            r.weights.map((v, i) =>
              v ? " · " + stats[i] + " " + v + "%" : "",
            )}
        </article>
      ))}
      <button onClick={() => show(false)}>Исправить</button>{" "}
      <button className="primary" onClick={() => save(p)}>
        Утвердить план
      </button>
    </>
  ) : (
    <fieldset disabled={Boolean(waiting)} style={{ display: "contents" }}>
      <Field
        label="Название плана"
        value={p.title}
        change={(title) => patch({ title })}
      />
      <Choice
        label="Тип"
        list={kinds}
        value={p.type}
        change={(type) => patch({ type })}
      />
      <Field
        label="Какого результата хочешь достичь?"
        value={p.goal}
        change={(goal) => patch({ goal })}
      />
      <Editor s={s} r={p.rules[0]} base set={(r) => update(0, r)} />
      <Field
        label={
          p.rules[0].weights[0]
            ? "Опыт и ограничения активности"
            : "Что уже умеешь в области «" + p.rules[0].skill + "»?"
        }
        value={p.level}
        change={(level) => patch({ level })}
      />
      <div className="grid">
        <Field
          label="Начало"
          type="date"
          value={p.start}
          change={(start) =>
            patch({
              start,
              rules: p.rules.map((r) =>
                r.date === p.start ? { ...r, date: start } : r,
              ),
            })
          }
        />
        <Field
          label="Срок по желанию"
          type="date"
          value={p.end}
          change={(end) => patch({ end })}
        />
      </div>
      <Field
        label="Минут за занятие"
        type="number"
        value={p.minutes}
        change={(v) => patch({ minutes: +v })}
      />
      <small>Предпочтительные дни занятий</small>
      <Week
        value={p.days}
        change={(days) =>
          patch({
            days,
            rules: p.rules.map((r) => (p.type === 1 ? { ...r, days } : r)),
          })
        }
      />
      <article>
        <p>
          {ai
            ? "ИИ учтёт цель, опыт и расписание."
            : "Работают локальные правила."}{" "}
          Генерация заменит задачи черновика.
        </p>
        {ai &&
          answers.map(({ question, answer }, i) => (
            <Field
              key={i}
              label={question}
              value={answer}
              change={(value) =>
                respond(
                  answers.map((entry, j) =>
                    i === j ? { ...entry, answer: value } : entry,
                  ),
                )
              }
            />
          ))}
        <button
          disabled={ai && answers.some((item) => !item.answer.trim())}
          onClick={() => build(1)}
        >
          {ai
            ? answers.length
              ? "Составить по ответам"
              : "Составить с ИИ"
            : "Составить по правилам"}
        </button>
        {ai && issue && (
          <button onClick={() => build(3)}>Составить по правилам</button>
        )}
        {waiting && <p role="status">{waiting}</p>}
        {issue && (
          <p className="validation" role="alert">
            {issue}
          </p>
        )}
        <Choice
          label="Предложить изменения"
          value={change}
          list={changes}
          change={choose}
        />
        <button onClick={() => build(2)}>
          {change === 2
            ? "Перенести на неделю"
            : __AI_TEST__ && features.includes("revise")
              ? "Скорректировать с ИИ"
              : "Скорректировать по правилам"}
        </button>
      </article>
      <h2>Этапы и задачи</h2>
      {p.rules.map((r, i) => (
        <details key={r.id} open={p.rules.length === 1}>
          <summary>{r.title || "Новая задача"}</summary>
          <Editor s={s} plan r={r} set={(q) => update(i, q)} />
          {p.rules.length > 1 && (
            <button
              onClick={() => patch({ rules: p.rules.filter((v) => v !== r) })}
            >
              Убрать задачу
            </button>
          )}
        </details>
      ))}
      <button
        onClick={() =>
          patch({
            rules: [
              ...p.rules,
              {
                ...p.rules[0],
                noXP: true,
                urgent: undefined,
                important: false,
                stage:
                  p.rules.find(
                    (r) => !initial?.finished.includes(r.stage.trim()),
                  )?.stage ?? "",
                id: uid(),
                title: "",
                date: p.start,
                steps: [],
                time: undefined,
                days: p.days,
              },
            ],
          })
        }
      >
        + Задача
      </button>
      <button
        onClick={() => {
          if (confirm("Сбросить изменения черновика?"))
            patch(initial ?? blank());
        }}
      >
        Сбросить черновик
      </button>
      <button
        className="primary full"
        onClick={async () => {
          const v = proposal.safeParse(p);
          if (!v.success)
            return alert(
              "Укажите название, цель, время 1–1440 мин и заполните все задачи в пределах срока. Проверьте сумму весов 100%.",
            );
          const conflict = closedStageIssue(initial, v.data);
          if (conflict) return alert(conflict);
          if (
            __AI_TEST__ &&
            features.includes("score") &&
            v.data.rules.some((r) => !r.noXP && r.estimate === "pending")
          ) {
            wait("Оцениваю изменённые задачи…");
            try {
              v.data.rules = await assessPlan(v.data.rules);
            } catch (error) {
              warn(
                error instanceof AiError
                  ? error.message
                  : "ИИ недоступен. Проверь оценки.",
              );
            } finally {
              wait("");
            }
          }
          set(v.data);
          const assessmentConflict = closedStageIssue(initial, v.data);
          if (assessmentConflict) return alert(assessmentConflict);
          show(true);
        }}
      >
        Предпросмотр
      </button>
    </fieldset>
  );
}
