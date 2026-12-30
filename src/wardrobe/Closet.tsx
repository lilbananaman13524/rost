import { useRef, useState } from "react";
import { totals, wardrobeProgress } from "../domain";
import { stats } from "../model";
import { Check, Glasses, LockKeyhole, Gem, X } from "lucide-react";
import { assetURL } from "../avatars/library";
import {
  byId,
  categories,
  finishes,
  pieces,
  swatches,
  type Outfit,
  type Piece,
} from "./catalog";
import type { State } from "../model";

type Kind = (typeof categories)[Piece["template"]];
export type WardrobeCategory = Kind | "Все вещи";

function iconPath(path: string) {
  return (
    <svg
      viewBox="0 0 32 32"
      width="27"
      height="27"
      aria-hidden="true"
      fill="currentColor"
    >
      <path fillRule="evenodd" d={path} />
    </svg>
  );
}

const icons: Record<WardrobeCategory, React.ReactNode> = {
  "Все вещи": (
    <svg
      viewBox="0 0 32 32"
      width={28}
      height={28}
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M12 9a4 4 0 1 1 5 3l-1 1v2L3 23q-2 2 1 2h24q3 0 1-2l-13-8" />
    </svg>
  ),
  Футболки: iconPath(
    "M11 4Q16 10 21 4L26 6 31 14 25 18 23 14 24 28H8L9 14 7 18 1 14 6 6Z",
  ),
  Лонгсливы: iconPath(
    "M12 3Q16 9 20 3L26 6 31 25 26 27 22 14 23 29H9L10 14 6 27 1 25 6 6Z",
  ),
  Рубашки: iconPath(
    "M12 2H20L22 4 27 6 31 15 26 18 23 13 24 29H8L9 13 6 18 1 15 5 6 10 4ZM10 5 13 11 16 7 19 11 22 5 19 4 16 7 13 4ZM15 12H17V15H15ZM15 18H17V21H15ZM15 24H17V27H15Z",
  ),
  Свитеры: iconPath(
    "M12 1H20L21 5Q27 5 28 11L31 26 25 28 22 16 24 29H8L10 16 7 28 1 26 4 11Q5 5 11 5ZM8 10 16 15 24 10V13L16 18 8 13Z",
  ),
  Худи: iconPath(
    "M9 7Q10 1 16 1T23 7L27 9 31 25 26 27 23 16 24 29H8L9 16 6 27 1 25 5 9ZM11 7Q16 11 21 7 16 0 11 7ZM13 11V17H14V11ZM18 11V17H19V11ZM12 20 10 25H22L20 20Z",
  ),
  Штаны: iconPath("M7 3H25L29 28 20 30 16 13 12 30 3 28ZM9 6V7.5H23V6Z"),
  Шорты: iconPath(
    "M6 6H26L30 24 18 26 16 17 14 26 2 24ZM8 9V10.5H24V9ZM6 14 5 19 10 14ZM26 14 27 19 22 14Z",
  ),
  Шапки: iconPath(
    "M4 20Q4 6 16 6T28 20ZM2 21H30V27H2ZM13 4A3 3 0 1 0 19 4A3 3 0 1 0 13 4Z",
  ),
  Очки: <Glasses size={26} strokeWidth={2.6} />,
};
export function initialCategory(s: State): WardrobeCategory {
  const top = s.appearance?.outfit?.top;
  const item = top && byId.get(top.id);
  return item ? categories[item.template] : "Футболки";
}
export function wardrobeFocus(category: WardrobeCategory) {
  if (category === "Все вещи") return "full";
  const slot = pieces.find((p) => categories[p.template] === category)?.slot;
  return slot === "eyewear"
    ? "eyes"
    : slot === "hat"
      ? "hair"
      : (slot ?? "full");
}

