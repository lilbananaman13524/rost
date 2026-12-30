import { kitSchema } from "./room/placement";
import { variantSchema } from "./room/items";
import { decorSchema } from "./room/decor";
import { roomColorsSchema } from "./room/colors";
import { layoutFor, roomSchema } from "./room/layout";
import { appearanceSchema } from "./avatars/library";
import { z } from "zod";
export const stats = [
  "Сила",
  "Творчество",
  "Интеллект",
  "Эрудиция",
  "Коммуникация",
  "Дисциплина",
  "Общий уровень",
];
export const scales = [
  "Мини-задача",
  "Малый",
  "Стандартный",
  "Крупный",
  "Этап",
  "Глобальная цель",
];
export const difficulties = [
  "Очень лёгкая",
  "Лёгкая",
  "Средняя",
  "Сложная",
  "Очень сложная",
];
export const kinds = ["Целевой", "Регулярный", "Проектный"];
export const uid = () => crypto.randomUUID();
export function day(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function shift(date: string, n: number) {
  const d = new Date(date + "T12:00");
  d.setDate(d.getDate() + n);
  return day(d);
}
export const weekday = (date: string) =>
  (new Date(date + "T12:00").getDay() + 6) % 7;
const index = (max: number) => z.int().min(0).max(max);
const name = z.string().trim().min(1).max(160);
const date = z.iso.date();
const weights = z
  .array(index(100))
  .length(5)
  .refine((a) => a.reduce((s, v) => s + v, 0) === 100);
export const rule = z
  .object({
    id: name,
    title: name,
    description: z.string().trim().max(2000).optional(),
    important: z.boolean().optional(),
    urgent: z.boolean().optional(),
    noXP: z.boolean().optional(),
    preliminary: z.boolean().optional(),
    estimate: z.enum(["pending", "manual", "ai"]).optional(),
    time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .optional(),
    steps: z
      .array(z.object({ title: name, done: z.boolean() }))
      .max(60)
      .optional(),
    stage: name,
    skill: name,
    activity: name,
    scale: index(5),
    difficulty: index(4),
    weights,
    date,
    days: z.array(index(6)),
    target: z.int().positive().max(100000),
    unit: name,
    until: date.or(z.literal("")),
  })
  .refine((q) => !q.until || q.date <= q.until);
export type Rule = z.infer<typeof rule>;
export function task(start = day()): Rule {
  return {
    id: uid(),
    title: "",
    stage: "Основной этап",
    skill: "Личные задачи",
    activity: "Практика",
    scale: 2,
    difficulty: 2,
    weights: [0, 0, 100, 0, 0],
    date: start,
    days: [],
    target: 1,
    unit: "раз",
    until: "",
  };
}
export const proposal = z
  .object({
    title: name,
    type: index(2),
    level: z.string().max(500),
    goal: name,
    minutes: z.int().min(1).max(1440),
    start: date,
    end: date.or(z.literal("")),
    days: z.array(index(6)),
    rules: z.array(rule).min(1).max(500),
  })
  .refine(
    (p) =>
      (!p.end || p.end >= p.start) &&
      p.rules.every((q) => q.date >= p.start && (!p.end || q.date <= p.end)) &&
      new Set(p.rules.map((q) => q.id)).size === p.rules.length,
  );
export type Proposal = z.infer<typeof proposal>;
export function blank(): Proposal {
  return {
    title: "",
    type: 0,
    level: "",
    goal: "",
    minutes: 30,
    start: day(),
    end: "",
    days: [],
    rules: [task()],
  };
}
const plan = proposal.safeExtend({
  id: name,
  status: z.enum(["active", "paused", "done"]),
  finished: z.array(name),
  cursor: date,
  version: z.int().positive(),
});
const occurrence = rule
  .safeExtend({
    key: name,
    origin: date,
    plan: z.string(),
    undated: z.boolean().optional(),
    customized: z.boolean().optional(),
    hidden: z.boolean().optional(),
    createdAt: z.iso.datetime().optional(),
    updatedAt: z.iso.datetime().optional(),
    progress: index(100000),
    bonus: z.number().min(1).max(1.3),
    state: z.enum(["open", "skip", "cancel", "done"]),
  })
  .refine(
    (q) =>
      q.progress <= q.target &&
      (q.state === "done") === (q.progress === q.target),
  );
export type Plan = z.infer<typeof plan>;
export type Quest = z.infer<typeof occurrence>;
const log = z.object({
  id: name,
  time: z.iso.datetime(),
  source: z.string(),
  text: z.string(),
  completedWithoutXP: z.literal(true).optional(),
  xp: z.array(z.int().nonnegative()).length(6),
  items: z.array(z.string()),
  version: z.literal(1),
});
export const options = {
  "Форма лица": ["Овал", "Круг", "Узкое", "Квадрат", "Сердце"],
  "Тон кожи": [
    "Мёд",
    "Фарфор",
    "Каштан",
    "Какао",
    "Персик",
    "Олива",
    "Бронза",
    "Эспрессо",
  ],
  Глаза: ["Карие", "Зелёные", "Голубые", "Серые", "Ореховые", "Фиалковые"],
  Причёска: [
    "Каре",
    "Короткая",
    "Пучок",
    "Кудри",
    "Волны",
    "Хвост",
    "Виски",
    "Два пучка",
    "Ёжик",
    "Без волос",
  ],
  Волосы: [
    "Шоколад",
    "Блонд",
    "Медь",
    "Графит",
    "Вишня",
    "Платина",
    "Розовый",
    "Океан",
    "Слива",
    "Чёрный",
  ],
  Пропорции: ["Средние", "Компактные", "Высокие"],
  "Цвет верха": [
    "Шалфей",
    "Тыква",
    "Лаванда",
    "Индиго",
    "Сливки",
    "Вишня",
    "Мята",
    "Уголь",
  ],
  Брюки: ["Графит", "Джинс", "Песок", "Белые", "Хаки", "Бордо"],
  Кеды: ["Белые", "Синие", "Красные", "Чёрные", "Лимон"],
  Аксессуар: ["Без аксессуара", "Очки", "Наушники", "Авиаторы"],
  Планировка: ["Мансарда", "Студия", "Мастерская"],
  Стены: ["Крем", "Мята", "Роза", "Небо", "Сирень", "Персик"],
  Пол: ["Дуб", "Ясень", "Орех", "Клён"],
  Окно: ["Панорама", "Двойное", "Тройное"],
  Свет: ["Дневной", "Тёплый", "Мягкий"],
  Мебель: ["Лён", "Глина", "Лес", "Пыльная роза", "Джинс", "Графит"],
  "Разрез глаз": ["Миндаль", "Круглые", "Узкие", "Приподнятые"],
  "Размер глаз": ["Средние", "Крупные", "Маленькие"],
  Посадка: ["Средняя", "Близко", "Широко"],
  Брови: ["Дуга", "Прямые", "С изломом", "Мягкие"],
  "Толщина бровей": ["Средние", "Тонкие", "Густые"],
  Ресницы: ["Короткие", "Длинные", "Без ресниц"],
  Нос: ["Прямой", "Курносый", "Широкий", "Тонкий"],
  Губы: ["Естественные", "Тонкие", "Полные"],
  Улыбка: ["Лёгкая", "Открытая", "Спокойная"],
  "Детали кожи": ["Чистая кожа", "Веснушки", "Родинка", "Румянец"],
  Щетина: ["Нет", "Усы", "Эспаньолка", "Борода"],
  Серьги: ["Нет", "Золото", "Жемчуг", "Кольца"],
  "Головной убор": ["Нет", "Бини", "Кепка"],
  Верх: ["Худи", "Футболка", "Куртка", "Свитер"],
  Узор: ["Без рисунка", "Полосы", "Цветок", "Горы"],
  Крой: ["Прямой", "Широкий", "Джоггеры"],
  Обувь: ["Кроссовки", "Ботинки", "Слипоны"],
  Плечи: ["Средние", "Узкие", "Широкие"],
  Ковер: ["Овал", "Прямоугольник", "Круг", "Без ковра"],
  Текстиль: ["Эвкалипт", "Терракота", "Шафран", "Лаванда", "Волна", "Лён"],
  Шторы: ["Льняные", "Цветные", "Жалюзи", "Без штор"],
  "За окном": ["Холмы", "Город", "Море", "Небо"],
  Отделка: ["Рейки", "Панели", "Однотонная"],
  Стол: ["Дуб", "Орех", "Белый", "Графит"],
  Диван: ["Классика", "Кресло", "Сканди"],
  Декор: ["Ботаника", "Закат", "Абстракция", "Без картины"],
  Светильник: ["Сфера", "Конус", "Двойной", "Нет"],
  Растение: ["Фикус", "Кактус", "Цветы", "Нет"],
  Подушки: ["Пара", "Одна", "Нет"],
  "Цвет губ": ["Роза", "Ягода", "Карамель", "Коралл"],
  Чёлка: ["Набок", "Прямая", "Открытый лоб"],
  Оправа: ["Графит", "Мёд", "Слива", "Мята"],
  "Цвет шапки": ["Коралл", "Синий", "Крем", "Графит"],
};
export const keys = Object.keys(options) as (keyof typeof options)[];
export const schema = z
  .object({
    version: z.literal(1),
    id: name,
    zone: name,
    room: roomSchema.optional(),
    decor: decorSchema.optional(),
    roomColors: roomColorsSchema.optional(),
    roomVariants: variantSchema.optional(),
    roomKit: kitSchema.optional(),
    step: index(2),
    user: name,
    worldName: z.string().trim().min(1).max(60).optional(),
    appearance: appearanceSchema.optional(),
    gender: z.enum(["male", "female"]).nullable().default(null),
    look: z
      .array(index(12))
      .transform((a) =>
        a.length === 16 ? [...a, ...Array(keys.length - 16).fill(0)] : a,
      )
      .pipe(
        z
          .array(index(12))
          .length(keys.length)
          .refine((a) => a.every((v, i) => v < options[keys[i]].length)),
      ),
    filters: z.object({ plan: z.string(), stat: index(5) }).optional(),
    dark: z.boolean(),
    sound: z.boolean(),
    reduce: z.boolean(),
    lite: z.boolean(),
    plans: z.array(plan),
    quests: z.array(occurrence),
    routines: z
      .array(z.object({ rule, cursor: date, important: z.boolean() }))
      .optional(),
    taskTemplates: z.array(rule).optional(),
    events: z.array(log),
    moods: z.array(
      z.object({ time: z.iso.datetime(), values: z.array(index(5)).length(3) }),
    ),
    slots: z.record(z.string(), z.string()),
    skills: z.array(name),
    activities: z.array(name),
  })
  .refine(
    (s) => !layoutFor(s.look[10], s.room, s.look[43] !== 3, s.roomKit).issue,
    "Invalid room arrangement",
  );
export type State = z.infer<typeof schema>;
export const skills = [
  "Личные задачи",
  "Обучение",
  "Общение",
  "Творчество",
  "Саморазвитие",
  "Развлечение",
  "Повседневные дела",
];
export function fresh(): State {
  return {
    version: 1,
    id: uid(),
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    step: 0,
    user: "Саша",
    gender: null,
    appearance: {},
    roomKit: {
      hidden: [
        "desk.mug",
        "desk.pencils",
        "desk.speaker",
        "desk.succulent",
        "desk.diary",
        "rear.cactus",
        "rear.vase",
        "rear.radio",
        "rear.lantern",
        "rear.rocket",
        "rear.stack",
      ],
    },
    look: keys.map(() => 0),
    dark: false,
    sound: true,
    reduce: false,
    lite: false,
    plans: [],
    quests: [],
    events: [],
    moods: [],
    slots: {},
    skills: [...skills],
    activities: [
      "Практика",
      "Изучение",
      "Повторение",
      "Прогулка",
      "Выступление",
    ],
  };
}
