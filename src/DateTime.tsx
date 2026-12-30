import { useRef, useState } from "react";
import { CalendarDays, Clock3, ChevronLeft, ChevronRight } from "lucide-react";
import { day, shift, weekday } from "./model";

export function DateTime({
  label,
  value,
  change,
  time = false,
  optional = false,
}: {
  label: string;
  value: string;
  change: (v: string) => void;
  time?: boolean;
  optional?: boolean;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [open, toggle] = useState(false);
  const [draft, set] = useState("");
  const [month, move] = useState(day().slice(0, 7) + "-01");
  const start = shift(month, -weekday(month));
  const date = new Date(month + "T12:00");
  function save(v: string) {
    modal.current?.close();
    change(v);
  }
  return (
    <div className="dateControl">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        onClick={() => {
          const now = new Date();
          set(value || (time ? now.toTimeString().slice(0, 5) : day()));
          move((time ? day() : value || day()).slice(0, 7) + "-01");
          toggle(true);
          modal.current?.showModal();
          requestAnimationFrame(() => {
            modal.current
              ?.querySelectorAll("[aria-pressed=true]")
              .forEach((el) => el.scrollIntoView({ block: "center" }));
          });
        }}
      >
        {time ? <Clock3 size={16} /> : <CalendarDays size={16} />}
        {value
          ? time
            ? value
            : value.split("-").reverse().join(".")
          : "Выбрать"}
      </button>
      <dialog
        ref={modal}
        onClose={() => toggle(false)}
        aria-label={label}
        onClick={(e) => {
          if (e.target === modal.current) modal.current.close();
        }}
      >
        {open && (
          <div className="datePanel">
            <div className="row">
              <b>{label}</b>
              <button type="button" onClick={() => modal.current?.close()}>
                Отмена
              </button>
            </div>
            {time ? (
              <div className="clockColumns">
                {[24, 60].map((n, i) => (
                  <div key={n} aria-label={i ? "Минуты" : "Часы"}>
                    {Array.from({ length: n }, (_, v) => {
                      const part = String(v).padStart(2, "0");
                      return (
                        <button
                          type="button"
                          key={part}
                          aria-pressed={draft.split(":")[i] === part}
                          onClick={() =>
                            set(
                              i
                                ? draft.slice(0, 3) + part
                                : part + draft.slice(2),
                            )
                          }
                        >
                          {part}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            ) : (
              <>
                <div className="row">
                  <button
                    type="button"
                    aria-label="Предыдущий месяц"
                    onClick={() => move(shift(month, -1).slice(0, 7) + "-01")}
                  >
                    <ChevronLeft />
                  </button>
                  <b>
                    {date.toLocaleDateString("ru-RU", {
                      month: "long",
                      year: "numeric",
                    })}
                  </b>
                  <button
                    type="button"
                    aria-label="Следующий месяц"
                    onClick={() => move(shift(month, 32).slice(0, 7) + "-01")}
                  >
                    <ChevronRight />
                  </button>
                </div>
                <div className="monthGrid">
                  {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d) => (
                    <small key={d}>{d}</small>
                  ))}
                  {Array.from({ length: 42 }, (_, i) => {
                    const d = shift(start, i);
                    return (
                      <button
                        type="button"
                        key={d}
                        aria-label={d}
                        aria-pressed={d === draft}
                        data-muted={d.slice(0, 7) !== month.slice(0, 7)}
                        onClick={() => save(d)}
                      >
                        {Number(d.slice(-2))}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            <div className="row">
              {(optional || time) && (
                <button type="button" onClick={() => save("")}>
                  Очистить
                </button>
              )}
              <button
                type="button"
                className="primary"
                onClick={() => save(time ? draft : day())}
              >
                {time ? "Готово · " + draft : "Сегодня"}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
