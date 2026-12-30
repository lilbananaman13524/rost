import { original, windowBounds } from "./decor";
import { type CSSProperties, useState, type PointerEvent } from "react";
import type { State } from "../model";
import { unlocked } from "../domain";
import { finishColor } from "./colors";
import { color } from "../palettes";
import type { Controls } from "./drag";
import {
  footprint,
  layoutFor,
  preset,
  snap,
  type Piece,
  type Arrangement,
} from "./layout";

export const names = {
  desk: "Стол и стул",
  bed: "Кровать",
  sofa: "Диван",
  plant: "Растение",
  rug: "Ковёр",
};
type Props = { s: State; controls?: Controls; select?: (item: string) => void };
type Drag = {
  id: Piece;
  repeat: boolean;
  moved: boolean;
  pointer: number;
  x: number;
  y: number;
  preview: Arrangement;
  issue: string;
};

export function FloorPlan({ s, controls, select }: Props) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const a = s.look;
  const decor = s.decor ?? original;
  const { w, z } = windowBounds(decor);
  const positions = s.room ?? preset(a[10]);
  const items: Piece[] = ["rug", "bed", "desk", "sofa", "plant"];
  const chairHidden = s.roomKit?.hidden?.includes("chair");
  const labels = {
    ...names,
    desk: chairHidden ? "Стол" : names.desk,
    sofa: a[40] === 1 ? "Кресло" : "Диван",
  };
  const rewards = select ? [...new Set(unlocked(s))] : [];
  const roomWidth = 6.84,
    roomDepth = 6;
  function start(e: PointerEvent<HTMLDivElement>, id: Piece) {
    if (!controls || drag || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const u = (e.clientX - rect.left) / rect.width,
      v = (e.clientY - rect.top) / rect.height;
    const depth = [v, u, 1 - v, 1 - u][positions[id].turn];
    const target = id === "desk" && !chairHidden && depth > 0.5 ? "chair" : id;
    controls.select(target);
    controls.warn("");
    setDrag({
      id,
      repeat: controls.selected === target,
      moved: false,
      pointer: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      preview: positions,
      issue: "",
    });
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (!drag || !controls || e.pointerId !== drag.pointer) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (
      drag.preview[drag.id].x === positions[drag.id].x &&
      drag.preview[drag.id].z === positions[drag.id].z &&
      Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4
    )
      return;
    const p = positions[drag.id];
    const next = snap(drag.id, {
      ...p,
      x: p.x + ((e.clientX - drag.x) * roomWidth) / rect.width,
      z: p.z + ((e.clientY - drag.y) * roomDepth) / rect.height,
    });
    const preview = { ...positions, [drag.id]: next };
    const { issue } = layoutFor(a[10], preview, a[43] !== 3, s.roomKit);
    controls.warn(issue);
    setDrag({ ...drag, moved: true, preview, issue });
  }
  function finish(e: PointerEvent<HTMLDivElement>) {
    if (!drag || drag.pointer !== e.pointerId) return;
    if (!drag.moved && drag.repeat && e.type === "pointerup")
      controls?.select(null);
    if (
      drag.moved &&
      e.type === "pointerup" &&
      (!drag.issue ||
        (controls?.invalid.size &&
          !layoutFor(a[10], drag.preview, a[43] !== 3, s.roomKit).outside))
    )
      controls?.move(drag.preview);
    setDrag(null);
  }
  return (
    <section className="floorView" aria-label="Облегчённый режим">
      <b>Облегчённый режим · {s.user}</b>
      <div
        className="floorPlan"
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) controls?.select(null);
        }}
        data-editable={!!controls}
        style={{
          backgroundColor: color(a, 12),
          borderColor: finishColor(s, "rear"),
          borderLeftColor: finishColor(s, "left"),
        }}
        onPointerMove={move}
        onPointerUp={finish}
        onLostPointerCapture={finish}
        onPointerCancel={finish}
      >
        <span
          className="planWindow"
          style={{
            top: (0.5 + (z - w / 2) / 6) * 100 + "%",
            height: (w / 6) * 100 + "%",
            borderColor: finishColor(s, "trim"),
          }}
        />
        {s.roomKit?.cabinet && (
          <div
            role="img"
            aria-label="Тумбочка"
            className="planPiece"
            style={{
              left:
                (0.5 + (s.roomKit.cabinet.x - 0.36) / roomWidth) * 100 + "%",
              top: (0.5 + (s.roomKit.cabinet.z - 0.36) / roomDepth) * 100 + "%",
              width: 72 / roomWidth + "%",
              height: 72 / roomDepth + "%",
              backgroundColor: finishColor(s, "desk"),
              borderRadius: "16%",
            }}
          />
        )}
        {items.map((id) => {
          if (s.roomKit?.hidden?.includes(id)) return null;
          if ((id === "plant" && a[43] === 3) || (id === "rug" && a[34] === 3))
            return null;
          const p = (drag?.preview ?? positions)[id];
          const b = footprint(id, p);
          const active =
            controls?.selected === id ||
            (id === "desk" && controls?.selected === "chair");
          const invalid = controls?.invalid.has(id) || (active && drag?.issue);
          const paint = invalid ? "#e94334" : finishColor(s, id);
          return (
            <div
              key={id}
              role="img"
              aria-label={labels[id]}
              className={"planPiece " + id}
              onPointerDown={(e) => start(e, id)}
              style={{
                left: (0.5 + b.left / roomWidth) * 100 + "%",
                top: (0.5 + b.top / roomDepth) * 100 + "%",
                width: ((b.right - b.left) * 100) / roomWidth + "%",
                height: ((b.bottom - b.top) * 100) / roomDepth + "%",
                outline:
                  active || invalid
                    ? "3px solid " + (invalid ? "#c72f14" : "#106452")
                    : undefined,
              }}
            >
              <i
                style={
                  {
                    "--seat": chairHidden
                      ? "transparent"
                      : finishColor(s, "chair"),
                    "--stripe": finishColor(s, "stripe"),
                    "--bedPillow": finishColor(s, "pillow"),
                    "--frame": finishColor(s, "frame"),
                    "--pillow": finishColor(s, "cushions"),
                    color: paint,
                    backgroundColor: id === "desk" ? undefined : paint,
                    rotate: -90 * p.turn + "deg",
                    width: p.turn % 2 ? "100cqh" : "100%",
                    height: p.turn % 2 ? "100cqw" : "100%",
                    borderRadius:
                      id === "rug" && a[34] !== 1 ? "50%" : undefined,
                  } as CSSProperties
                }
              >
                {id === "sofa" && a[44] !== 2 && <span className="pillow" />}
              </i>
            </div>
          );
        })}
      </div>
      {rewards.length > 0 && (
        <div className="chips">
          {rewards.map((item) => (
            <button key={item} onClick={() => select?.(item)}>
              {item}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
