import type { Focus } from "./avatars/Portrait";
import { Closet } from "./wardrobe/Closet";
import {
  type WardrobeCategory,
  wardrobeFocus,
  initialCategory,
} from "./wardrobe/Closet";
import {
  categories,
  choice,
  library,
  thumbnail,
  type Category,
} from "./avatars/library";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  BookOpen,
  Laptop,
  Palette,
  Dumbbell,
  Glasses,
  LockKeyhole,
  Plus,
  Trophy,
  ArrowRight,
  RotateCcw,
  LayoutGrid,
  Undo2,
  Redo2,
  ChevronLeft,
  ChevronRight,
  Check,
  ScanFace,
  Shirt,
  Shuffle,
  UserRound,
} from "lucide-react";
import { options, keys, type State } from "./model";
import { extras, extraRequirements, unlocked } from "./domain";
import { palettes } from "./palettes";
const room: Record<string, number[]> = {
  Основа: [10, 12, 38, 34],
  Окно: [13, 36, 37],
  Мебель: [40, 44],
  Декор: [41, 43, 42, 14],
  Коллекция: [],
};
type Look = Pick<State, "gender" | "appearance" | "slots">;
const rewardIcons = [BookOpen, Laptop, Palette, Dumbbell, Glasses];
function AvatarCollection({
  s,
  edit,
}: {
  s: State;
  edit: (change: (d: State) => void) => void;
}) {
  const owned = new Set(unlocked(s));
  function card(i: number) {
    const name = extras[i],
      Icon = rewardIcons[i];
    const slot = i === 4 ? "wear" : "action";
    const active =
      s.slots[slot] === name &&
      (slot !== "wear" || !s.appearance?.outfit?.eyewear);
    const locked = !owned.has(name);
    return (
      <button
        key={name}
        disabled={locked}
        aria-pressed={active}
        onClick={() =>
          edit((d) => {
            if (active) delete d.slots[slot];
            else {
              if (slot === "wear" && d.appearance?.outfit?.eyewear) {
                d.appearance.outfit = { ...d.appearance.outfit };
                delete d.appearance.outfit.eyewear;
              }
              d.slots[slot] = name;
            }
          })
        }
      >
        <Icon size={20} />
        <span className="grow">
          {name}
          <small>
            {locked ? extraRequirements[i] : active ? "Выбрано" : "Доступно"}
          </small>
        </span>
        {locked ? (
          <LockKeyhole size={16} />
        ) : active ? (
          <Check size={18} />
        ) : (
          <Plus size={18} />
        )}
      </button>
    );
  }
  return (
    <div className="avatarCollection">
      <h3>Аксессуары</h3>
      {card(4)}
      <h3>Анимации</h3>
      <small>Выбери одно любимое занятие аватара в комнате.</small>
      {[0, 1, 2, 3].map(card)}
    </div>
  );
}
function featureFocus(k: Category): Focus {
  if (k === "shoes") return "shoes";
  if (k === "body") return "full";
  if (k === "hair" || k === "dye") return "hair";
  if (k === "eyes" || k === "iris" || k === "brows") return "eyes";
  if (k === "lips" || k === "nose") return "lips";
  return k === "face" ? "head" : "face";
}
type History = { past: Look[]; future: Look[] };
type Props = {
  s: State;
  avatar: boolean;
  commit: (change: (s: State) => void) => unknown;
  preview: (focus: Focus, example?: State) => ReactNode;
  children: ReactNode;
  roomPanel?: (section: string) => ReactNode;
  itemMenu?: ReactNode;
};
export default function Studio({
  s,
  avatar,
  commit,
  preview,
  children,
  roomPanel,
  itemMenu,
}: Props) {
  const modern = avatar;
  const drawer = useRef<HTMLDivElement>(null);
  const [expanded, expand] = useState(false);
  function scrollStart() {
    expand(false);
    drawer.current?.scrollTo(0, 0);
  }
  const [mode, setMode] = useState<"appearance" | "clothing" | "collection">(
    "appearance",
  );
  const [sectionName, setSectionName] = useState<WardrobeCategory>(() =>
    initialCategory(s),
  );
  function pickCategory(category: WardrobeCategory) {
    setSectionName(category);
    zoom(wardrobeFocus(category));
    scrollStart();
  }
  const strip = useRef<HTMLDivElement>(null);
  function selectCategory(k: Category) {
    zoom(featureFocus(k));
    scrollStart();
    open(k);
  }
  function cycle(step: number) {
    selectCategory(
      categories[
        (categories.indexOf(menu) + categories.length + step) %
          categories.length
      ],
    );
  }
  const [menu, open] = useState<Category>("face");
  useLayoutEffect(() => {
    const row = strip.current;
    const target = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row || !target) return;
    const center = () => {
      row.scrollLeft =
        target.offsetLeft + (target.offsetWidth - row.clientWidth) / 2;
    };
    const observer = new ResizeObserver(center);
    observer.observe(row);
    center();
    return () => observer.disconnect();
  }, [mode, menu, s.gender]);
  const female = s.gender === "female",
    a = s.appearance ?? {};
  const sections = room;
  const [section, pick] = useState(Object.keys(sections)[0]);
  const [focus, zoom] = useState<Focus>("head");
  const closeup = !["full", "top", "bottom"].includes(focus);
  function applyGender(d: State, value: "male" | "female") {
    d.gender = value;
  }
  function sample(g: "male" | "female") {
    const example = { ...s, look: [...s.look], reduce: true };
    applyGender(example, g);
    return preview("head", example);
  }
  function change(i: number, n: number) {
    commit((d) => {
      d.look[i] = n;
    });
  }
  const needsChoice = avatar && s.step === 0 && !s.gender;
  const gender = avatar && (
    <div
      className={needsChoice ? "gender examples" : "gender"}
      role="group"
      aria-label="Пол"
    >
      {(["male", "female"] as const).map((g, i) => (
        <button
          key={g}
          aria-pressed={s.gender === g}
          onClick={() => editLook((d) => applyGender(d, g))}
        >
          {needsChoice ? sample(g) : <UserRound size={18} />}
          <span>
            {i ? "Женский" : "Мужской"}
            {needsChoice && <ArrowRight size={18} />}
          </span>
          {s.gender === g && <Check size={16} />}
        </button>
      ))}
    </div>
  );
  const sheet = avatar && s.step === 2;
  const [history, setHistory] = useState<History>({ past: [], future: [] });
  const current: Look = {
    gender: s.gender,
    appearance: s.appearance,
    slots: s.slots,
  };
  // History belongs to the mounted editor. A draft and the first-run autosave
  // both use the same commit path, keeping unrelated profile fields intact.
  async function applyLook(next: Look, historyAfter: History) {
    const ok = await commit((d) => {
      d.gender = next.gender;
      d.appearance = next.appearance;
      if (sheet) d.slots = next.slots;
    });
    if (ok !== false) setHistory(historyAfter);
  }
  function editLook(change: (d: State) => void) {
    const next = {
      ...s,
      slots: { ...s.slots },
      appearance: { ...s.appearance },
    };
    change(next);
    if (
      next.gender === s.gender &&
      next.slots.action === s.slots.action &&
      next.slots.wear === s.slots.wear &&
      JSON.stringify(next.appearance) === JSON.stringify(a)
    )
      return;
    return applyLook(
      { gender: next.gender, appearance: next.appearance, slots: next.slots },
      {
        past: needsChoice ? [] : [...history.past.slice(-99), current],
        future: [],
      },
    );
  }
  function move(back: boolean) {
    const { past, future } = history;
    const target = (back ? past : future).at(-1);
    if (!target) return;
    return applyLook(
      target,
      back
        ? { past: past.slice(0, -1), future: [...future, current] }
        : { past: [...past, current], future: future.slice(0, -1) },
    );
  }
  return (
    <div className={avatar ? "studio avatarStudio" : "studio"}>
      {needsChoice && (
        <p>
          Выбери стартовый образ. Внешность и одежду можно менять в любое время.
        </p>
      )}
      {!sheet && gender}
      {!needsChoice && (
        <>
          <div className="stage">
            {preview(focus)}
            {!itemMenu && (
              <div className="tools">
                {avatar && (
                  <button onClick={() => zoom(closeup ? "full" : "head")}>
                    {closeup ? <Shirt size={16} /> : <ScanFace size={16} />}
                    {closeup ? "В полный рост" : "Лицо крупно"}
                  </button>
                )}
                {(modern || sections[section].length > 0) && (
                  <button
                    aria-label={
                      modern
                        ? "Случайная внешность"
                        : "Случайный вариант раздела"
                    }
                    onClick={() =>
                      (modern ? editLook : commit)((d) => {
                        if (modern) {
                          const next = (d.appearance ??= {});
                          for (const k of categories) {
                            const items = library[k].items;
                            next[k] =
                              items[
                                Math.floor(Math.random() * items.length)
                              ].id;
                          }
                          return;
                        }
                        for (const i of sections[section])
                          d.look[i] = Math.floor(
                            Math.random() * options[keys[i]].length,
                          );
                      })
                    }
                  >
                    <Shuffle size={17} />
                  </button>
                )}
              </div>
            )}
            {avatar && (
              <div
                className="lookHistory"
                role="group"
                aria-label="История образа"
              >
                <button
                  aria-label="Действие назад"
                  title="Отменить действие"
                  disabled={!history.past.length}
                  onClick={() => move(true)}
                >
                  <Undo2 size={21} />
                </button>
                <button
                  aria-label="Действие вперёд"
                  title="Повторить действие"
                  disabled={!history.future.length}
                  onClick={() => move(false)}
                >
                  <Redo2 size={21} />
                </button>
              </div>
            )}
            {!modern && children}
            {!modern && !itemMenu && (
              <div className="categories">
                {Object.keys(sections).map((title) => (
                  <button
                    key={title}
                    aria-pressed={title === section}
                    onClick={(e) => {
                      pick(title);

                      e.currentTarget.scrollIntoView({
                        block: "nearest",
                        inline: "center",
                      });
                      window.scrollTo(0, 0);
                    }}
                  >
                    {title}
                  </button>
                ))}
              </div>
            )}
          </div>
          {modern && (
            <div className="drawer" ref={drawer}>
              <div className="studioMode">
                <button
                  aria-pressed={mode === "appearance"}
                  onClick={() => {
                    setMode("appearance");
                    zoom(featureFocus(menu));
                    scrollStart();
                  }}
                >
                  <UserRound size={16} />
                  Внешность
                </button>
                <button
                  aria-pressed={mode === "clothing"}
                  onClick={() => {
                    setMode("clothing");
                    pickCategory(sectionName);
                  }}
                >
                  <Shirt size={16} />
                  Гардероб
                </button>
                {sheet && (
                  <button
                    aria-pressed={mode === "collection"}
                    onClick={() => {
                      setMode("collection");
                      zoom("head");
                      scrollStart();
                    }}
                  >
                    <Trophy size={16} />
                    Коллекция
                  </button>
                )}
              </div>
              {mode === "collection" ? (
                <>
                  <AvatarCollection s={s} edit={editLook} />
                  <h3>Коллекционный гардероб</h3>
                  <Closet
                    s={s}
                    commit={editLook}
                    editionsOnly
                    category="Все вещи"
                    pick={(category) => {
                      setMode("clothing");
                      pickCategory(category);
                    }}
                  />
                </>
              ) : mode === "clothing" ? (
                <Closet
                  s={s}
                  commit={editLook}
                  category={sectionName}
                  pick={pickCategory}
                />
              ) : (
                <>
                  <div className="categoryBar">
                    <button
                      aria-label="Предыдущая категория"
                      onClick={() => cycle(-1)}
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <div
                      className="features"
                      ref={strip}
                      role="group"
                      aria-label="Категории внешности"
                    >
                      {categories.map((k) => (
                        <button
                          key={k}
                          aria-pressed={menu === k}
                          onClick={() => selectCategory(k)}
                        >
                          <span>{library[k].title}</span>
                        </button>
                      ))}
                    </div>
                    <button
                      aria-label="Следующая категория"
                      onClick={() => cycle(1)}
                    >
                      <ChevronRight size={18} />
                    </button>
                    <button
                      aria-expanded={expanded}
                      aria-label="Все категории внешности"
                      onClick={() => expand(!expanded)}
                    >
                      <LayoutGrid size={18} />
                    </button>
                  </div>
                  {expanded && (
                    <div className="featureMenu">
                      {categories.map((k) => (
                        <button
                          key={k}
                          aria-pressed={menu === k}
                          onClick={() => selectCategory(k)}
                        >
                          {library[k].title}
                        </button>
                      ))}
                    </div>
                  )}
                  {menu && (
                    <section
                      className="variantBox"
                      data-feature={menu}
                      aria-label={library[menu].title}
                    >
                      <div className="row">
                        <b>{choice(a, menu, female).name}</b>
                        <small style={{ whiteSpace: "nowrap" }}>
                          {library[menu].items.indexOf(
                            choice(a, menu, female),
                          ) + 1}{" "}
                          / {library[menu].items.length}
                        </small>
                      </div>
                      <div
                        className={
                          menu === "body"
                            ? "variants figures"
                            : choice(a, menu, female).color
                              ? "variants tones"
                              : "variants"
                        }
                      >
                        {library[menu].items.map((o) => (
                          <button
                            key={o.id}
                            aria-label={library[menu].title + " · " + o.name}
                            title={o.name}
                            aria-pressed={choice(a, menu, female) === o}
                            onClick={() =>
                              choice(a, menu, female) !== o &&
                              editLook((d) => {
                                (d.appearance ??= {})[menu] = o.id;
                              })
                            }
                          >
                            {o.color ? (
                              <i style={{ background: o.color }} />
                            ) : (
                              <img
                                decoding="async"
                                src={
                                  menu === "shoes"
                                    ? "/avatars/thumb/" + o.id + ".webp"
                                    : thumbnail(o.id, female)
                                }
                                alt=""
                              />
                            )}
                            {choice(a, menu, female) === o && (
                              <span className="chosenMark">
                                <Check size={12} />
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                </>
              )}
              {mode !== "collection" && (
                <button
                  className="clearLook"
                  type="button"
                  disabled={!Object.keys(a).length && !s.slots.wear}
                  onClick={() =>
                    editLook((d) => {
                      d.appearance = {};
                      delete d.slots.wear;
                    })
                  }
                >
                  <RotateCcw size={15} />
                  Сбросить образ
                </button>
              )}
              {sheet && mode !== "collection" && gender}
              {sheet && mode !== "collection" && children}
            </div>
          )}
          {!sheet && modern && children}
          {itemMenu ??
            (!modern && (
              <div key={section} className="choices">
                {section !== "Основа" && roomPanel?.(section)}
                {sections[section].map((i) => {
                  const key = keys[i];
                  return (
                    <div key={i} className="option">
                      <div className="row">
                        <b>{key}</b>
                        <small>{options[key][s.look[i]]}</small>
                      </div>
                      <div className="chips">
                        {options[key].map((v, n) => (
                          <button
                            key={v}
                            title={v}
                            aria-label={key + " · " + v}
                            aria-pressed={s.look[i] === n}
                            onClick={() => change(i, n)}
                            className={palettes[i] ? "swatch" : ""}
                            style={
                              palettes[i]
                                ? { backgroundColor: palettes[i][n] }
                                : {}
                            }
                          >
                            {palettes[i]
                              ? s.look[i] === n && <Check size={18} />
                              : v}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
                {section === "Основа" && roomPanel?.(section)}
              </div>
            ))}
        </>
      )}
    </div>
  );
}
