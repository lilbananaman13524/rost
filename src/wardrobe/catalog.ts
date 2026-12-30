import { collection, editions } from "./collection";
import { z } from "zod";
export const slots = ["top", "bottom", "hat", "eyewear"] as const;
export type Slot = (typeof slots)[number];
export const styles = [
  "Повседневный",
  "Спортивный",
  "Классический",
  "Уличный",
] as const;
export type Style = (typeof styles)[number];
export type Top = {
  front?:
    | "zip"
    | "buttons"
    | "henley"
    | "wrap"
    | "toggle"
    | "bib"
    | "quarter"
    | "lace";
  detail?:
    | "raglan"
    | "varsity"
    | "chevron"
    | "sash"
    | "yoke"
    | "cable"
    | "argyle"
    | "quilt"
    | "pleats"
    | "bibPocket"
    | "stars"
    | "twin"
    | "sailor"
    | "piping"
    | "rib"
    | "check"
    | "bow"
    | "utility"
    | "elbow";
  drape?: "box" | "bell" | "balloon" | "tail" | "split" | "curve";

  slot: "top";
  template: "tee" | "long" | "knit" | "hoodie" | "shirt";
  hem: number;
  sleeve: number;
  ease: number;
  collar: "crew" | "high" | "hood" | "point" | "v" | "shawl" | "stand" | "polo";
  pocket: "chest" | "pouch" | "none";
  cuff: number;
  folds: number;
  stripe: boolean;
};
export type Bottom = {
  cut?:
    | "taper"
    | "boot"
    | "wide"
    | "barrel"
    | "straight"
    | "jog"
    | "pleat"
    | "vent";
  trim?:
    | "cargo"
    | "stripe"
    | "crease"
    | "zip"
    | "belt"
    | "patch"
    | "chevron"
    | "kneepad"
    | "lace"
    | "double"
    | "straps"
    | "panel"
    | "tool"
    | "welt"
    | "piping"
    | "studs";

  slot: "bottom";
  template: "pants" | "shorts";
  hem: number;
  ease: number;
  folds: number;
  cuff: number;
  pocket: boolean;
};
export type Hat = {
  slot: "hat";
  template: "beanie" | "pom" | "cap" | "bucket" | "beret";
  rise: number;
  band: number;
  ribs: number;
};
export type Frames = {
  slot: "eyewear";
  template: "frames" | "round" | "pilot" | "cat" | "sport";
  radius: number;
  rim: number;
  roundness: number;
};
export const categories = {
  pants: "Штаны",
  shorts: "Шорты",
  tee: "Футболки",
  long: "Лонгсливы",
  knit: "Свитеры",
  hoodie: "Худи",
  shirt: "Рубашки",
  beanie: "Шапки",
  pom: "Шапки",
  cap: "Шапки",
  bucket: "Шапки",
  beret: "Шапки",
  frames: "Очки",
  round: "Очки",
  pilot: "Очки",
  cat: "Очки",
  sport: "Очки",
} as const;
export type Requirement = { stat: 0 | 1 | 2 | 3 | 4 | 5 | 6; level: number };
export type Piece = {
  unlock?: Requirement;
  id: string;
  title: string;
  color: string;
  style: Style;
} & (Top | Bottom | Hat | Frames);
const originals: Piece[] = [
  {
    id: "coast",
    style: styles[0],
    title: "Футболка",
    color: "#21857a",
    slot: "top",
    template: "tee",
    hem: 0.864,
    sleeve: 1.185,
    ease: 1,
    collar: "crew",
    pocket: "chest",
    cuff: 0.021,
    folds: 0.8,
    stripe: false,
  },
  {
    id: "river",
    style: styles[1],
    title: "Лонгслив",
    color: "#4367a1",
    slot: "top",
    template: "long",
    hem: 0.862,
    sleeve: 0.827,
    ease: 0.98,
    collar: "crew",
    pocket: "none",
    cuff: 0.044,
    folds: 0.68,
    stripe: true,
  },
  {
    id: "maple",
    style: styles[2],
    title: "Свитер",
    color: "#c16543",
    slot: "top",
    template: "knit",
    hem: 0.84,
    sleeve: 0.814,
    ease: 1.065,
    collar: "high",
    pocket: "none",
    cuff: 0.071,
    folds: 1.15,
    stripe: false,
  },
  {
    id: "mist",
    style: styles[3],
    title: "Худи",
    color: "#7260a2",
    slot: "top",
    template: "hoodie",
    hem: 0.831,
    sleeve: 0.816,
    ease: 1.09,
    collar: "hood",
    pocket: "pouch",
    cuff: 0.055,
    folds: 1.28,
    stripe: false,
  },
  {
    id: "trail",
    style: styles[3],
    title: "Штаны",
    color: "#344660",
    slot: "bottom",
    template: "pants",
    hem: 0.153,
    ease: 1,
    folds: 1,
    cuff: 0.047,
    pocket: true,
  },
  {
    id: "dune",
    style: styles[0],
    title: "Шорты",
    color: "#ad7743",
    slot: "bottom",
    template: "shorts",
    hem: 0.535,
    ease: 1.02,
    folds: 0.72,
    cuff: 0.033,
    pocket: true,
  },
  {
    id: "cedar",
    style: styles[0],
    title: "Шапка",
    color: "#267562",
    slot: "hat",
    template: "beanie",
    rise: 0.29,
    band: 0.092,
    ribs: 48,
  },
  {
    id: "ink",
    style: styles[2],
    title: "Очки",
    color: "#393047",
    slot: "eyewear",
    template: "frames",
    radius: 0.073,
    rim: 0.007,
    roundness: 0.77,
  },
];
export const pieces: Piece[] = [...originals, ...collection, ...editions];
export const swatches = [
  "#f8e6ca",
  "#eca949",
  "#c16543",
  "#b4445e",
  "#7260a2",
  "#4367a1",
  "#21857a",
  "#267562",
  "#ad7743",
  "#344660",
  "#393047",
  "#272528",
];
export const byId = new Map(pieces.map((p) => [p.id, p]));
export const finishes = {
  original: "Исходный",
  matte: "Матовый",
  satin: "Сатин",
  gloss: "Глянец",
};
export const outfitSchema = z
  .partialRecord(
    z.enum(slots),
    z.object({
      id: z.string(),
      color: z.string().regex(/^#[0-9a-f]{6}$/i),
      finish: z.enum(["original", "matte", "satin", "gloss"]).optional(),
    }),
  )
  .refine((v) => slots.every((k) => !v[k] || byId.get(v[k].id)?.slot === k));
export type Outfit = z.infer<typeof outfitSchema>;