export function Closet({
  s,
  commit,
  category,
  pick,
  editionsOnly = false,
}: {
  editionsOnly?: boolean;
  s: State;
  commit: (change: (d: State) => void) => unknown;
  category: WardrobeCategory;
  pick: (k: WardrobeCategory) => void;
}) {
  const [materialTab, setMaterialTab] = useState(false);
  const values = totals(s);
  const dialog = useRef<HTMLDialogElement>(null);
  const [detail, inspect] = useState<Piece>();
  const progress = detail?.unlock && wardrobeProgress(values, detail.unlock);
  const visible = editionsOnly
    ? pieces
        .filter((p) => p.unlock)
        .sort((a, b) => a.unlock!.level - b.unlock!.level)
    : pieces.filter(
        (item) =>
          category === "Все вещи" || categories[item.template] === category,
      );
  const slot = category === "Все вещи" ? undefined : visible[0]?.slot;
  const outfit = s.appearance?.outfit;
  const current = slot && outfit?.[slot];
  const piece = current && byId.get(current.id);
  const selected =
    piece && categories[piece.template] === category ? current : undefined;
  function change(slot: Piece["slot"], value?: Outfit[Piece["slot"]]) {
    commit((d) => {
      const appearance = (d.appearance ??= {});
      const outfit = { ...appearance.outfit };
      if (slot === "eyewear" && value) delete d.slots.wear;
      if (value) outfit[slot] = value;
      else delete outfit[slot];
      appearance.outfit = outfit;
    });
  }
  return (
    <div className="closet">
      {!editionsOnly && (
        <div className="rack" role="group" aria-label="Категории гардероба">
          {(Object.keys(icons) as WardrobeCategory[]).map((k) => (
            <button
              key={k}
              type="button"
              aria-label={k}
              title={k}
              aria-pressed={category === k}
              onClick={(e) => {
                setMaterialTab(false);
                pick(k);
                e.currentTarget.scrollIntoView({
                  block: "nearest",
                  inline: "center",
                  behavior: s.reduce ? "instant" : "smooth",
                });
              }}
            >
              {icons[k]}
            </button>
          ))}
        </div>
      )}
      {slot && selected && piece && (
        <>
          <div className="wearSettings">
            <b>На аватаре · {piece.title}</b>
            <button
              type="button"
              className="removeLayer"
              aria-label={"Снять · " + piece.title}
              title="Снять вещь"
              onClick={() => change(slot)}
            >
              <X size={15} />
            </button>
            <button
              type="button"
              aria-pressed={!materialTab}
              onClick={() => setMaterialTab(false)}
            >
              Цвет
            </button>
            <button
              type="button"
              aria-pressed={materialTab}
              onClick={() => setMaterialTab(true)}
            >
              Материал
            </button>
          </div>
          {materialTab ? (
            <div
              className="fabricOptions"
              role="group"
              aria-label="Материал вещи"
            >
              {(Object.keys(finishes) as (keyof typeof finishes)[]).map(
                (finish) => (
                  <button
                    key={finish}
                    type="button"
                    aria-pressed={(selected.finish ?? "original") === finish}
                    onClick={() => {
                      if ((selected.finish ?? "original") !== finish)
                        change(slot, { ...selected, finish });
                    }}
                  >
                    <i
                      className={finish}
                      style={{ backgroundColor: selected.color }}
                    />
                    {finishes[finish]}
                  </button>
                ),
              )}
            </div>
          ) : (
            <div className="dyes" role="group" aria-label="Цвет вещи">
              {Array.from(new Set([piece.color, ...swatches])).map((color) => (
                <button
                  key={color}
                  style={{ background: color }}
                  title={color === piece.color ? "Исходный цвет" : color}
                  aria-pressed={color === selected.color}
                  aria-label={"Цвет " + color}
                  onClick={() => change(slot, { ...selected, color })}
                >
                  {color === selected.color && <Check size={18} />}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {!editionsOnly && !selected && (
        <div className="wearSettings">
          <b>
            {category} · {visible.length}
          </b>
        </div>
      )}
      <div className="pieces" role="group" aria-label="Предметы гардероба">
        {visible.map((item) => {
          const req = item.unlock;
          const status = req && wardrobeProgress(values, req);
          const locked = status && !status.available;
          return (
            <button
              key={item.id}
              className={req ? "editionPiece" : undefined}
              aria-label={item.title}
              aria-haspopup={locked ? "dialog" : undefined}
              aria-description={
                locked
                  ? "Посмотреть условия получения"
                  : item.slot === "hat" || item.slot === "eyewear"
                    ? "Повторное нажатие снимает аксессуар"
                    : undefined
              }
              aria-pressed={outfit?.[item.slot]?.id === item.id}
              onClick={(event) => {
                if (locked) {
                  inspect(item);
                  dialog.current?.showModal();
                  return;
                }
                if (category === "Все вещи") pick(categories[item.template]);
                if (outfit?.[item.slot]?.id !== item.id) {
                  change(item.slot, { id: item.id, color: item.color });
                  event.currentTarget.closest(".drawer")?.scrollTo(0, 0);
                } else if (item.slot === "hat" || item.slot === "eyewear") {
                  change(item.slot);
                }
              }}
            >
              <img
                decoding="async"
                loading={
                  category === "Все вещи" && !editionsOnly ? "lazy" : "eager"
                }
                src={assetURL("thumb/wear-" + item.id + ".webp")}
                alt=""
              />
              {outfit?.[item.slot]?.id === item.id && (
                <span className="chosenMark">
                  <Check size={12} />
                </span>
              )}
              {req && status && (
                <>
                  <span
                    className="editionBadge"
                    role="img"
                    aria-label="Коллекционная вещь"
                  >
                    <Gem size={14} />
                  </span>
                  <small>
                    {stats[req.stat]} {req.level}
                  </small>
                  {locked ? (
                    <>
                      <span className="editionStatus">
                        <LockKeyhole size={12} />
                        {Math.floor((100 * status.xp) / status.target)}%
                      </span>
                      <progress
                        aria-label="Прогресс до открытия"
                        max={status.target}
                        value={status.xp}
                      />
                    </>
                  ) : (
                    <span className="editionStatus">
                      <Check size={13} />
                      Открыто
                    </span>
                  )}
                </>
              )}
            </button>
          );
        })}
      </div>
      <dialog
        className="editionDetail"
        aria-label="Коллекционная вещь"
        ref={dialog}
        onClose={() => inspect(undefined)}
      >
        {detail?.unlock && progress && (
          <>
            <small>Коллекция · {categories[detail.template]}</small>
            <img
              width="192"
              height="192"
              src={assetURL("thumb/wear-" + detail.id + ".webp")}
              alt={detail.title}
            />
            <h3>{detail.title}</h3>
            <p>
              {stats[detail.unlock.stat]} · ур. {detail.unlock.level}
            </p>
            <progress
              aria-label="Прогресс до открытия"
              max={progress.target}
              value={progress.xp}
            />
            <small>До открытия ещё {progress.target - progress.xp} XP</small>
          </>
        )}
        <button type="button" onClick={() => dialog.current?.close()}>
          Закрыть
        </button>
      </dialog>
    </div>
  );
}
