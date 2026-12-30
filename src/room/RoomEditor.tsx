import { Catalog, Thumbnail } from "./Catalog";
import {
  defaults,
  placements,
  available,
  freeSpot,
  fits,
  cabinetSpot,
  cabinetKey,
  surfaces,
  supports,
  type Spot,
  type Kit,
} from "./placement";
import {
  Plus,
  Minus,
  Focus,
  Home,
  Trash2,
  ArrowDown,
  ArrowUp,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import {
  shapes,
  variantOf,
  lookIndex,
  type Asset,
  type DesignKey,
} from "./items";
import { colorKey } from "./colors";
import { isItem, zones, type ItemKey, type InteriorItem } from "./items";
import { drawPaper, drawLandscape } from "./drawing";
import { windowBounds } from "./decor";
import { original, styles, styleLook, type Decor } from "./decor";
import type { Finish } from "./colors";
import { type ComponentProps, lazy, Suspense, useState, useRef } from "react";
import { Redo2, Undo2, RotateCw } from "lucide-react";
import Studio from "../Studio";
import { finishColor, finishes, finishesByPiece, swatches } from "./colors";
import { keys, options, type State } from "../model";
import {
  layoutFor,
  preset,
  rotatePiece,
  type Piece,
  type Arrangement,
} from "./layout";
import type { Controls } from "./drag";
const Scene = lazy(() => import("../Scene"));
import { FloorPlan, names } from "./FloorPlan";
// Some touch browsers suppress the click immediately after dragging the canvas.
function ItemButton({ onClick, ...props }: ComponentProps<"button">) {
  const lastTouch = useRef(-Infinity);
  return (
    <button
      {...props}
      onPointerUp={(event) => {
        if (event.pointerType !== "touch" || !event.isPrimary) return;
        const button = event.currentTarget;
        if (
          !button.contains(
            document.elementFromPoint(event.clientX, event.clientY),
          )
        )
          return;
        lastTouch.current = event.timeStamp;
        onClick?.(event);
      }}
      onClick={(event) => {
        if (event.detail === 0 || event.timeStamp - lastTouch.current > 500)
          onClick?.(event);
      }}
    />
  );
}
type Draft = Pick<
  State,
  | "room"
  | "decor"
  | "look"
  | "roomColors"
  | "roomVariants"
  | "roomKit"
  | "slots"
> & {
  rotated?: Piece;
};
type Props = { s: State; save: (draft: Draft) => void; close: () => void };
export function RoomEditor({ s, save, close }: Props) {
  const first = s.step === 1;
  const camera = useRef<Controls["camera"]["current"]>({});
  const [editing, edit] = useState(!first);
  const [draft, setDraft] = useState<Draft>({
    room: s.room,
    roomKit: s.roomKit,
    slots: s.slots,
    look: first ? styleLook(s.look) : s.look,
    decor: first ? styles[s.look[10]] : s.decor,
    roomColors: s.roomColors,
    roomVariants: s.roomVariants,
  });
  const [initial, setInitial] = useState(draft);
  const [past, setPast] = useState<Draft[]>([]),
    [future, setFuture] = useState<Draft[]>([]);
  const [target, select] = useState<Controls["selected"]>(null);
  const [showDesign, setDesign] = useState(false);

  const [inventory, setInventory] = useState<InteriorItem[]>([]);
  const item = inventory.find((entry) => entry.key === target);
  const piece = isItem(target) ? null : target;
  const selected = piece === "chair" ? "desk" : piece;
  const [message, warn] = useState("");
  const layout = draft.look[10],
    positions = draft.room ?? preset(layout);
  const current = { ...s, ...draft };

  const kit = draft.roomKit ?? {};
  const hidden = kit.hidden ?? [];
  const placed = placements(current);
  const spot = isItem(target) ? placed[target] : undefined;
  const plan = layoutFor(layout, positions, draft.look[43] !== 3, kit);
  const floorSlot = isItem(target)
    ? camera.current.floorSlot?.(target)
    : undefined;
  function rotateReward() {
    if (!floorSlot) return;
    const p = plan.floor[floorSlot];
    const next = {
      ...kit,
      floor: { ...kit.floor, [floorSlot]: { ...p, turn: (p.turn + 1) % 4 } },
    };
    const issue = layoutFor(
      layout,
      positions,
      draft.look[43] !== 3,
      next,
    ).issue;
    if (issue) warn(issue);
    else updateKit(next);
  }
  function updateKit(roomKit: Kit) {
    apply({ ...draft, roomKit });
  }
  function moveItem(id: ItemKey, p: Spot) {
    if (!fits(current, id, p)) {
      warn("Нет места. Попробуй другую позицию");
      return;
    }
    updateKit({ ...kit, spots: { ...kit.spots, [id]: p } });
  }
  function toggle(id: DesignKey) {
    const remove = isItem(id)
      ? inventory.some((i) => i.key === id)
      : !hidden.includes(id) &&
        !(
          (id === "plant" && draft.look[43] === 3) ||
          (id === "rug" && draft.look[34] === 3) ||
          (id === "chair" && hidden.includes("desk"))
        );
    const next: Kit = { ...kit, hidden: hidden.filter((k) => k !== id) };
    const look = [...draft.look];
    if (remove) {
      if (id === cabinetKey) delete next.cabinet;
      else next.hidden!.push(id);
    } else {
      if (id === "chair")
        next.hidden = next.hidden!.filter((k) => k !== "desk");
      if (id === "plant" && look[43] === 3) look[43] = 0;
      if (id === "rug" && look[34] === 3) look[34] = 0;
      if (isItem(id) && !kit.spots?.[id]) {
        if (
          (id.startsWith("desk.") && hidden.includes("desk")) ||
          (id === "desk.backrest" && hidden.includes("chair")) ||
          (id.startsWith("sofa.") && hidden.includes("sofa")) ||
          (id.startsWith("plant.") && hidden.includes("plant"))
        ) {
          warn("Сначала верни основную мебель");
          return;
        }
      }
      if (id === cabinetKey) {
        next.cabinet = cabinetSpot(current);
        if (!next.cabinet) {
          warn("Освободи место на полу");
          return;
        }
      } else if (isItem(id) && id.startsWith("extra.")) {
        const location = supports(id)
          .filter((surface) => available(current, surface))
          .map((surface) => freeSpot(current, id, surface))
          .find(Boolean);
        if (!location) {
          warn("Освободи место или добавь тумбочку");
          return;
        }
        next.spots = { ...kit.spots, [id]: location };
      }
    }
    const candidate = { ...current, roomKit: next, look };
    const issue = layoutFor(layout, positions, look[43] !== 3, next).issue;
    if (issue && !remove) {
      warn(issue);
      return;
    }
    const all = placements(candidate);
    if (
      !remove &&
      isItem(id) &&
      supports(id).length &&
      (next.spots?.[id] || defaults(candidate)[id]) &&
      !all[id]
    ) {
      warn("Сначала верни поверхность или освободи место");
      return;
    }
    apply({ ...draft, look, roomKit: next });
    if (remove) choose(null);
    else choose(id, true);
  }
  function equip(slot: string, name: string) {
    const slots = { ...draft.slots };
    if (slots[slot] !== name) {
      if (slot === "2" && hidden.includes("desk")) {
        warn("Сначала верни стол");
        return;
      }
      if (["3", "4", "award"].includes(slot) && hidden.includes("rear.shelf")) {
        warn("Сначала верни полку");
        return;
      }
    }
    if (slots[slot] === name) delete slots[slot];
    else slots[slot] = name;
    const candidate = { ...current, slots };
    const all = placements(candidate);
    if (
      slots[slot] &&
      Object.keys(placed).some(
        (key) => key.startsWith("extra.") && !all[key as ItemKey],
      )
    ) {
      warn("Освободи место для награды");
      return;
    }
    apply({ ...draft, slots });
  }
  function accessoryActions(id: ItemKey, p: Spot) {
    const step = p.surface === "wall" ? 0.08 : 0.04;
    return (
      <div className="placementPanel">
        <div className="chips">
          {supports(id)
            .filter((surface) => available(current, surface))
            .map((surface) => (
              <ItemButton
                key={surface}
                aria-pressed={surface === p.surface}
                onClick={() => {
                  if (surface === p.surface) return;
                  const next =
                    freeSpot(current, id, surface, p.turn) ??
                    freeSpot(current, id, surface);
                  if (next) moveItem(id, next);
                  else warn("На этой поверхности нет места");
                }}
              >
                {surfaces[surface]}
              </ItemButton>
            ))}
        </div>
        <div className="nudge">
          {(
            [
              [-1, 0, ArrowLeft, "Влево"],
              [0, -1, ArrowUp, "Вверх"],
              [0, 1, ArrowDown, "Вниз"],
              [1, 0, ArrowRight, "Вправо"],
            ] as const
          ).map(([dx, dz, Icon, label]) => (
            <ItemButton
              key={label}
              aria-label={label}
              onClick={() =>
                moveItem(id, {
                  ...p,
                  x: p.x + dx * step,
                  z: p.z + dz * step * (p.surface === "wall" ? -1 : 1),
                })
              }
            >
              <Icon size={16} />
            </ItemButton>
          ))}
          {p.surface !== "wall" && (
            <ItemButton
              onClick={() => moveItem(id, { ...p, turn: (p.turn + 1) % 4 })}
            >
              <RotateCw size={16} />
              90°
            </ItemButton>
          )}
        </div>
      </div>
    );
  }

  if (plan.issue && !plan.invalid.size && draft.rotated)
    plan.invalid.add(draft.rotated);
  function choose(id: Controls["selected"], design = false) {
    camera.current.design = design;
    setDesign(design);
    select(id);
    warn("");
  }
  function apply(next: Draft) {
    if (next.look[10] !== layout) {
      next.room = undefined;
      if (next.roomKit?.floor)
        next.roomKit = { ...next.roomKit, floor: undefined };
      if (next.roomKit?.cabinet)
        next.roomKit = {
          ...next.roomKit,
          cabinet: cabinetSpot({ ...s, ...next }),
        };
      next.rotated = undefined;
    }
    warn("");
    if (JSON.stringify(next) === JSON.stringify(draft)) return;
    setPast([...past.slice(-99), draft]);
    setFuture([]);
    setDraft(next);
    if (
      next.look[10] !== layout ||
      (next.look[43] === 3 && selected === "plant") ||
      (next.look[34] === 3 && selected === "rug")
    )
      select(null);
  }
  function change(update: (state: State) => void) {
    const next = { ...current, look: [...draft.look] };
    update(next);
    const changed = next.look[10] !== layout;
    apply({
      ...draft,
      look: changed ? styleLook(next.look) : next.look,
      decor: changed ? styles[next.look[10]] : draft.decor,
    });
  }
  function history(back: boolean) {
    const stack = back ? past : future;
    const restored = stack.at(-1);
    if (!restored) return;
    setPast(back ? past.slice(0, -1) : [...past, draft]);
    setFuture(back ? [...future, draft] : future.slice(0, -1));
    setDraft(restored);
    warn("");
    if (
      (isItem(target) && spot && !placements({ ...s, ...restored })[target]) ||
      restored.look[10] !== layout ||
      JSON.stringify(restored.slots) !== JSON.stringify(draft.slots) ||
      JSON.stringify(restored.roomKit?.hidden) !== JSON.stringify(kit.hidden) ||
      !!restored.roomKit?.cabinet !== !!kit.cabinet ||
      (restored.look[43] === 3 && selected === "plant") ||
      (restored.look[34] === 3 && selected === "rug")
    )
      select(null);
  }
  function move(room: Arrangement) {
    apply({ ...draft, room });
  }
  const title =
    item?.label ??
    (target === "chair"
      ? "Стул"
      : target === "desk"
        ? "Стол"
        : target === "sofa" && draft.look[40] === 1
          ? "Кресло"
          : selected
            ? names[selected]
            : "");
  function hint() {
    if (plan.issue || message) return <strong>{plan.issue || message}</strong>;
    if (!target)
      return s.lite
        ? "Выбери предмет на плане"
        : "Вращай комнату за свободное место";
    return spot
      ? title + " · " + surfaces[spot.surface]
      : item
        ? zones[item.zone]
        : title;
  }
  const controls: Controls = {
    selected: target,

    updateKit,
    inventory: setInventory,
    select: (id) => choose(id),
    warn,
    move,
    camera,
    invalid: plan.invalid,
  };
  const variants = {
    sofa: [40, 44],
    desk: [],
    bed: [],
    plant: [43],
    rug: [34],
  };
  function paint(key: Exclude<Finish, "left"> | ItemKey) {
    const storageKey = colorKey(current, key);
    const walls = key === "rear";
    const label = walls
      ? "Цвет стен"
      : isItem(key)
        ? "Цвет предмета"
        : finishes[key];
    const mixed =
      walls && finishColor(current, "left") !== finishColor(current, "rear");
    return (
      <div key={key} className="option">
        <div className="row">
          <b>{label}</b>
          {(draft.roomColors?.[storageKey] ||
            (walls && draft.roomColors?.left)) && (
            <button
              aria-label={"Сбросить цвет · " + label}
              onClick={() => {
                const roomColors = { ...draft.roomColors };
                delete roomColors[storageKey];
                if (walls) delete roomColors.left;
                apply({
                  ...draft,
                  roomColors: Object.keys(roomColors).length
                    ? roomColors
                    : undefined,
                });
              }}
            >
              Сбросить
            </button>
          )}
        </div>
        <div className="dyes">
          {swatches.map((hex) => (
            <ItemButton
              key={hex}
              style={{ backgroundColor: hex }}
              aria-label={label + " " + hex}
              aria-pressed={!mixed && finishColor(current, key) === hex}
              onClick={() =>
                apply({
                  ...draft,
                  roomColors: {
                    ...draft.roomColors,
                    [storageKey]: hex,
                    ...(walls ? { left: hex } : {}),
                  },
                })
              }
            />
          ))}
        </div>
      </div>
    );
  }
  const decor = draft.decor ?? original;
  function setting<K extends keyof Decor>(key: K, value: Decor[K]) {
    apply({
      ...draft,
      decor:
        key === "rear"
          ? {
              ...decor,
              rear: value as Decor["rear"],
              left: value as Decor["rear"],
            }
          : { ...decor, [key]: value },
    });
  }
  function choices<K extends "shape" | "rear">(
    key: K,
    title: string,
    values: Record<Decor[K], string>,
  ) {
    return (
      <div className="option">
        <b>{title}</b>
        <div className="chips">
          {(Object.keys(values) as Decor[K][]).map((v) => (
            <button
              key={v}
              aria-label={title + " · " + values[v]}
              aria-pressed={
                decor[key] === v &&
                (key !== "rear" || decor.left === decor.rear)
              }
              onClick={() => setting(key, v)}
            >
              {values[v]}
            </button>
          ))}
        </div>
      </div>
    );
  }
  function wallPreview(key: "rear" | "left") {
    if (!s.lite) return null;
    const length = key === "rear" ? 684 : 600;
    return (
      <canvas
        aria-label={finishes[key]}
        style={{
          width: "100%",
          maxWidth: 360,
          display: "block",
          margin: "auto",
        }}
        width={length}
        height={315}
        ref={(canvas) => {
          if (!canvas) return;
          const ctx = canvas.getContext("2d")!;
          ctx.fillStyle = finishColor(current, key);
          ctx.fillRect(0, 0, length, 315);
          const tile = drawPaper(decor[key]);
          if (tile) {
            ctx.globalCompositeOperation = "multiply";
            for (let x = 0; x < length; x += 88)
              for (let y = 0; y < 315; y += 88)
                ctx.drawImage(tile.canvas, x, y, 88, 88);
            ctx.globalCompositeOperation = "source-over";
          }
          if (key === "left") {
            const { w, h, y, z } = windowBounds(decor);
            const view = drawLandscape(
              decor,
              false,
              current.look[37],
              current.look[13],
              finishColor(current, "trim"),
            );
            ctx.drawImage(
              view.canvas,
              300 - 100 * z - 50 * w,
              315 - 100 * y - 50 * h,
              100 * w,
              100 * h,
            );
          }
        }}
      />
    );
  }
  function panel(section: string) {
    if (section === "Коллекция" || (section === "Мебель" && !s.lite))
      return (
        <Catalog
          collection={section === "Коллекция"}
          s={current}
          inventory={inventory}
          toggle={toggle}
          equip={equip}
          open={(id) => {
            if (isItem(id)) camera.current.focusItem?.(id);
            else camera.current.focusPiece?.(id);
            choose(id, true);
          }}
        />
      );
    if (section === "Основа")
      return (
        <section className="roomPaint">
          {wallPreview("rear")}
          {paint("rear")}
          {choices("rear", "Обои", {
            plain: "Без обоев",
            stripe: "Полосы",
            leaf: "Ветви",
            brick: "Кирпич",
            diamond: "Ромбы",
          })}
        </section>
      );
    if (section === "Окно")
      return (
        <div className="roomPaint">
          {wallPreview("left")}
          {choices("shape", "Форма окна", {
            rectangle: "Прямоугольник",
            arch: "Арка",
            oval: "Овал",
          })}
          {(
            [
              ["width", "Ширина", 100, 420],
              ["height", "Высота", 90, 240],
              ["horizontal", "По горизонтали", 0, 100],
              ["vertical", "По вертикали", 0, 100],
            ] as const
          ).map(([key, title, min, max]) => (
            <label className="windowRange" key={key}>
              {title}
              <output>
                {decor[key]}
                {min ? " см" : "%"}
              </output>
              <input
                aria-label={title}
                type="range"
                min={min}
                max={max}
                value={decor[key]}
                onChange={(e) => setting(key, e.target.valueAsNumber)}
              />
            </label>
          ))}
          {paint("trim")}
          {draft.look[36] === 1 && paint("curtain")}
        </div>
      );
  }
  function designMenu(id: DesignKey) {
    const model = isItem(id) ? (id.split(".")[1] as Asset) : id;
    return (
      <div className="option">
        <b>Вариант</b>
        <div className="chips designChoices">
          {shapes[model].map((name, n) => (
            <ItemButton
              key={name}
              aria-pressed={variantOf(current, id) === n}
              onClick={() => {
                if (id === "sofa" || id === "plant" || id === "rug")
                  change((d) => {
                    d.look[lookIndex[id]] = n;
                  });
                else
                  apply({
                    ...draft,
                    roomVariants: { ...draft.roomVariants, [id]: n },
                  });
              }}
            >
              <Thumbnail id={id} variant={n} />
              {name}
            </ItemButton>
          ))}
        </div>
      </div>
    );
  }
  const itemMenu = target && (item || selected) && (
    <section
      key={target + (showDesign ? "-shape" : "-paint")}
      className="itemMenu"
      aria-label={title}
    >
      <div className="row">
        <b>{title}</b>
        <ItemButton
          onClick={() => {
            camera.current.clear?.();
            choose(null);
          }}
        >
          К комнате
        </ItemButton>
      </div>
      {!s.lite && (
        <div className="objectTools">
          <ItemButton
            aria-label="Приблизить предмет"
            onClick={() => camera.current.inspect?.(target)}
          >
            <Focus size={17} />
          </ItemButton>
          <ItemButton onClick={() => choose(target, !showDesign)}>
            {showDesign ? "Палитра" : "Варианты"}
          </ItemButton>
          {floorSlot && (
            <ItemButton onClick={rotateReward}>
              <RotateCw size={16} />
              90°
            </ItemButton>
          )}
          {target === cabinetKey && kit.cabinet && (
            <ItemButton
              onClick={() =>
                updateKit({
                  ...kit,
                  cabinet: {
                    ...kit.cabinet!,
                    turn: (kit.cabinet!.turn + 1) % 4,
                  },
                })
              }
            >
              <RotateCw size={16} />
              90°
            </ItemButton>
          )}
          <ItemButton
            onClick={() => {
              if (item?.zone === "reward" || item?.zone === "display") {
                const slot = camera.current.rewardSlot?.(item.key);
                if (slot) {
                  equip(slot, draft.slots[slot]);
                  choose(null);
                }
              } else toggle(target);
            }}
          >
            <Trash2 size={16} />
            Убрать
          </ItemButton>
        </div>
      )}
      {showDesign ? designMenu(target) : item && paint(item.key)}
      {!showDesign &&
        piece &&
        finishesByPiece[piece]
          .filter((key) => key !== "cushions" || draft.look[44] !== 2)
          .map((key) => paint(key))}
      {!s.lite && !showDesign && (
        <div className="option">
          <b>Материал</b>
          <div className="chips">
            {(
              [
                ["matte", "Матовый"],
                ["satin", "Сатин"],
                ["metal", "Металл"],
              ] as const
            ).map(([id, label]) => (
              <ItemButton
                key={id}
                aria-pressed={(kit.materials?.[target] ?? "matte") === id}
                onClick={() =>
                  updateKit({
                    ...kit,
                    materials: { ...kit.materials, [target]: id },
                  })
                }
              >
                {label}
              </ItemButton>
            ))}
          </div>
        </div>
      )}
      {spot && isItem(target) && accessoryActions(target, spot)}
      {!showDesign &&
        selected &&
        (s.lite || selected === "sofa") &&
        variants[selected]
          .filter((i) => s.lite || i === 44)
          .map((i) => (
            <div className="option" key={i}>
              <b>{keys[i]}</b>
              <div className="chips">
                {options[keys[i]].map((label, n) => (
                  <ItemButton
                    key={label}
                    aria-pressed={draft.look[i] === n}
                    onClick={() =>
                      change((d) => {
                        d.look[i] = n;
                      })
                    }
                  >
                    {label}
                  </ItemButton>
                ))}
              </div>
            </div>
          ))}
    </section>
  );
  function preview() {
    if (s.lite)
      return (
        <FloorPlan s={current} controls={editing ? controls : undefined} />
      );
    return (
      <Suspense
        fallback={
          <div className="scene loading" role="status">
            Загрузка комнаты…
          </div>
        }
      >
        <Scene
          s={current}
          controls={editing ? controls : undefined}
          select={() => select(null)}
        />
      </Suspense>
    );
  }
  if (!editing)
    return (
      <div className="studio roomChoice">
        {preview()}
        <div className="chips">
          {options.Планировка.map((title, i) => (
            <button
              key={title}
              aria-pressed={layout === i}
              onClick={() =>
                change((d) => {
                  d.look[10] = i;
                })
              }
            >
              {title}
            </button>
          ))}
        </div>
        <button
          className="full"
          onClick={() => {
            setInitial(draft);
            setPast([]);
            setFuture([]);
            edit(true);
          }}
        >
          Изменить обстановку
        </button>
        <button
          className="primary full"
          title="Сохранить эту комнату"
          onClick={() => save(draft)}
        >
          Войти в мир
        </button>
      </div>
    );
  return (
    <div
      className="roomEditor"
      role="dialog"
      aria-modal="true"
      aria-label="Обстановка комнаты"
    >
      <Studio
        itemMenu={itemMenu}
        roomPanel={panel}
        s={current}
        avatar={false}
        commit={change}
        preview={preview}
      >
        {!s.lite && (
          <div className="cameraBar">
            {(
              [
                [Home, "Общий вид", () => camera.current.reset?.()],
                [Plus, "Приблизить", () => camera.current.zoomBy?.(1.3)],
                [Minus, "Отдалить", () => camera.current.zoomBy?.(1 / 1.3)],
              ] as const
            ).map(([Icon, label, action]) => (
              <ItemButton key={label} aria-label={label} onClick={action}>
                <Icon size={16} />
              </ItemButton>
            ))}
          </div>
        )}
        <div className="roomActions">
          <button
            onClick={() => {
              if (!first) return close();
              setDraft(initial);
              camera.current = {};
              warn("");
              select(null);
              edit(false);
            }}
          >
            Отмена
          </button>
          <button
            aria-label="Отменить изменение"
            disabled={!past.length}
            onClick={() => history(true)}
          >
            <Undo2 size={18} />
          </button>
          <button
            aria-label="Повторить изменение"
            disabled={!future.length}
            onClick={() => history(false)}
          >
            <Redo2 size={18} />
          </button>
          <button
            className="primary"
            disabled={!!plan.issue}
            onClick={() => save(draft)}
          >
            Сохранить
          </button>
        </div>
        <div className="roomHint" role="status">
          {!s.lite && (
            <ItemButton onClick={() => camera.current.top?.()}>
              Сверху
            </ItemButton>
          )}
          {hint()}
          {selected && (
            <ItemButton
              onClick={() => {
                const p = positions[selected];
                apply({
                  ...draft,
                  rotated: selected,
                  room: {
                    ...positions,
                    [selected]: rotatePiece(selected, p, layout),
                  },
                });
              }}
            >
              <RotateCw size={16} /> 90°
            </ItemButton>
          )}
        </div>
      </Studio>
    </div>
  );
}
