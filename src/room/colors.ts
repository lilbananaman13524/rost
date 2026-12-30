import {
  isItem,
  itemKey,
  type ItemKey,
  variantOf,
  type Furniture,
} from "./items";
import { z } from "zod";
import type { State } from "../model";
import { color, palettes } from "../palettes";
import type { Piece } from "./layout";

export const finishesByPiece = {
  sofa: ["sofa", "cushions", "feet"],
  desk: ["desk", "legs"],
  chair: ["chair", "base"],
  bed: ["bed", "frame", "stripe", "pillow"],
  rug: ["rug"],
  plant: ["plant"],
} as const satisfies Record<Piece | "chair", readonly string[]>;
export const finishes = {
  legs: "Ножки стола",
  base: "Основание стула",
  stripe: "Полоса покрывала",
  pillow: "Подушка кровати",
  feet: "Ножки дивана",
  rear: "Задняя стена",
  left: "Левая стена",
  curtain: "Ткань штор",
  trim: "Оконная рама",
  sofa: "Обивка",
  cushions: "Подушки",
  desk: "Столешница",
  chair: "Сиденье стула",
  bed: "Покрывало",
  frame: "Каркас",
  rug: "Цвет ковра",
  plant: "Горшок",
};
export type Finish = keyof typeof finishes;
export const finishKeys = Object.keys(finishes) as Finish[];
export const roomColorsSchema = z.partialRecord(
  z.union([
    z.enum(finishKeys),
    itemKey,
    z.templateLiteral([
      z.union([z.enum(finishKeys), itemKey]),
      ":",
      z.enum(["1", "2"]),
    ]),
  ]),
  z.string().regex(/^#[0-9a-f]{6}$/i),
);
export const swatches = [
  ...new Set(
    [15, 35, 39, 11].flatMap((index) => palettes[index]).concat("#fff2dd"),
  ),
];
export function colorKey(s: State, key: Finish | ItemKey) {
  const owner = isItem(key)
    ? key
    : (Object.keys(finishesByPiece) as Furniture[]).find((id) =>
        (finishesByPiece[id] as readonly string[]).includes(key),
      );
  const variant = owner ? variantOf(s, owner) : 0;
  return variant === 1
    ? (`${key}:1` as const)
    : variant === 2
      ? (`${key}:2` as const)
      : key;
}
export function finishColor(s: State, key: Finish | ItemKey) {
  if (key === "curtain" && !s.look[36]) return "#fff2dd";
  const override = s.roomColors?.[colorKey(s, key)];
  if (override) return override;
  if (key.includes(".")) return "";
  if (key === "left" || key === "rear") return color(s.look, 11);
  if (key === "feet" || key === "base") return color(s.look, 39);
  if (key === "legs") return "#6b4337";
  if (key === "stripe") return color(s.look, 15);
  if (key === "pillow" || key === "trim") return "#fff2dd";
  if (key === "plant" && s.look[43] === 0) return "#fff2dd";
  if (key === "desk" || key === "frame") return color(s.look, 39);
  if (key === "sofa" || key === "chair") return color(s.look, 15);
  return color(s.look, 35);
}
