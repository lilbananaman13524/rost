import { z } from "zod";
export const assetNames = {
  mug: "Кружка",
  pencils: "Карандашница",
  mouse: "Мышь",
  speaker: "Колонка",
  computer: "Монитор",
  dualMonitors: "Два монитора",
  laptop: "Ноутбук",
  notebook: "Блокнот",
  diary: "Ежедневник",
  keyboard: "Клавиатура",
  phone: "Смартфон",
  radio: "Радио",
  deskLamp: "Настольная лампа",
  floorLamp: "Торшер",
  lantern: "Фонарик",
  succulent: "Суккулент",
  cactus: "Кактус",
  bouquet: "Букет",
  palm: "Пальма",
  vase: "Ваза",
  clock: "Часы",
  photo: "Фоторамка",
  diploma: "Диплом",
  trophy: "Кубок",
  rocket: "Ракета",
  bear: "Медвежонок",
  books: "Книги",
  stack: "Стопка книг",
  bookcase: "Книжный шкаф",
  shelf: "Полка",
  drawers: "Тумба",
  backrest: "Спинка стула",
  bolster: "Валик",
  mat: "Спортивный коврик",
  dumbbells: "Гантели",
  fitball: "Фитбол",
  rack: "Стойка с гантелями",
  easel: "Мольберт",
  palette: "Палитра",
  guitar: "Гитара",
  calendar: "Календарь",
  pinboard: "Органайзер",
  sketchbook: "Скетчбук",
  doubleEasel: "Творческое пространство",
  planner: "Планер",
};
export type Asset = keyof typeof assetNames;
export const rewardModels: Record<string, Asset[]> = {
  "0": ["mat", "dumbbells", "fitball", "rack"],
  "1": ["sketchbook", "easel", "palette", "doubleEasel"],
  "2": ["notebook", "laptop", "computer", "dualMonitors"],
  "3": ["diary", "stack", "bookcase", "books"],
  "4": ["photo", "diary", "phone", "radio"],
  "5": ["calendar", "clock", "pinboard", "planner"],
  "6": ["bouquet", "photo", "floorLamp", "palm"],
  award: ["diploma"],
};
export const catalog = Object.keys(assetNames) as Asset[];
export const zones = {
  desk: "Рабочее место",
  sofa: "Зона отдыха",
  plant: "Растения",
  rear: "Полка и стены",
  left: "У окна",
  reward: "Награды",
  display: "Коллекция",
  extra: "Дополнения",
  gallery: "Малая рама",
};
export type Zone = keyof typeof zones;
// Names are stable even if the other copy of a model leaves the room.
export function rewardZone(slot: string, model: Asset) {
  return (slot === "2" && model === "notebook") ||
    (slot === "4" && model === "diary") ||
    (slot === "6" && model === "photo")
    ? "display"
    : "reward";
}
export const itemKey = z.templateLiteral([
  z.enum(Object.keys(zones) as Zone[]),
  ".",
  z.enum(catalog),
]);
export type ItemKey = z.infer<typeof itemKey>;
export type InteriorItem = { key: ItemKey; zone: Zone; label: string };
export function isItem(id: string | null): id is ItemKey {
  return !!id && id.includes(".");
}

export const shapes = {
  mug: ["Классика", "Чайная пара", "Термокружка"],
  pencils: ["Классика", "Двойная", "Коробочка"],
  mouse: ["Классика", "Игровая", "Трекбол"],
  speaker: ["Классика", "Мини", "Студийная"],
  dualMonitors: ["Парные", "Широкие", "На кронштейне"],
  computer: ["Классика", "Широкий", "На двух ножках"],
  laptop: ["Классика", "Ультрабук", "Ретро"],
  notebook: ["Классика", "На пружине", "С закладками"],
  diary: ["Классика", "На кольцах", "С застёжкой"],
  keyboard: ["Классика", "Механическая", "Компактная"],
  phone: ["Классика", "Док-станция", "На ножке"],
  radio: ["Классика", "Бумбокс", "Ретро"],
  deskLamp: ["Классика", "Грибок", "Сфера"],
  floorLamp: ["Классика", "Тренога", "Два шара"],
  lantern: ["Классика", "Походный", "Домик"],
  succulent: ["Классика", "В чаше", "В ящичке"],
  cactus: ["Классика", "Опунция", "Круглый"],
  bouquet: ["Классика", "Тюльпаны", "Гортензия"],
  palm: ["Классика", "На стволе", "Куст"],
  vase: ["Классика", "Амфора", "Бутыль"],
  clock: ["Классика", "С маятником", "Будильник"],
  photo: ["Классика", "Арка", "Диптих"],
  diploma: ["Классика", "С лентами", "С короной"],
  trophy: ["Классика", "Звезда", "Медаль"],
  rocket: ["Классика", "Шаттл", "Спутник"],
  bear: ["Классика", "С бантом", "В шапке"],
  books: ["Классика", "С упорами", "Лесенка"],
  stack: ["Классика", "Поворот", "С ремешком"],
  bookcase: ["Классика", "С ящиком", "Арочный"],
  shelf: ["Классика", "Подвесная", "С бортами"],
  drawers: ["Классика", "Две дверцы", "С нишей"],
  backrest: ["Классика", "Реечная", "Овальная"],
  bolster: ["Классика", "Бант", "Конфета"],
  mat: ["Классика", "С ремнями", "С блоками"],
  dumbbells: ["Классика", "С гранями", "Наборные"],
  fitball: ["Классика", "С ручкой", "Массажный"],
  rack: ["Классика", "С ящиком", "С перекладиной"],
  easel: ["Классика", "Студийный", "С ящиком"],
  sketchbook: ["На пружине", "С резинкой", "С закладками"],
  doubleEasel: ["Дуэт", "С ящиком", "С полкой"],
  palette: ["Классика", "Прямоугольная", "С кистями"],
  guitar: ["Классика", "Укулеле", "Электрогитара"],
  calendar: ["Классика", "Отрывной", "На кольцах"],
  planner: ["С зажимом", "На пружине", "С закладками"],
  pinboard: ["Классика", "Карман", "Сетка"],
  desk: ["Классика", "На ножках", "С царгой"],
  chair: ["Классика", "На ножках", "На полозьях"],
  bed: ["Классика", "Мягкое изголовье", "Рейки"],
  sofa: ["Классика", "Кресло", "Сканди"],
  rug: ["Овал", "Прямоугольник", "Круг"],
  plant: ["Фикус", "Кактус", "Цветы"],
} satisfies Record<
  Asset | "desk" | "chair" | "bed" | "sofa" | "rug" | "plant",
  [string, string, string]
>;
export type Furniture = Exclude<keyof typeof shapes, Asset>;
export type DesignKey = ItemKey | Furniture;
export const furniture = [
  "desk",
  "chair",
  "bed",
  "sofa",
  "rug",
  "plant",
] as const;
export const designKey = z.union([itemKey, z.enum(furniture)]);
export const variantSchema = z.partialRecord(designKey, z.int().min(0).max(2));
export const lookIndex = { sofa: 40, rug: 34, plant: 43 };
export function variantOf(
  state: Pick<import("../model").State, "look" | "roomVariants">,
  key: DesignKey,
) {
  if (key === "sofa" || key === "rug" || key === "plant")
    return state.look[lookIndex[key]];
  return state.roomVariants?.[key] ?? 0;
}
