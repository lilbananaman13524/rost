import { Install } from "./Install";
import { DateTime } from "./DateTime";
import "./validation";
import { Backups, useBackups } from "./Backups";
import { Cloud } from "./cloud";
import AiStats from "./AiStats";
import { copyRule, personalTemplates } from "./planner";
import {
  byId as wardrobeItems,
  categories as wardrobeCategories,
} from "./wardrobe/catalog";
import { assetURL } from "./avatars/library";
import { RoomEditor } from "./room/RoomEditor";
import Studio from "./Studio";
import { createRoot } from "react-dom/client";
import {
  type CSSProperties,
  useRef,
  useContext,
  useLayoutEffect,
  useEffect,
  useState,
  lazy,
  Suspense,
} from "react";
import { FloorPlan } from "./room/FloorPlan";
import {
  House,
  ListChecks,
  Layers,
  ChartNoAxesColumn,
  UserRound,
  Star,
  CalendarDays,
  Search,
  ListFilter,
  X,
  Check,
  ChevronDown,
  HeartPulse,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Armchair,
  History,
  Gift,
  CircleUserRound,
  Moon,
  Volume2,
  Activity,
  Box,
  LoaderCircle,
  ArrowRight,
  Dumbbell,
  Palette,
  Brain,
  BookOpen,
  MessagesSquare,
  Target,
  Trophy,
  Sprout,
  Pencil,
} from "lucide-react";
import {
  type State,
  type Rule,
  rule as taskSchema,
  type Plan,
  type Quest,
  day,
  shift,
  options,
  stats,
  task,
  uid,
  weekday,
  kinds,
  difficulties,
} from "./model";
import {
  modify,
  draft,
  replace,
  backup,
  restore,
  openProfile,
  erase,
} from "./storage";
import {
  scheduleTask,
  stopRoutine,
  moveTask,
  setTaskState,
  tickStep,
  requireTask,
  remainingXP,
  complete,
  level,
  totals,
  record,
  rewards,
  thresholds,
  extras,
  extraRequirements,
  unlocked,
  expand,
  savePlan,
  clearFuture,
  finish,
  consistency,
  amount,
} from "./domain";
import { Builder, QuestForm, Choice, Field, days } from "./Forms";
import { assistant } from "./assistant";
import {
  AiEnabled,
  AiFeatures,
  analyzeProgress,
  AiError,
  assess,
  useAiStatus,
} from "./online";
import {
  DaySummary,
  TaskActions,
  TaskGroups,
  TaskMenu,
  TaskSort,
  sortTasks,
  type TaskOrder,
  PlanList,
  QuickTask,
  groupTasks,
  type Category,
} from "./Tasks";
import "./style.css";
import "./interface.css";
import "./planner.css";
import "./controls.css";
import "./avatars/portrait.css";
const Portrait = lazy(() => import("./avatars/Portrait"));
const Scene = lazy(() => import("./Scene"));
const tabs = ["Мир", "Задачи", "Планы", "Прогресс", "Профиль"];
const icons = [House, ListChecks, Layers, ChartNoAxesColumn, UserRound];
const format = (v: string) =>
  new Date(v.length === 10 ? v + "T12:00" : v).toLocaleDateString("ru", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
const panels = [
  "Редактор аватара",
  "Комната",
  "План",
  "Задача",
  "Самочувствие",
  "История пути",
  "Коллекция",
  "Достижение",
  "Награда",
  "Награды впереди",
  "Настройки",
];
const statIcons = [
  Dumbbell,
  Palette,
  Brain,
  BookOpen,
  MessagesSquare,
  Target,
  Sprout,
];
function remember(s: State, r: Rule) {
  if (!s.skills.includes(r.skill)) s.skills.push(r.skill);
  if (!s.activities.includes(r.activity)) s.activities.push(r.activity);
}
function chime() {
  try {
    const ctx = new AudioContext(),
      osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    gain.gain.value = 0.08;
    osc.frequency.value = 523;
    osc.frequency.setValueAtTime(784, ctx.currentTime + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.onended = () => ctx.close();
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
  } catch (e) {
    console.warn(e);
  }
}
function ProgressAdvice({
  total,
  completed,
}: {
  total: number;
  completed: number;
}) {
  const enabled = useContext(AiFeatures).includes("progress");
  const [busy, wait] = useState(false),
    [message, show] = useState("");
  if (!enabled || !total) return null;
  return (
    <article>
      <b>
        Выполнено {completed} из {total}
      </b>
      <p>Для совета ИИ получит только эти два числа.</p>
      {message ? (
        <p role="status">{message}</p>
      ) : (
        <button
          disabled={busy}
          onClick={async () => {
            wait(true);
            try {
              const result = await analyzeProgress(completed, total);
              show(result.summary + " " + result.next);
            } catch (e) {
              show(
                e instanceof AiError ? e.message : "Не удалось получить совет.",
              );
            } finally {
              wait(false);
            }
          }}
        >
          {busy ? "Анализирую…" : "Получить совет с ИИ"}
        </button>
      )}
    </article>
  );
}
function Root({ initial }: { initial: State }) {
  const features = useAiStatus();
  const ai = features.includes("score");
  return (
    <AiFeatures.Provider value={features}>
      <AiEnabled.Provider value={ai}>
        <App initial={initial} enabled={ai} />
      </AiEnabled.Provider>
    </AiFeatures.Provider>
  );
}
function App({ initial, enabled }: { initial: State; enabled?: boolean }) {
  const ai = __AI_TEST__ && enabled;
  const [backupCode, setBackupCode] = useState("");
  const [importFile, setImportFile] = useState<File>();
  type Setting = "dark" | "sound" | "reduce" | "lite";
  const [saved, set] = useState(initial);
  const [pending, setPending] = useState<Partial<Pick<State, Setting>>[]>([]);
  const s: State = Object.assign({}, saved, ...pending);
  const copies = useBackups(s.step === 2);
  async function changeSetting(key: Setting, checked: boolean) {
    // Keep later taps visible while earlier IndexedDB transactions complete.
    const change = { [key]: checked };
    setPending((queue) => [...queue, change]);
    await commit((draft) => {
      draft[key] = checked;
    });
    setPending((queue) => queue.filter((entry) => entry !== change));
  }
  const [beforeReward, setBeforeReward] = useState<number[]>([]),
    [tab, go] = useState(0),
    [panel, open] = useState(-1),
    [date, pick] = useState(day),
    [avatarDraft, editAvatar] = useState<State | null>(null),
    [ratingTime, startRating] = useState(""),
    [worldDraft, setWorldDraft] = useState<string | null>(null),
    [key, focus] = useState(""),
    [id, planId] = useState(""),
    [item, select] = useState(""),
    [mood, rate] = useState([0, 0, 0]),
    [name, rename] = useState(s.user),
    [today, tick] = useState(day);
  const filter = s.plans.findIndex((p) => p.id === s.filters?.plan) + 1,
    stat = s.filters?.stat ?? 0;
  const current = s.plans.find((p) => p.id === id),
    quest = s.quests.find((q) => q.key === key);
  const cache = "draft-" + id;
  const [notice, notify] = useState<{
    text: string;
    error: boolean;
    reward?: boolean;
  } | null>(null);
  useEffect(() => {
    if (!notice || notice.error) return;
    const timer = setTimeout(() => notify(null), notice.reward ? 6500 : 2600);
    return () => clearTimeout(timer);
  }, [notice]);
  function report(text: string, error = false) {
    notify({ text, error });
  }
  async function commit(
    change: (state: State) => void,
    close = false,
    reward = false,
  ) {
    try {
      const updated = await modify(change);
      set(updated);
      if (close) open(-1);
      if (reward) {
        setBeforeReward(values);
        const event = updated.events.at(-1)!;
        if (updated.sound && event.xp.some(Boolean)) chime();
        const changed = updated.quests.find((q) => q.key === event.source);
        if (changed) {
          const after = totals(updated);
          const gains = event.xp
            .map((v, i) => (v ? stats[i] + " +" + v : ""))
            .filter(Boolean);
          const rises = after
            .map((v, i) =>
              level(v).n > level(values[i]).n
                ? stats[i] + " · ур. " + level(v).n
                : "",
            )
            .filter(Boolean);
          notify({
            error: false,
            reward: !changed.noXP,
            text: [
              changed.state === "done"
                ? "Выполнено"
                : "Прогресс " + changed.progress + "/" + changed.target,
              changed.noXP ? "Без XP" : "",
              ...gains.map((v) => v + " XP"),
              ...rises,
              ...event.items.map(
                (item) => wardrobeItems.get(item)?.title ?? item,
              ),
            ]
              .filter(Boolean)
              .join(" · "),
          });
        } else open(8);
      }
      return true;
    } catch (e) {
      console.error("Profile update failed");
      report(
        e instanceof Error && e.name === "Error"
          ? e.message
          : "Не удалось сохранить данные. Проверьте поля и доступ к хранилищу.",
        true,
      );
      return false;
    }
  }
  useEffect(() => {
    const timer = setInterval(() => {
      if (day() !== today) {
        tick(day());
        pick(day());
        commit(() => {});
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [today]);
  const returnPoint = useRef({ tab, top: 0 });
  useLayoutEffect(() => {
    startRating("");
    setWorldDraft(null);
    const previous = returnPoint.current;
    window.scrollTo(0, panel < 0 && previous.tab === tab ? previous.top : 0);
    if (panel < 0 && s.step === 2) {
      const rememberPosition = () => {
        returnPoint.current = { tab, top: window.scrollY };
      };
      rememberPosition();
      window.addEventListener("scroll", rememberPosition);
      return () => window.removeEventListener("scroll", rememberPosition);
    }
  }, [tab, panel, s.step]);
  const values = totals(s),
    owned = unlocked(s);
  function view(i: string) {
    select(i);
    open(7);
  }
  function scene() {
    if (s.lite) return <FloorPlan s={s} select={view} />;
    return (
      <Suspense
        fallback={
          <span role="status" className="loading">
            <LoaderCircle />
            Загрузка мира…
          </span>
        }
      >
        <Scene s={s} select={view} />
      </Suspense>
    );
  }
  function openEditor() {
    rename(s.user);
    editAvatar(s);
    open(0);
  }
  function setup(avatar: boolean) {
    if (!avatar)
      return (
        <RoomEditor
          s={s}
          close={() => open(-1)}
          save={(draft) =>
            commit((d) => {
              d.room = draft.room;
              d.roomColors = draft.roomColors;
              d.roomVariants = draft.roomVariants;
              d.roomKit = draft.roomKit;
              d.slots = draft.slots;
              d.decor = draft.decor;
              d.look = draft.look;
              if (d.step === 1) {
                d.step = 2;
                record(
                  d,
                  "Создана комната · " + options.Планировка[d.look[10]],
                );
              }
            }, true)
          }
        />
      );
    const editing = panel === 0 && avatarDraft;
    function update(change: (d: State) => void) {
      if (!editing) return commit(change);
      editAvatar((previous) => {
        if (!previous) return null;
        const next = {
          ...previous,
          appearance: { ...previous.appearance },
          look: [...previous.look],
        };
        change(next);
        return next;
      });
    }
    return (
      <>
        <Studio
          key={String(avatar)}
          avatar={avatar}
          s={editing || s}
          commit={update}
          preview={(focus, example) => (
            <Suspense
              fallback={
                <div className="scene portrait loading" role="status">
                  Загрузка аватара…
                </div>
              }
            >
              <Portrait
                focus={focus}
                s={example ?? (editing || s)}
                sample={!!example}
              />
            </Suspense>
          )}
        >
          {avatar && (
            <Field
              label="Имя аватара"
              value={name}
              change={(v) => {
                rename(v);
                if (!editing && v.trim())
                  commit((d) => {
                    d.user = v.trim();
                  });
              }}
            />
          )}
          {!editing && (
            <button
              disabled={!name.trim()}
              className="primary full"
              onClick={() => {
                commit((d) => {
                  if (d.step !== 0) return;
                  d.step++;
                  record(d, "Выбран аватар · " + d.user);
                }, true);
              }}
            >
              Выбрать комнату <ArrowRight size={19} />
            </button>
          )}
        </Studio>
      </>
    );
  }
  function bar(i: number) {
    const Icon = statIcons[i];
    const l = level(values[i]);
    const previous = level(beforeReward[i] ?? 0);
    const initial = previous.n === l.n && l.x ? previous.x / l.x : 0;
    return (
      <section className="xp" key={i} data-stat={i}>
        <div className="row">
          <b>
            <Icon size={18} aria-hidden="true" />
            {stats[i]} · {l.n}
          </b>
          <small>
            {l.x} / {l.need} XP
          </small>
        </div>
        <div
          className="track"
          role="progressbar"
          aria-label={stats[i]}
          aria-valuenow={l.x}
          aria-valuemax={l.need}
        >
          <div
            style={
              {
                width: (l.x / l.need) * 100 + "%",
                "--initial": initial,
              } as CSSProperties
            }
          />
        </div>
      </section>
    );
  }
  const [category, choose] = useState<Category | "calendar">("all");
  const [query, search] = useState("");
  const [searchOpen, showSearch] = useState(false);
  const [sorting, setSorting] = useState<{
    order: TaskOrder;
    descending: boolean;
  }>({
    order: "createdAt",
    descending: true,
  });
  const [grouping, groupBy] = useState(0);
  const [difficultyFilter, filterDifficulty] = useState(0);
  const [matrix, setMatrix] = useState(false);
  const [templatesOpen, showTemplates] = useState(false);
  const [copying, copyMode] = useState(false);
  const [routineId, editRoutine] = useState("");
  const [filtersOpen, showFilters] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const viewCategory = tab === 1 ? category : "all";
  const [draftDate, setDraftDate] = useState(day);
  const [scheduled, schedule] = useState<string>();
  const [draftRule, setDraftRule] = useState<
    (Rule & { undated: boolean }) | null
  >(null);
  function clearTaskDraft() {
    copyMode(false);
    editRoutine("");
    setDraftRule(null);
    setDraftTitle("");
    schedule(undefined);
  }
  function useTemplate(source: Rule, series = "", habit = false) {
    if (
      (draftRule || (draftTitle.trim() && !habit)) &&
      !confirm("Заменить текущий черновик?")
    )
      return;
    const due = series
      ? source.date > today
        ? source.date
        : today
      : viewCategory === "calendar"
        ? date
        : viewCategory === "next"
          ? shift(today, 1)
          : today;
    const template = habit ? source : copyRule(source, due);
    const next = {
      ...template,
      date: due,
      days: series ? source.days : template.days,
      until: series ? source.until : "",
      undated: false,
    };
    setDraftRule(next);
    setDraftTitle(next.title);
    copyMode(true);
    editRoutine(series);
    showTemplates(false);
    newTask(undefined, next.title, due, true);
  }
  function newTask(q?: Quest, title = "", due = today, fromTemplate = false) {
    if (!fromTemplate && !draftRule) {
      copyMode(false);
      editRoutine("");
    }
    if (!q) {
      setDraftDate(due);
      setDraftTitle(title);
    }
    focus(q?.key || "");
    open(3);
  }
  function newPlan(p?: Plan) {
    planId(p?.id || "");
    open(2);
  }
  function check(q: Quest, value = q.target) {
    commit((d) => complete(d, q.key, value), false, true);
  }
  async function showTasks(plan?: Plan) {
    if (
      await commit((d) => {
        d.filters = { plan: plan?.id ?? "", stat: 0 };
      })
    ) {
      filterDifficulty(0);
      groupBy(0);
      choose(plan?.status === "done" ? "done" : "all");
      search("");
      go(1);
    }
  }
  function createTask(
    d: State,
    rule: Rule,
    undated: boolean,
    important: boolean,
  ) {
    remember(d, rule);
    if (routineId) {
      if (rule.date < today || !rule.days.length)
        throw Error(
          "Для обновления расписания выбери дни с сегодняшней даты или позже",
        );
      rule = { ...rule, id: routineId };
      stopRoutine(d, routineId, true);
    }
    const added = scheduleTask(d, rule, undated, rule.important ?? important);
    if (viewCategory === "done" && !copying && added)
      complete(d, added.key, added.target);
    if (tab === 1) d.filters = { plan: "", stat: 0 };
  }
  function afterCreate(due: string, undated: boolean, repeated = false) {
    filterDifficulty(0);
    copyMode(false);
    editRoutine("");
    clearTaskDraft();
    search("");
    showSearch(false);
    if (repeated && tab === 1) {
      choose("habit");
      return;
    }
    if (
      viewCategory === "archive" ||
      viewCategory === "habit" ||
      (copying && ["done", "important"].includes(viewCategory))
    )
      choose("all");
    if (viewCategory === "undated" && !undated && due === today) {
      choose("today");
      return;
    }
    if (!undated && viewCategory === "today" && due > today) {
      choose("next");
      return;
    }
    if (viewCategory === "calendar" && !undated) pick(due);

    if (
      undated &&
      ["calendar", "today", "scheduled", "next"].includes(viewCategory)
    )
      choose("undated");
    if (
      !undated &&
      (viewCategory === "undated" ||
        (viewCategory === "today" && due !== today) ||
        (viewCategory === "next" && due <= today))
    )
      choose("scheduled");
  }
  async function updateEstimate(rule: Rule) {
    if (!__AI_TEST__) return;
    try {
      const { scale, difficulty, weights, preliminary } = await assess(rule);
      await commit((d) => {
        const apply = (item: Rule) => {
          if (
            item.id === rule.id &&
            !item.noXP &&
            item.preliminary &&
            item.estimate === "pending" &&
            item.title === rule.title &&
            item.description === rule.description &&
            item.target === rule.target &&
            item.unit === rule.unit
          )
            Object.assign(item, {
              scale,
              difficulty,
              weights,
              preliminary,
              estimate: "ai",
            });
        };
        for (const q of d.quests)
          if (
            !q.plan &&
            !q.progress &&
            q.state === "open" &&
            !q.customized &&
            q.updatedAt === q.createdAt
          )
            apply(q);
        for (const routine of d.routines ?? []) apply(routine.rule);
      });
    } catch (error) {
      report(
        (error instanceof AiError ? error.message : "ИИ недоступен.") +
          " Сохранена предварительная оценка.",
        true,
      );
    }
  }
  async function quickAdd(title: string, due: string, withoutDate?: boolean) {
    try {
      const rule = await assistant.classify({
        ...task(due),
        title,
        skill: "Личные задачи",
        activity: "Дело",
      });
      if (viewCategory === "habit") rule.days = [0, 1, 2, 3, 4, 5, 6];
      let failedEstimate = "";
      if (__AI_TEST__ && ai && viewCategory === "done") {
        try {
          Object.assign(rule, await assess(rule));
        } catch (error) {
          failedEstimate =
            error instanceof AiError ? error.message : "ИИ недоступен.";
        }
      } else if (__AI_TEST__ && ai) {
        rule.preliminary = true;
        rule.estimate = "pending";
      }
      const undated =
        withoutDate ??
        ["all", "undated", "important", "done"].includes(viewCategory);
      const saved = await commit(
        (d) => createTask(d, rule, undated, viewCategory === "important"),
        false,
        viewCategory === "done",
      );
      if (saved) {
        if (__AI_TEST__ && ai && viewCategory !== "done")
          void updateEstimate(rule);
        afterCreate(due, undated, !!rule.days.length);
        if (viewCategory !== "done" || failedEstimate)
          report(
            failedEstimate
              ? failedEstimate + " Задача выполнена. XP рассчитаны локально."
              : viewCategory === "done"
                ? "Задача выполнена"
                : "Задача добавлена",
          );
      }
      return saved;
    } catch (error) {
      console.error("Task creation failed");
      report("Не удалось оценить задачу. Попробуй ещё раз.", true);
      return false;
    }
  }
  function taskList(rows: Quest[], filtered: boolean) {
    const bonus = consistency(s);
    return (
      <>
        {!rows.length && (
          <div className="empty">
            <ListChecks />
            <b>
              {filtered ? "Задач не найдено" : "В этом списке пока нет задач"}
            </b>
            <small>
              {filtered
                ? "Попробуй изменить запрос или фильтры."
                : viewCategory === "archive"
                  ? "Здесь появятся пропущенные и удалённые задачи."
                  : "Введи название в поле «Новая задача»."}
            </small>
          </div>
        )}
        {rows.map((q) => {
          const p = s.plans.find((v) => v.id === q.plan),
            active =
              q.state === "open" &&
              (!p || (p.status === "active" && !p.finished.includes(q.stage)));
          const gains = remainingXP(q, bonus);
          const remaining = gains.slice(0, 5).reduce((a, b) => a + b, 0);
          const canRestore =
            (q.hidden && q.state === "done") ||
            ((q.state === "skip" || q.hidden) &&
              (!p || (p.status === "active" && !p.finished.includes(q.stage))));
          return (
            <article className="taskRow" data-state={q.state} key={q.key}>
              <div className="row">
                <button
                  aria-label="Выполнить"
                  title={active ? "Выполнить задачу" : undefined}
                  disabled={!active}
                  className={"check " + (q.state === "done" ? "primary" : "")}
                  onClick={() => check(q)}
                >
                  {q.state === "done" && <Check size={17} />}
                </button>
                <div className="grow">
                  <b>{q.title}</b>
                  {q.description && (
                    <small className="taskDescription">{q.description}</small>
                  )}
                  <small>
                    {q.undated
                      ? "Без даты"
                      : (q.date === today
                          ? "Сегодня"
                          : q.date === shift(today, 1)
                            ? "Завтра"
                            : format(q.date)) + (q.time ? " · " + q.time : "")}
                    {!!q.days.length && " · ↻"}
                    {active && !q.undated && q.date < today && (
                      <span className="late"> · Ранее</span>
                    )}
                    {p && " · " + p.title}
                    {q.target > 1 && ` · ${q.progress}/${q.target} ${q.unit}`}
                  </small>
                </div>
                {active && (
                  <button
                    className="taskStar"
                    aria-label="Важная задача"
                    aria-pressed={!!q.important}
                    onClick={() =>
                      commit((d) => {
                        const target = d.quests.find((v) => v.key === q.key);
                        if (target?.state === "open") {
                          target.customized = true;
                          target.important = !target.important;
                          target.updatedAt = new Date().toISOString();
                        }
                      })
                    }
                  >
                    <Star
                      size={19}
                      fill={q.important ? "currentColor" : "none"}
                    />
                  </button>
                )}
                <strong>
                  {q.noXP ? (
                    "Без XP"
                  ) : (
                    <>
                      {q.preliminary && active && !q.progress ? "≈" : "+"}
                      {active
                        ? remaining
                        : Math.floor(
                            (amount(q, q.bonus) * q.progress) / q.target,
                          )}{" "}
                      XP
                    </>
                  )}
                </strong>
              </div>
              {active && (
                <small className="taskSkills">
                  {q.noXP
                    ? q.skill
                    : q.weights
                        .map((v, i) => (v ? stats[i] : ""))
                        .filter(Boolean)
                        .join(" · ")}
                  {q.progress > 0 ? " · В процессе" : ""}
                  {q.steps?.length
                    ? " · Шаги " +
                      q.steps.filter((t) => t.done).length +
                      "/" +
                      q.steps.length
                    : ""}
                </small>
              )}
              {!!q.steps?.length && (
                <div className="taskSteps">
                  {q.steps.map((step, i) => (
                    <label key={i}>
                      <input
                        autoComplete="off"
                        type="checkbox"
                        checked={step.done}
                        disabled={!active}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          commit((d) => tickStep(d, q.key, i, checked));
                        }}
                      />
                      <span>{step.title}</span>
                    </label>
                  ))}
                </div>
              )}
              <details>
                <summary>
                  {q.hidden
                    ? "Удалено"
                    : q.state === "open" && p?.status === "done"
                      ? "План завершён"
                      : q.state === "open" && p?.status === "paused"
                        ? "Пауза"
                        : {
                            done: "Выполнено",
                            open: q.progress ? "В процессе" : "Подробности",
                            cancel: "Отменено",
                            skip: "Пропущено",
                          }[q.state]}
                </summary>
                {!q.noXP && q.preliminary && active && !q.progress && (
                  <p>
                    Предварительная награда. Уточни результат в описании и нажми
                    «Оценить» до первой отметки.
                  </p>
                )}
                <p>
                  {q.undated ? "Без оповещения" : format(q.date)} ·{" "}
                  {q.days.length ? "Повторяемый" : "Разовый"} · {q.stage} ·{" "}
                  {difficulties[q.difficulty]}
                </p>
                <p>
                  {q.skill}
                  {!q.noXP && " · "}
                  {!q.noXP &&
                    q.weights.map((v, i) =>
                      v ? stats[i] + " " + v + "% " : "",
                    )}
                </p>
                {active && !q.noXP && (
                  <div className="impact">
                    <span>
                      {q.progress ? "За оставшуюся часть" : "За выполнение"}
                    </span>
                    <small>
                      {gains
                        .map((v, i) => (v ? stats[i] + " +" + v + " XP" : ""))
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </div>
                )}
                <TaskActions
                  key={q.date + (q.time ?? "")}
                  q={q}
                  active={active}
                  complete={(n) => check(q, n)}
                  restore={
                    canRestore
                      ? () =>
                          commit((d) => setTaskState(d, q.key, "open")).then(
                            (ok) => {
                              if (ok) {
                                choose(
                                  q.state === "done"
                                    ? "done"
                                    : q.undated
                                      ? "undated"
                                      : q.date === today
                                        ? "today"
                                        : "scheduled",
                                );
                                report("Задача восстановлена");
                              }
                            },
                          )
                      : undefined
                  }
                  edit={() => newTask(q)}
                  move={(date, time) =>
                    commit((d) => moveTask(d, q.key, date, time)).then((ok) => {
                      if (!ok) return;
                      if (viewCategory === "calendar") pick(date);
                      report(
                        "Перенесено · " +
                          format(date) +
                          (time ? " · " + time : ""),
                      );
                    })
                  }
                  skip={() =>
                    commit((d) => setTaskState(d, q.key, "skip")).then((ok) => {
                      if (ok)
                        report("Пропущено · можно восстановить из архива");
                    })
                  }
                  remove={() => {
                    if (confirm("Убрать задачу в архив? Прогресс сохранится."))
                      commit((d) => setTaskState(d, q.key, "cancel"));
                  }}
                  copy={() => useTemplate(q)}
                  template={() =>
                    commit((d) => {
                      const copy = copyRule(q);
                      (d.taskTemplates ??= []).push(copy);
                    }).then((ok) => {
                      if (ok) report("Шаблон сохранён");
                    })
                  }
                />
              </details>
            </article>
          );
        })}
      </>
    );
  }
  function plans() {
    return (
      <>
        <button className="primary full" onClick={() => newPlan()}>
          + Создать план
        </button>
        {!s.plans.length && (
          <div className="empty">
            <Layers />
            <b>Какая у тебя цель?</b>
            <p>
              Создай план из шаблона или разбей цель на задачи самостоятельно.
            </p>
          </div>
        )}
        {[...s.plans].reverse().map((p) => {
          const rows = s.quests.filter((q) => q.plan === p.id);
          return (
            <article className="plan" key={p.id}>
              <small>
                {kinds[p.type]} ·{" "}
                {
                  { active: "Активен", paused: "Пауза", done: "Завершён" }[
                    p.status
                  ]
                }
              </small>
              <h2>{p.title}</h2>
              {p.goal !== p.title && <p>{p.goal}</p>}
              <button className="planTasks" onClick={() => showTasks(p)}>
                Задачи плана <ArrowRight size={16} />
              </button>
              {[...new Set(p.rules.map((r) => r.stage))].map((stage) => {
                const group = rows.filter((q) => q.stage === stage);
                return (
                  <div key={stage} className="row">
                    <span>
                      {stage} · {group.filter((q) => q.state === "done").length}
                      /{group.length}
                    </span>
                    {p.finished.includes(stage) ? (
                      <Check />
                    ) : (
                      p.status === "active" && (
                        <button
                          onClick={() => {
                            if (
                              confirm(
                                "Завершить этап и закрыть оставшиеся задачи?",
                              )
                            )
                              commit(
                                (d) => finish(d, p.id, stage),
                                false,
                                true,
                              );
                          }}
                        >
                          Завершить этап
                        </button>
                      )
                    )}
                  </div>
                );
              })}
              <div className="actions">
                {p.status !== "done" && (
                  <>
                    <button onClick={() => newPlan(p)}>Изменить</button>
                    <button
                      onClick={() =>
                        commit((d) => {
                          const v = d.plans.find((q) => q.id === p.id)!;
                          if (v.status === "active") {
                            clearFuture(d, v, true);
                            v.status = "paused";
                          } else {
                            v.status = "active";
                            v.cursor = day();
                          }
                          record(
                            d,
                            (v.status === "active"
                              ? "Возобновлён · "
                              : "Пауза · ") + v.title,
                            p.id,
                          );
                        })
                      }
                    >
                      {p.status === "active" ? "Пауза" : "Возобновить"}
                    </button>
                    {p.status === "active" && (
                      <button
                        className="primary"
                        onClick={() => {
                          if (
                            confirm(
                              "Завершить план и закрыть оставшиеся задания?",
                            )
                          )
                            commit((d) => finish(d, p.id), false, true);
                        }}
                      >
                        Завершить план
                      </button>
                    )}
                  </>
                )}
                <button
                  onClick={() =>
                    commit((d) => {
                      const move = (date: string) =>
                        date
                          ? shift(
                              today,
                              Math.round(
                                (Date.parse(date) - Date.parse(p.start)) /
                                  86400000,
                              ),
                            )
                          : "";
                      savePlan(d, {
                        title: p.title,
                        type: p.type,
                        minutes: p.minutes,
                        goal: p.goal,
                        days: p.days,
                        level: p.level,
                        start: today,
                        end: move(p.end),
                        rules: p.rules.map((r) => ({
                          ...r,
                          id: uid(),
                          date: move(r.date),
                          until: move(r.until),
                        })),
                      });
                    })
                  }
                >
                  Повторить
                </button>
              </div>
            </article>
          );
        })}
      </>
    );
  }
  function taskBoard(brief = false) {
    const term = query.trim().toLowerCase().replaceAll("ё", "е");
    const tomorrow = shift(today, 1);
    const habits =
      s.routines?.filter((r) => !r.rule.until || r.rule.until >= today) ?? [];
    const rows = brief
      ? s.quests
      : s.quests.filter(
          (q) =>
            (!filter || s.plans[filter - 1]?.id === q.plan) &&
            (!stat || (!q.noXP && q.weights[stat - 1])) &&
            (!difficultyFilter || q.difficulty + 1 === difficultyFilter) &&
            (!term ||
              [
                q.title,
                q.description,
                q.skill,
                q.activity,
                ...(q.steps ?? []).map((t) => t.title),
                s.plans.find((p) => p.id === q.plan)?.title,
              ].some((v) =>
                v?.toLowerCase().replaceAll("ё", "е").includes(term),
              )),
        );
    const groups = groupTasks(rows, today);
    const visible = brief
      ? groups.all.filter((q) => q.undated || q.date === today)
      : category === "calendar"
        ? rows.filter((q) => !q.hidden && !q.undated && q.date === date)
        : groups[category];
    if (!brief) sortTasks(visible, sorting.order, sorting.descending);
    else sortTasks(visible, "date", false);
    const filtering = !!(filter || stat || difficultyFilter);
    const heading =
      category === "calendar"
        ? format(date)
        : category === "next"
          ? "Ближайшие задачи"
          : category === "habit"
            ? "Повторяющиеся задачи"
            : category === "archive"
              ? "Архив задач"
              : "Список задач";
    return (
      <>
        {brief ? (
          <div className="row">
            <h2>Мои задачи</h2>
            <button onClick={() => showTasks()}>
              Все задачи <ArrowRight size={16} />
            </button>
          </div>
        ) : (
          <>
            <div className="row taskTools">
              <h1 className="grow">Задачи</h1>
              <button
                aria-label={searchOpen ? "Закрыть поиск" : "Открыть поиск"}
                aria-expanded={searchOpen}
                onClick={() => {
                  search("");
                  showSearch(!searchOpen);
                }}
              >
                {searchOpen ? <X size={20} /> : <Search size={20} />}
              </button>
              <button
                aria-expanded={filtersOpen || filtering}
                aria-label={filtering ? "Сбросить фильтры" : "Фильтры задач"}
                onClick={() => {
                  if (filtering) {
                    filterDifficulty(0);
                    groupBy(0);
                    commit((d) => {
                      d.filters = { plan: "", stat: 0 };
                    });
                    showFilters(false);
                  } else {
                    showFilters(!filtersOpen);
                  }
                }}
              >
                {filtering ? <X size={20} /> : <ListFilter size={20} />}
              </button>
              <button
                aria-pressed={category === "calendar"}
                aria-label="Календарь"
                onClick={() =>
                  choose(category === "calendar" ? "all" : "calendar")
                }
              >
                <CalendarDays size={20} />
              </button>
            </div>
            {searchOpen && (
              <input
                autoComplete="off"
                autoFocus
                aria-label="Поиск задач"
                placeholder="Название, шаг, навык или план"
                type="search"
                value={query}
                onChange={(e) => search(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    search("");
                    showSearch(false);
                  }
                }}
              />
            )}
            <TaskMenu
              groups={groups}
              selected={category}
              choose={(next) => {
                if (next === "next" || next === "today")
                  setSorting({ order: "date", descending: false });
                else if (next === "done" || next === "archive")
                  setSorting({ order: "updatedAt", descending: true });
                else if (next === "scheduled")
                  setSorting({ order: "createdAt", descending: true });
                choose(next);
                schedule(undefined);
              }}
            />
            {category === "calendar" && calendar()}
            {(filtersOpen || filtering) && (
              <div className="grid taskFilters">
                <Choice
                  label="Сложность"
                  list={["Любая", ...difficulties]}
                  value={difficultyFilter}
                  change={filterDifficulty}
                />
                <Choice
                  label="Группировка"
                  list={[
                    "Без групп",
                    "По дням",
                    "По планам",
                    "По навыкам",
                    "По сложности",
                  ]}
                  value={grouping}
                  change={groupBy}
                />
                <Choice
                  label="План"
                  list={["Все планы", ...s.plans.map((p) => p.title)]}
                  value={filter}
                  change={(i) =>
                    commit((d) => {
                      d.filters = { plan: s.plans[i - 1]?.id ?? "", stat };
                    })
                  }
                />
                <Choice
                  label="Характеристика"
                  list={["Все", ...stats.slice(0, 5)]}
                  value={stat}
                  change={(i) =>
                    commit((d) => {
                      d.filters = { plan: d.filters?.plan ?? "", stat: i };
                    })
                  }
                />
              </div>
            )}
          </>
        )}
        {viewCategory !== "archive" && (
          <QuickTask
            title={draftTitle}
            setTitle={(title) => {
              if (!title && !draftRule) clearTaskDraft();
              else setDraftTitle(title);
            }}
            scheduled={scheduled}
            schedule={schedule}
            category={viewCategory}
            key={viewCategory}
            hasDraft={!!draftRule}
            discard={clearTaskDraft}
            date={
              draftRule?.date ??
              (viewCategory === "calendar"
                ? date
                : viewCategory === "next"
                  ? tomorrow
                  : today)
            }
            save={quickAdd}
            configure={(title, due, withoutDate) => {
              if (withoutDate !== undefined)
                setDraftRule({
                  ...task(due),
                  noXP: true,
                  important: viewCategory === "important",
                  title,
                  undated: withoutDate,
                  skill: "Личные задачи",
                  activity: "Дело",
                });
              newTask(undefined, title, due, copying);
            }}
          />
        )}
        {!brief && (
          <div className="plannerLinks">
            <button
              aria-expanded={templatesOpen}
              onClick={() => showTemplates(!templatesOpen)}
            >
              Шаблоны
            </button>
            <button
              onClick={() =>
                useTemplate(
                  {
                    ...task(today),
                    noXP: true,
                    important: viewCategory === "important",
                    title: draftTitle,
                    skill: "Личные задачи",
                    activity: "Привычка",
                    days: [0, 1, 2, 3, 4, 5, 6],
                  },
                  "",
                  true,
                )
              }
            >
              + Привычка
            </button>
          </div>
        )}
        {!brief && templatesOpen && (
          <section className="templateShelf">
            {[...(s.taskTemplates ?? []), ...personalTemplates].map((v, i) => (
              <div key={i} className="row">
                <button onClick={() => useTemplate(v)}>
                  {v.title} · {v.target} {v.unit}
                </button>
                {i < (s.taskTemplates?.length ?? 0) && (
                  <button
                    aria-label={"Удалить шаблон · " + v.title}
                    onClick={() =>
                      commit((d) => {
                        d.taskTemplates = d.taskTemplates?.filter(
                          (t) => t.id !== v.id,
                        );
                      })
                    }
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            ))}
          </section>
        )}
        {!brief && category === "habit" && !!habits.length && (
          <details className="routinePanel">
            <summary>Расписания привычек · {habits.length}</summary>
            {habits.map(({ rule: r }) => (
              <div key={r.id}>
                <b>{r.title}</b>
                <small>
                  {r.days.length === 7
                    ? "Ежедневно"
                    : days.filter((_, i) => r.days.includes(i)).join(", ")}{" "}
                  {r.time} {r.until && "до " + format(r.until)}
                </small>
                <div className="taskButtons">
                  <button onClick={() => useTemplate(r, r.id)}>
                    Изменить серию
                  </button>
                  <button
                    onClick={() => {
                      if (
                        confirm(
                          "Остановить повторы с сегодняшнего дня? Прогресс и перенесённые задачи сохранятся.",
                        )
                      )
                        commit((d) => stopRoutine(d, r.id));
                    }}
                  >
                    Остановить
                  </button>
                </div>
              </div>
            ))}
          </details>
        )}
        {ai && <small>≈ означает предварительную оценку награды.</small>}
        <div className="results">
          {brief ? (
            <h2>Сегодня и без даты</h2>
          ) : (
            <div className="viewSwitch">
              <button aria-pressed={!matrix} onClick={() => setMatrix(false)}>
                {heading}
              </button>
              <button aria-pressed={matrix} onClick={() => setMatrix(true)}>
                Матрица Эйзенхауэра
              </button>
            </div>
          )}
          {!brief && category === "next" && (
            <small>
              Для каждой серии показан ближайший будущий день и отдельно
              перенесённые задачи.
            </small>
          )}
          {!brief &&
            category === "today" &&
            (groups.today.length > 0 ||
              groups.done.some((q) => q.date === today && !q.undated)) && (
              <DaySummary rows={rows} today={today} />
            )}
          {!brief &&
            category === "today" &&
            rows.some(
              (q) => !q.undated && q.date < today && q.state === "open",
            ) && (
              <button
                className="earlierLink"
                onClick={() => {
                  choose("all");
                  setSorting({ order: "date", descending: false });
                }}
              >
                С прошлых дней ·{" "}
                {
                  rows.filter(
                    (q) => !q.undated && q.date < today && q.state === "open",
                  ).length
                }{" "}
                <ArrowRight size={14} />
              </button>
            )}
          {!brief && !!grouping && !filtersOpen && !filtering && (
            <button className="clearGrouping" onClick={() => groupBy(0)}>
              Убрать группировку <X size={14} />
            </button>
          )}
          {!brief && category === "habit" && (
            <small>
              Показана ближайшая открытая задача каждой серии. Все даты видны в
              календаре.
            </small>
          )}
          {!brief && category === "archive" && (
            <small>Здесь можно вернуть удалённые и пропущенные задачи.</small>
          )}
          {!brief && (
            <TaskSort
              {...sorting}
              change={(order, descending) => setSorting({ order, descending })}
            />
          )}
          {matrix && !brief ? (
            <div className="quadrants">
              {[
                "Важно и срочно",
                "Важно, не срочно",
                "Неважно, но срочно",
                "Неважно и не срочно",
              ].map((title, i) => {
                const items = visible.filter(
                  (q) => (q.important ? 0 : 2) + (q.urgent ? 0 : 1) === i,
                );
                return (
                  <section key={title}>
                    <h3>
                      {title}
                      {" · "}
                      {items.length}
                    </h3>
                    {items.map((q) => (
                      <details key={q.key}>
                        <summary>{q.title}</summary>
                        {taskList([q], true)}
                      </details>
                    ))}
                  </section>
                );
              })}
            </div>
          ) : (
            <TaskGroups
              rows={visible}
              mode={brief ? 0 : grouping}
              plans={s.plans}
              render={(list) => taskList(list, !brief && !!(term || filtering))}
            />
          )}
        </div>
        <div className="related">
          <PlanList
            plans={s.plans}
            create={() => newPlan()}
            select={showTasks}
          />
        </div>
      </>
    );
  }
  function calendar() {
    const start = shift(date, -weekday(date));
    function navigate(v: string) {
      if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
      commit((d) => expand(d, shift(v, 6 - weekday(v)))).then((ok) => {
        if (ok) pick(v);
      });
    }
    return (
      <>
        <div className="row">
          <button aria-label="Назад" onClick={() => navigate(shift(date, -7))}>
            <ChevronLeft />
          </button>
          <DateTime label="Дата календаря" value={date} change={navigate} />
          <button aria-label="Вперёд" onClick={() => navigate(shift(date, 7))}>
            <ChevronRight />
          </button>
        </div>
        <div className="week">
          {days.map((n, i) => {
            const v = shift(start, i);
            return (
              <button
                key={n}
                aria-pressed={date === v}
                className={date === v ? "primary" : ""}
                onClick={() => navigate(v)}
              >
                {n}
                <br />
                {v.slice(-2)}
                {s.quests.some((q) => !q.hidden && !q.undated && q.date === v)
                  ? "·"
                  : ""}
              </button>
            );
          })}
        </div>
        <div className="row">
          <button onClick={() => navigate(today)}>Сегодня</button>
          <button onClick={() => open(5)}>История</button>
        </div>
      </>
    );
  }
  function event(e: State["events"][number]) {
    return (
      <article className="event" key={e.id}>
        <small>{new Date(e.time).toLocaleString("ru")}</small>
        <h3>{e.text}</h3>
        {e.xp.map(
          (v, i) =>
            v > 0 && (
              <p key={i}>
                {stats[i]} +{v} XP
              </p>
            ),
        )}
        {e.items.map((v) => {
          const piece = wardrobeItems.get(v);
          return piece?.unlock ? (
            <div className="editionReward" key={v}>
              <img
                src={assetURL("thumb/wear-" + piece.id + ".webp")}
                alt=""
                width="58"
                height="58"
              />
              <span>
                <small>
                  Открыто в гардеробе · {wardrobeCategories[piece.template]}
                </small>
                <b>{piece.title}</b>
              </span>
            </div>
          ) : (
            <button key={v} onClick={() => view(v)}>
              {v}
            </button>
          );
        })}
      </article>
    );
  }
  async function loadBackup(file: File, code: string) {
    try {
      const data = JSON.parse(await file.text());
      let profile: State;
      try {
        profile = await restore(data, code);
      } catch (error) {
        if (!code && ["rost-1", "rost-2"].includes(data?.format)) {
          setImportFile(file);
          return;
        }
        throw error;
      }
      if (confirm("Заменить текущие данные копией?")) {
        await replace(profile);
        location.reload();
      }
    } catch {
      report("Не удалось восстановить данные. Проверь код и файл JSON.", true);
    }
  }
  function settings() {
    return (
      <>
        <div className="preferences">
          {(["dark", "sound", "reduce", "lite"] as const).map((k, i) => (
            <label className="row setting" key={k}>
              <span>
                <span id={k + "Label"}>
                  {[<Moon />, <Volume2 />, <Activity />, <Box />][i]}
                  {
                    [
                      "Тёмная тема",
                      "Звуки наград",
                      "Сократить анимации",
                      "Облегчённый режим",
                    ][i]
                  }
                </span>
                {k === "reduce" && (
                  <small id={k} role="status">
                    {s.reduce
                      ? "Аватар неподвижен, переходы мгновенные"
                      : "Аватар двигается, переходы плавные"}
                  </small>
                )}
                {k === "lite" && (
                  <small id={k} role="status">
                    {s.lite
                      ? "В мире и редакторе комнаты включён вид сверху без 3D"
                      : "В мире и редакторе комнаты включён 3D-вид"}
                  </small>
                )}
              </span>
              <input
                autoComplete="off"
                type="checkbox"
                checked={s[k]}
                aria-labelledby={k + "Label"}
                aria-describedby={
                  k === "reduce" || k === "lite" ? k : undefined
                }
                onChange={(event) =>
                  changeSetting(k, event.currentTarget.checked)
                }
              />
            </label>
          ))}
        </div>
        {__BACKUPS__ && <Backups status={copies} />}
        <h2>Данные</h2>

        <p>
          Прогресс хранится в этом браузере. Любой, кто откроет приложение
          здесь, увидит твой мир.
        </p>
        <button
          onClick={async () => {
            try {
              const { file, code } = await backup();
              const url = URL.createObjectURL(
                new Blob([file], { type: "application/json" }),
              );
              const link = document.createElement("a");
              link.download = "rost-" + today + ".json";
              link.href = url;
              link.click();
              setTimeout(() => URL.revokeObjectURL(url), 5000);
              setBackupCode(code);
            } catch {
              report("Не удалось зашифровать копию.", true);
            }
          }}
        >
          Скачать резервную копию
        </button>
        {backupCode && (
          <div role="status">
            <label>
              Код последней копии
              <input
                readOnly
                value={backupCode}
                onFocus={(e) => e.target.select()}
              />
            </label>
            <p>
              Сохрани код отдельно. Он понадобится для восстановления из этого
              файла в другом браузере или после удаления данных.
            </p>
            <button onClick={() => setBackupCode("")}>Скрыть код</button>
          </div>
        )}
        <label>
          Восстановить из JSON
          <input
            type="file"
            accept=".json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              setImportFile(undefined);
              if (file) await loadBackup(file, "");
            }}
          />
        </label>
        {importFile && (
          <form
            autoComplete="off"
            onSubmit={async (e) => {
              e.preventDefault();
              const input = e.currentTarget.querySelector("input")!;
              const value = input.value;
              input.value = "";
              await loadBackup(importFile, value);
            }}
          >
            <label>
              Код копии или пароль старого файла
              <input type="password" autoComplete="off" required />
            </label>
            <button>Восстановить копию</button>
            <button type="button" onClick={() => setImportFile(undefined)}>
              Отмена
            </button>
          </form>
        )}
        <button
          onClick={() => {
            if (confirm("Сбросить настройки?"))
              commit((d) => {
                d.dark = d.reduce = d.lite = false;
                d.sound = true;
              });
          }}
        >
          Сбросить настройки
        </button>
        <button
          onClick={async () => {
            if (
              confirm(
                "Удалить все локальные данные и историю без возможности отмены?",
              )
            ) {
              try {
                await erase();
                location.reload();
              } catch {
                report("Не удалось удалить данные.", true);
              }
            }
          }}
        >
          Удалить данные
        </button>
      </>
    );
  }
  function modal() {
    switch (panel) {
      case 0:
      case 1:
        return setup(panel === 0);
      case 2:
        return (
          <Builder
            s={s}
            cache={cache}
            initial={current}
            save={async (p) => {
              if (
                await commit((d) => {
                  p.rules.forEach((r) => remember(d, r));
                  savePlan(d, p, id);
                }, true)
              ) {
                await draft(cache, null);
                go(2);
              }
            }}
          />
        );
      case 3:
        return (
          <QuestForm
            s={s}
            series={!!routineId}
            category={
              !quest &&
              !copying &&
              (viewCategory === "important" || viewCategory === "done")
                ? viewCategory
                : undefined
            }
            locked={!!quest?.progress}
            initial={
              quest
                ? { ...quest, until: quest.days.length ? "" : quest.until }
                : {
                    ...(draftRule ?? {
                      ...task(draftDate),
                      noXP: true,
                      important: viewCategory === "important",
                      days:
                        viewCategory === "habit" ? [0, 1, 2, 3, 4, 5, 6] : [],
                      skill: "Личные задачи",
                      activity: "Дело",
                      undated:
                        viewCategory === "undated" ||
                        viewCategory === "important",
                    }),
                    title: draftTitle,
                  }
            }
            onDraft={
              quest
                ? undefined
                : (r, undated) => {
                    setDraftTitle(r.title);
                    setDraftRule({ ...r, undated });
                    schedule(r.date);
                  }
            }
            save={async (r, undated) => {
              const saved = await commit(
                (d) => {
                  if (quest) {
                    remember(d, r);
                    const v = requireTask(d, key);
                    if (v.updatedAt !== quest.updatedAt)
                      throw Error("Задача изменилась. Открой её заново.");
                    if (v.state !== "open") throw Error("Задача закрыта");
                    if (
                      v.progress !== quest.progress ||
                      (v.progress &&
                        (v.target !== r.target ||
                          !!v.noXP !== !!r.noXP ||
                          v.scale !== r.scale ||
                          v.difficulty !== r.difficulty ||
                          v.weights.some(
                            (weight, i) => weight !== r.weights[i],
                          )))
                    )
                      throw Error("Прогресс изменился. Открой задачу заново.");
                    if (v.days.length) r.until = "";
                    Object.assign(v, r, {
                      undated,
                      customized: true,
                      updatedAt: new Date().toISOString(),
                    });
                    record(d, "Изменена задача · " + r.title, key);
                  } else {
                    createTask(
                      d,
                      r,
                      undated,
                      routineId
                        ? !!d.routines?.find((r) => r.rule.id === routineId)
                            ?.important
                        : viewCategory === "important",
                    );
                  }
                },
                true,
                !quest && !copying && viewCategory === "done",
              );
              if (saved && !quest)
                afterCreate(r.date, undated, !!r.days.length);
              else if (
                saved &&
                quest &&
                (quest.date !== r.date || !!quest.undated !== undated)
              ) {
                if (category === "calendar" && !undated) pick(r.date);
                report(
                  undated
                    ? "Сохранено без даты"
                    : "Перенесено · " +
                        format(r.date) +
                        (r.time ? " · " + r.time : ""),
                );
              }
            }}
          />
        );
      case 4:
        return (
          <>
            {["Настроение", "Энергия", "Физическое самочувствие"].map(
              (v, i) => (
                <div key={v}>
                  <h3>{v}</h3>
                  <div className="week">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        aria-pressed={mood[i] === n}
                        className={mood[i] === n ? "primary" : ""}
                        onClick={() =>
                          rate(mood.map((old, j) => (j === i ? n : old)))
                        }
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              ),
            )}
            <button
              className="full primary"
              disabled={!mood.some(Boolean)}
              onClick={() =>
                commit((d) => {
                  d.moods.unshift({
                    values: mood,
                    time: new Date().toISOString(),
                  });
                  rate([0, 0, 0]);
                }, true)
              }
            >
              Сохранить
            </button>
            {s.moods.map((m) => (
              <article key={m.time}>
                {format(m.time)} · {m.values.map((v) => v || "—").join(" / ")}
              </article>
            ))}
          </>
        );
      case 5:
        return (
          <div className="timeline">{[...s.events].reverse().map(event)}</div>
        );
      case 6:
        return owned.length ? (
          owned.map((v) => (
            <button className="full" key={v} onClick={() => view(v)}>
              {v} {Object.values(s.slots).includes(v) && "✓"}
            </button>
          ))
        ) : (
          <div className="empty">
            <Gift />
            <b>Здесь появятся награды</b>
            <p>Развивай характеристики, чтобы открыть предметы и анимации.</p>
            <button onClick={() => open(9)}>Награды впереди</button>
          </div>
        );
      case 7: {
        const e = s.events.find((e) => e.items.includes(item));
        const slot = item.startsWith("Диплом")
          ? "award"
          : item === "Гитара"
            ? "1"
            : item === extras[4]
              ? "wear"
              : extras.includes(item)
                ? "action"
                : String(rewards.findIndex((r) => r.includes(item)));
        return (
          <>
            <h2>{item}</h2>
            <p>
              {slot === "action"
                ? "Анимация аватара"
                : slot === "award"
                  ? "Памятный предмет за завершение плана"
                  : slot === "wear"
                    ? "Аксессуар аватара"
                    : "Предмет комнаты · " + stats[Number(slot)]}
            </p>
            {e && event(e)}
            <button
              className="primary"
              onClick={() =>
                commit((d) => {
                  if (d.slots[slot] === item) delete d.slots[slot];
                  else d.slots[slot] = item;
                }, true)
              }
            >
              {s.slots[slot] === item ? "Убрать в коллекцию" : "Использовать"}
            </button>
          </>
        );
      }
      case 8:
        return (
          <>
            <div className="reward">
              <span className="rewardBadge" aria-hidden="true">
                <Trophy size={34} />
              </span>
              {event(s.events.at(-1)!)}
            </div>
            <div className="rewardActions">
              <button onClick={() => open(-1)}>Продолжить</button>
              <button
                className="primary"
                onClick={() => {
                  open(-1);
                  go(0);
                }}
              >
                Посмотреть мир
              </button>
            </div>
          </>
        );
      case 9:
        return (
          <>
            <article className="rewardsList">
              <b>Анимации и аксессуары</b>
              {extras.map((v, i) => (
                <p key={v}>
                  {v} · {extraRequirements[i]}
                </p>
              ))}
            </article>
            {rewards.map((r, i) => (
              <article key={i} className="rewardsList">
                <b>{stats[i]}</b>
                {r.map((v, j) => (
                  <p key={v}>
                    {thresholds[j]} ур. · {v} {owned.includes(v) && "✓"}
                  </p>
                ))}
              </article>
            ))}
          </>
        );
    }
  }
  function wellness() {
    const ratingOpen = !!ratingTime;
    const labels = ["Настроение", "Энергия", "Физическое самочувствие"];
    const latest = s.moods.find((m) => day(new Date(m.time)) === today);
    const scores = latest?.values ?? [0, 0, 0];
    return (
      <div className="wellness">
        <button
          className="full"
          aria-expanded={ratingOpen}
          onClick={() =>
            startRating(ratingOpen ? "" : new Date().toISOString())
          }
        >
          <HeartPulse size={21} />
          <span className="grow">
            {latest
              ? labels
                  .flatMap((label, i) =>
                    scores[i] ? [label + " " + scores[i] + "/5"] : [],
                  )
                  .join(" · ")
              : "Как самочувствие?"}
          </span>
          <ChevronDown size={18} />
        </button>
        {ratingOpen && (
          <section>
            {labels.map((label, i) => (
              <div key={label}>
                <b>{label}</b>
                <div className="week">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      aria-label={label + " " + n}
                      aria-pressed={scores[i] === n}
                      className={scores[i] === n ? "primary" : ""}
                      onClick={() =>
                        commit((d) => {
                          let entry = d.moods[0];
                          if (entry?.time !== ratingTime) {
                            entry = { time: ratingTime, values: [...scores] };
                            d.moods.unshift(entry);
                          }
                          entry.values[i] = n;
                        })
                      }
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </section>
        )}
      </div>
    );
  }
  function page() {
    const counted =
      tab === 3
        ? s.quests.filter(
            (q) =>
              !q.hidden &&
              q.state !== "cancel" &&
              (q.undated || q.date <= today),
          )
        : [];
    const done = counted.filter((q) => q.state === "done").length;
    switch (tab) {
      case 0:
        return (
          <>
            <div className="dashboard">
              <div className="home">
                <div className="roomView">
                  {scene()}
                  <button className="furnish" onClick={() => open(1)}>
                    <Armchair size={17} />
                    Обставить комнату
                  </button>
                </div>
                {bar(6)}
                {wellness()}
              </div>
              <div>{taskBoard(true)}</div>
            </div>
          </>
        );
      case 1:
        return <div className="board">{taskBoard()}</div>;
      case 2:
        return plans();
      case 3:
        return (
          <>
            <div className="dashboard">
              <div className="levels">
                {[6, 0, 1, 2, 3, 4, 5].map((i) => (
                  <details key={i}>
                    <summary>{bar(i)}</summary>
                    <p>Накоплено {values[i]} XP</p>
                    {s.events
                      .filter((e) =>
                        i === 6 ? e.xp.slice(0, 5).some(Boolean) : e.xp[i],
                      )
                      .reverse()
                      .map(event)}
                  </details>
                ))}
              </div>
              <div className="links">
                {__AI_TEST__ && (
                  <ProgressAdvice
                    key={counted.length + "-" + done}
                    total={counted.length}
                    completed={done}
                  />
                )}
                <button className="full" onClick={() => open(6)}>
                  <Gift />
                  Коллекция
                  <ChevronRight />
                </button>
                <p>
                  Бонус постоянства · {Math.round((consistency(s) - 1) * 100)}%
                </p>
                {[9, 5, 4].map((i) => (
                  <button className="full" key={i} onClick={() => open(i)}>
                    {
                      [<Trophy />, <History />, <HeartPulse />][
                        [9, 5, 4].indexOf(i)
                      ]
                    }
                    {panels[i]}
                    <ChevronRight />
                  </button>
                ))}
              </div>
            </div>
          </>
        );
      case 4:
        return (
          <>
            <div className="dashboard">
              <div className="links">
                <h2 className="identity">
                  <CircleUserRound />
                  {s.user}
                </h2>
                <button className="full editorToggle" onClick={openEditor}>
                  <UserRound />
                  {panels[0]} <ArrowRight size={18} />
                </button>
                <button className="full editorToggle" onClick={() => open(6)}>
                  <Gift />
                  {panels[6]} <ArrowRight size={17} />
                </button>
                {worldDraft === null ? (
                  <button
                    className="full editorToggle"
                    onClick={() => setWorldDraft(s.worldName ?? "Мой мир")}
                  >
                    <span>Переименовать мир</span>
                    <span className="worldLabel">
                      {s.worldName ?? "Мой мир"}
                    </span>
                    <Pencil size={17} />
                  </button>
                ) : (
                  <form
                    className="worldName"
                    onSubmit={async (event) => {
                      event.preventDefault();
                      const title = worldDraft.trim();
                      if (
                        title &&
                        (await commit((d) => {
                          d.worldName = title;
                        }))
                      )
                        setWorldDraft(null);
                    }}
                  >
                    <label>
                      Название мира
                      <input
                        autoComplete="off"
                        autoFocus
                        required
                        maxLength={60}
                        value={worldDraft}
                        onChange={(event) => setWorldDraft(event.target.value)}
                      />
                    </label>
                    <div className="row">
                      <button type="button" onClick={() => setWorldDraft(null)}>
                        Отмена
                      </button>
                      <button className="primary" disabled={!worldDraft.trim()}>
                        Сохранить
                      </button>
                    </div>
                  </form>
                )}
              </div>
              <div>
                <h2>Настройки</h2>
                {settings()}
              </div>
            </div>
          </>
        );
    }
  }
  return (
    <main
      data-page={s.step < 2 ? "setup" : panel < 0 ? tabs[tab] : "panel"}
      className={
        (s.dark ? "dark " : "") +
        (s.reduce ? "reduce " : "") +
        (panel === 0 ? "editing" : "")
      }
    >
      <div className="shell">
        {panel !== 0 && (
          <header>
            <span>
              <img src="/icon.svg" width="36" height="36" alt="" />
              Рост
            </span>
            {s.step < 2 ? (
              <small className="steps">
                Шаг {s.step + 1} из 2 <i />
                <i className={s.step ? "" : "next"} />
              </small>
            ) : (
              <small>{format(today)}</small>
            )}
          </header>
        )}
        {__AI_TEST__ && s.step === 2 && panel !== 0 && <Cloud />}
        {s.step < 2 ? (
          <>
            <h1>{s.step ? "Создай комнату" : "Создай аватара"}</h1>
            {!s.step && <Install />}
            {setup(!s.step)}
            {__BACKUPS__ && !s.step && <Backups status={copies} setup />}
            <p className="privacy">
              <ShieldCheck size={18} />
              {__BACKUPS__
                ? "После входа в мир зашифрованные копии автоматически отправляются на сервер. Сохрани код восстановления в профиле. Там же можно отключить отправку."
                : "Прогресс хранится на устройстве. Резервную копию можно скачать в профиле."}
            </p>
          </>
        ) : panel === 0 && avatarDraft ? (
          <>
            <div className="row editorTop">
              <button
                aria-label="Закрыть"
                onClick={() => {
                  editAvatar(null);
                  open(-1);
                }}
              >
                <X size={20} />
              </button>
              <b>{panels[0]}</b>
              <button
                className="primary"
                disabled={!name.trim()}
                onClick={() =>
                  commit((d) => {
                    d.gender = avatarDraft.gender;
                    d.appearance = avatarDraft.appearance;
                    for (const slot of ["action", "wear"]) {
                      if (avatarDraft.slots[slot])
                        d.slots[slot] = avatarDraft.slots[slot];
                      else delete d.slots[slot];
                    }
                    d.user = name.trim();
                  }, true)
                }
              >
                Сохранить
              </button>
            </div>
            {setup(true)}
          </>
        ) : panel >= 0 ? (
          <>
            <div className="row">
              <h1>
                {panel === 3
                  ? quest
                    ? "Изменить задачу"
                    : routineId
                      ? "Расписание"
                      : copying && draftRule?.days.length
                        ? "Привычка"
                        : "Задача"
                  : panels[panel]}
              </h1>
              <button aria-label="Закрыть" onClick={() => open(-1)}>
                <X />
              </button>
            </div>
            {modal()}
          </>
        ) : (
          <>
            {tab !== 1 && (
              <h1>
                {tab ? tabs[tab] : s.user + " · " + (s.worldName ?? "Мой мир")}
              </h1>
            )}
            {tab === 0 && <Install />}
            {page()}
          </>
        )}
        {s.step === 2 && panel !== 0 && (
          <nav aria-label="Разделы">
            {tabs.map((v, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={v}
                  aria-current={tab === i && panel < 0 ? "page" : undefined}
                  className={tab === i ? "selected" : ""}
                  onClick={() => {
                    window.scrollTo(0, 0);
                    go(i);
                    open(-1);
                  }}
                >
                  <Icon size={22} />
                  {v}
                </button>
              );
            })}
          </nav>
        )}
      </div>
      {notice && (
        <div
          className={
            "notice" +
            (notice.error ? " error" : "") +
            (notice.reward ? " xpNotice" : "")
          }
          role={notice.error ? "alert" : "status"}
        >
          {!notice.error && <Check size={18} />}
          <span>{notice.text}</span>
          {notice.reward && (
            <button
              className="noticeLink"
              onClick={() => {
                notify(null);
                go(0);
                window.scrollTo(0, 0);
              }}
            >
              Посмотреть мир
            </button>
          )}
          <button aria-label="Скрыть сообщение" onClick={() => notify(null)}>
            <X size={17} />
          </button>
        </div>
      )}
    </main>
  );
}

function Startup() {
  const [legacy, setLegacy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [state, setState] = useState<State>();
  async function start(password?: string) {
    setBusy(true);
    setError("");
    try {
      const profile = await openProfile(password);
      if (profile) setState(profile);
      else setLegacy(true);
    } catch {
      setError(
        password === undefined
          ? "Не удалось открыть хранилище. Проверь доступ к данным сайта и подключение по HTTPS или localhost."
          : "Проверь прежний пароль и доступ к хранилищу. Данные не изменены.",
      );
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void start();
  }, []);
  if (state)
    return __AI_TEST__ ? <Root initial={state} /> : <App initial={state} />;
  if (!legacy && !error) return null;
  return (
    <main className="vault">
      <form
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          const field = e.currentTarget.querySelector("input");
          const value = field?.value;
          e.currentTarget.reset();
          void start(value);
        }}
      >
        {legacy && (
          <>
            <h1>Перенос сохранения</h1>
            <p>
              Этот мир защищён прежним паролем. Введи его один раз для переноса.
              После этого любой пользователь этого браузера сможет открыть мир
              без пароля.
            </p>
            <label>
              Прежний пароль
              <input type="password" required autoComplete="off" />
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button disabled={busy}>
          {legacy ? "Перенести сохранение" : "Повторить"}
        </button>
      </form>
    </main>
  );
}
if (__AI_TEST__) void import("./cloud.css");
createRoot(document.getElementById("root")!).render(
  __AI_TEST__ && location.pathname === "/ai-admin" ? <AiStats /> : <Startup />,
);
if ("serviceWorker" in navigator && import.meta.env.PROD)
  navigator.serviceWorker
    .register("/sw.js", { updateViaCache: "none" })
    .catch(console.error);
