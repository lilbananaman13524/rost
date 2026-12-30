import { Armchair, Box, Check, Plus, Trophy, LockKeyhole } from "lucide-react";
import { useState } from "react";
import { stats, type State } from "../model";
import { rewards, unlocked, thresholds } from "../domain";
import {
  rewardModels,
  assetNames,
  catalog,
  furniture,
  isItem,
  variantOf,
  zones,
  type ItemKey,
  type InteriorItem,
  type DesignKey,
  type Asset,
} from "./items";
import { assetOf, cabinetKey, extras, placements } from "./placement";
import previews from "./previews.webp";

const furnitureNames = {
  desk: "Стол",
  chair: "Стул",
  sofa: "Диван",
  bed: "Кровать",
  plant: "Растение",
  rug: "Ковёр",
};
const atlasRows = Math.ceil((catalog.length + furniture.length) / 3);
export function Thumbnail({ id, variant }: { id: DesignKey; variant: number }) {
  const offset = isItem(id)
    ? catalog.indexOf(assetOf(id))
    : catalog.length + furniture.indexOf(id);
  const index = offset * 3 + variant;
  return (
    <span
      aria-hidden
      className="furnImage"
      style={{
        backgroundSize: "900% " + atlasRows * 100 + "%",
        backgroundImage: "url(" + previews + ")",
        backgroundPosition:
          (index % 9) * 12.5 +
          "% " +
          (Math.floor(index / 9) * 100) / (atlasRows - 1) +
          "%",
      }}
    />
  );
}

export function Catalog({
  collection,
  s,
  inventory,
  open,
  toggle,
  equip,
}: {
  collection: boolean;
  s: State;
  inventory: InteriorItem[];
  open: (id: DesignKey) => void;
  toggle: (id: DesignKey) => void;
  equip: (slot: string, item: string) => void;
}) {
  const [page, setPage] = useState(0);
  const hidden = s.roomKit?.hidden ?? [];
  const placed = placements(s);
  const owned = new Set(unlocked(s));
  const additions: ItemKey[] = [
    cabinetKey,
    ...extras.map((id): ItemKey => ("extra." + id) as ItemKey),
  ];
  const inRoom = (id: DesignKey) =>
    isItem(id)
      ? inventory.some((i) => i.key === id)
      : !hidden.includes(id) &&
        !(
          (id === "chair" && hidden.includes("desk")) ||
          (id === "plant" && s.look[43] === 3) ||
          (id === "rug" && s.look[34] === 3)
        );
  function card(id: DesignKey) {
    const present = inRoom(id);
    const label =
      id === cabinetKey
        ? "Тумбочка"
        : isItem(id)
          ? assetNames[assetOf(id)]
          : furnitureNames[id];
    return (
      <button
        key={id}
        type="button"
        className="furnCard"
        onClick={() => (present ? open(id) : toggle(id))}
        aria-label={present ? label : "Добавить · " + label}
      >
        <Thumbnail id={id} variant={variantOf(s, id) % 3} />
        <span>{label}</span>
        {!present && <Plus size={15} />}
      </button>
    );
  }
  function group(title: string, ids: DesignKey[]) {
    if (!ids.length) return null;
    return (
      <div key={title} className="furnGroup">
        <b>{title}</b>
        <div className="furnGrid">{ids.map(card)}</div>
      </div>
    );
  }
  function award(
    slot: string,
    name: string,
    model: Asset,
    level?: number | string,
  ) {
    const allowed = owned.has(name),
      active = s.slots[slot] === name;
    return (
      <button
        key={name}
        className="furnCard"
        disabled={!allowed}
        aria-pressed={active}
        onClick={() => equip(slot, name)}
      >
        <Thumbnail id={("reward." + model) as ItemKey} variant={0} />
        <span>{name}</span>
        {!allowed ? (
          <small>
            {collection && <LockKeyhole size={12} />}{" "}
            {typeof level === "number" ? `Ур. ${level}` : level}
          </small>
        ) : active ? (
          <Check size={16} />
        ) : (
          <Plus size={16} />
        )}
      </button>
    );
  }
  const special = [...owned].filter(
    (name) => name.startsWith("Диплом") || name === "Гитара",
  );
  function specialCards() {
    return special.map((name) =>
      name === "Гитара"
        ? award("1", name, "guitar")
        : award("award", name, "diploma"),
    );
  }
  const awardGroups = rewards.map((row, i) => (
    <div className="furnGroup" key={i}>
      <b>{stats[i]}</b>
      <div className="furnGrid">
        {row.map((name, j) =>
          award(String(i), name, rewardModels[i][j], thresholds[j]),
        )}
      </div>
    </div>
  ));
  if (collection) {
    return (
      <div className="roomPaint catalog">
        {awardGroups}
        <div className="furnGroup">
          <b>Особые предметы</b>
          <div className="furnGrid">
            {specialCards()}
            {!owned.has("Гитара") &&
              award(
                "1",
                "Гитара",
                "guitar",
                "Получи XP творчества за музыку или гитару",
              )}
            {!special.some((name) => name.startsWith("Диплом")) &&
              award("award", "Диплом", "diploma", "Заверши план")}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="roomPaint catalog">
      <div className="furnTabs">
        {(
          [
            ["В комнате", Armchair],
            ["Добавить", Box],
            ["Награды", Trophy],
          ] as const
        ).map(([label, Icon], i) => (
          <button
            key={i}
            aria-pressed={page === i}
            onClick={(event) => {
              event.currentTarget.closest(".choices")?.scrollTo(0, 0);
              setPage(i);
            }}
          >
            <Icon size={16} />
            {String(label)}
          </button>
        ))}
      </div>
      {page === 0 && (
        <>
          {group("Основная мебель", furniture.filter(inRoom))}
          {Object.entries(zones).map(([zone, label]) =>
            group(
              label,
              inventory
                .filter((i) => {
                  const p = placed[i.key];
                  const owner = p
                    ? (
                        {
                          desk: "desk",
                          wall: "rear",
                          shelf: "rear",
                          cabinet: "extra",
                        } as const
                      )[p.surface]
                    : i.zone;
                  return owner === zone;
                })
                .map((i) => i.key),
            ),
          )}
        </>
      )}
      {page === 1 && (
        <>
          {group(
            "Вернуть в комнату",
            Array.from(
              new Set([
                ...hidden.filter((id) => !id.startsWith("extra.")),
                ...furniture.filter((id) => !inRoom(id)),
              ]),
            ),
          )}
          {group(
            "Мебель и декор",
            additions.filter((id) => !inRoom(id)),
          )}
        </>
      )}
      {page === 2 && (
        <>
          {special.length > 0 && (
            <div className="furnGroup">
              <b>Коллекция</b>
              <div className="furnGrid">{specialCards()}</div>
            </div>
          )}
          {awardGroups}
        </>
      )}
    </div>
  );
}
