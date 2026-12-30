import { MathUtils } from "three";
import { extras, rewards } from "../domain";
export const ease = (v: number, a = 0, b = 1) => MathUtils.smoothstep(v, a, b);
export const half = Math.PI / 2;
export type Point = { x: number; z: number; yaw: number };
import { layoutFor } from "./layout";
export { layoutFor };
type Place = "free" | "sofa" | "bed" | "desk";
type Spec = {
  place: Place;
  weight: number;
  min: number;
  max: number;
  cool: number;
  requires?: string;
};
export const activities = {
  idle: { place: "free", weight: 2, min: 2, max: 4.5, cool: 7 },
  phone: { place: "sofa", weight: 4, min: 14, max: 30, cool: 18 },
  read: { place: "sofa", weight: 5, min: 22, max: 46, cool: 24 },
  work: {
    place: "desk",
    weight: 5,
    min: 30,
    max: 66,
    cool: 24,
    requires: "computer",
  },
  sleep: { place: "bed", weight: 2, min: 45, max: 96, cool: 64 },
  rest: { place: "bed", weight: 1.5, min: 24, max: 48, cool: 38 },
  draw: {
    place: "desk",
    weight: 5,
    min: 27,
    max: 54,
    cool: 20,
    requires: "pencil",
  },
  stretch: {
    place: "free",
    weight: 5,
    min: 15,
    max: 27,
    cool: 16,
    requires: "stretch",
  },
} as const satisfies Record<string, Spec>;
export type Activity = keyof typeof activities | "wave";
export type Phase =
  "turn" | "walk" | "face" | "enter" | "perform" | "exit" | "wait";
const angle = (d: number) => Math.atan2(Math.sin(d), Math.cos(d));
let lastGreeting = -Infinity;
let lastLook = -Infinity;
export function greet(now: number) {
  if (now - lastGreeting < 60000) return false;
  lastGreeting = now;
  return true;
}
export function equipment(
  slots: Record<string, string>,
  hidden: readonly string[] = [],
) {
  const preferred = (["read", "work", "draw", "stretch"] as const)[
    extras.indexOf(slots.action)
  ];
  const items = new Set(["free", "sofa", "desk", "bed"]);
  if (slots[2] !== rewards[2][0]) items.add("computer");
  if (preferred === "draw") items.add("pencil");
  if (preferred === "stretch") items.add("stretch");
  for (const id of hidden) items.delete(id);
  if (hidden.includes("chair")) items.delete("desk");
  if (
    !items.has("desk") ||
    hidden.includes("desk.keyboard") ||
    (!slots[2] && hidden.includes("desk.computer"))
  )
    items.delete("computer");
  if (!items.has("desk")) items.delete("pencil");
  return { preferred, items };
}
export class Resident {
  private response?: { kind: "wave" | "look"; age: number; duration: number };
  get reaction() {
    return this.response?.kind;
  }
  get reactionWeight() {
    if (!this.response) return 0;
    const { age, duration } = this.response;
    return ease(age, 0, 0.36) * ease(duration - age, 0, 0.36);
  }
  interact(now: number) {
    if (this.response) return false;
    if (
      this.phase === "perform" &&
      (this.activity === "read" || this.activity === "phone")
    ) {
      if (now - lastLook <= 60000) return false;
      lastLook = now;
      this.response = { kind: "look", age: 0, duration: 3.72 };
    } else if (
      this.phase === "wait" ||
      (this.activity === "idle" &&
        ["enter", "perform", "exit"].includes(this.phase)) ||
      (this.activity === "stretch" && this.phase === "perform")
    ) {
      this.response = { kind: "wave", age: 0, duration: 2.24 };
    } else return false;
    return true;
  }
  phase: Phase = "wait";
  activity: Activity = "idle";
  at: Point = { x: 0, z: 0.65, yaw: 0.55 };
  private origin = this.at;
  private goal = this.at;
  private direction = this.at.yaw;
  private elapsed = 0;
  private duration = 0.8;
  private now = 0;
  private until = new Map<Activity, number>();
  private previous?: Activity;
  steps = 0;
  distance = 0;
  private stay = 0;
  private departing: Place = "free";
  private secondsPerStep = 0.46;
  private turnDuration(arc: number, place: Place) {
    return (place === "free" ? 0.12 : 0.49) + 0.23 * Math.abs(arc);
  }
  constructor(
    readonly room: ReturnType<typeof layoutFor>,
    private gear: ReturnType<typeof equipment>,
    wave: boolean,
    private random = Math.random,
    readonly hipDelta = 0,
  ) {
    if (wave) {
      this.activity = "wave";
      this.stay = 1.65;
      this.start("enter", 0.6);
    }
  }
  private start(phase: Phase, duration: number) {
    this.phase = phase;
    this.elapsed = 0;
    this.duration = duration;
  }

  private phonePlace: Exclude<Place, "free"> = "sofa";
  private phoneSpots() {
    const choices = (["sofa", "desk", "bed"] as const).filter((place) =>
      this.gear.items.has(place),
    );
    return choices.length > 1
      ? choices.filter((place) => place !== this.place)
      : choices;
  }
  private requested?: keyof typeof activities;
  request(id: keyof typeof activities) {
    const spec: Spec = activities[id];
    if (
      id === "phone"
        ? !this.phoneSpots().length
        : !this.gear.items.has(spec.place)
    )
      return false;
    if (spec.requires && !this.gear.items.has(spec.requires)) return false;
    this.requested =
      this.activity === id && this.phase !== "exit" && this.phase !== "wait"
        ? undefined
        : id;
    return true;
  }
  private choose() {
    if (this.requested) {
      const id = this.requested;
      this.requested = undefined;
      this.begin(id, activities[id]);
      return;
    }
    const pool = Object.entries(activities).filter(
      ([id, s]: [string, Spec]) =>
        (id === "phone"
          ? this.phoneSpots().length > 0
          : this.gear.items.has(s.place)) &&
        (!s.requires || this.gear.items.has(s.requires)) &&
        (id === "phone" || s.place === "free" || s.place !== this.place) &&
        (id !== this.previous ||
          (id === "idle" && this.gear.items.size === 1)) &&
        (this.until.get(id as Activity) ?? 0) <= this.now,
    );
    if (!pool.length) {
      this.start("wait", 1);
      return;
    }
    const weight = ([id, s]: [string, Spec]) =>
      s.weight * (this.gear.preferred === id ? 4 : 1);
    let pick = this.random() * pool.reduce((a, b) => a + weight(b), 0);
    const [id, s] =
      pool.find((e) => (pick -= weight(e)) <= 0) ?? pool[pool.length - 1];
    this.begin(id as keyof typeof activities, s);
  }
  private begin(id: keyof typeof activities, s: Spec) {
    this.departing = this.place;
    if (id === "phone") {
      const spots = this.phoneSpots();
      this.phonePlace = spots[Math.floor(this.random() * spots.length)];
    }
    this.activity = id;
    const place = this.place;
    this.stay = s.min + this.random() * (s.max - s.min);
    if (place !== "free" && this.departing === place) {
      this.start("enter", this.transition);
      return;
    }
    this.goal =
      place === "free"
        ? {
            x: (this.random() - 0.5) * 1.38,
            z: this.at.z > 0.8 ? 0.24 : 1.41,
            yaw: (this.random() - 0.35) * 1.8,
          }
        : this.room[place];
    let path = this.room.inside(this.goal)
      ? this.room.route(this.at, this.goal)
      : null;
    if (!path) {
      this.goal = { x: 0, z: 0.65, yaw: 0.55 };
      path = this.room.route(this.at, this.goal);
    }
    if (!path) throw new Error("Unreachable room center");
    this.waypoints = path.map((p) => ({ ...p, yaw: this.goal.yaw }));
    this.nextLeg();
  }
  private waypoints: Point[] = [];
  private nextLeg() {
    this.origin = { ...this.at };
    this.goal = this.waypoints.shift()!;
    const dx = this.goal.x - this.at.x,
      dz = this.goal.z - this.at.z;
    this.distance = Math.hypot(dx, dz);
    // A start and a closing half-step share one full step of travel.
    const target = MathUtils.clamp(0.5 + 0.49 * this.hipDelta, 0.42, 0.59);
    const spans = Math.max(
      1,
      Math.round(this.distance / target),
      Math.ceil(this.distance / (target * 1.14)),
    );
    this.steps = spans + 1;
    this.secondsPerStep = MathUtils.clamp(
      0.46 + 0.22 * (this.distance / spans - target),
      0.39,
      0.49,
    );
    this.direction = Math.atan2(dx, dz);
    this.start(
      "turn",
      this.turnDuration(angle(this.direction - this.at.yaw), this.departing),
    );
  }
  private advance() {
    switch (this.phase) {
      case "wait":
        this.choose();
        break;
      case "turn":
        this.start("walk", this.steps * this.secondsPerStep);
        break;
      case "walk":
        if (this.waypoints.length) {
          this.departing = "free";
          this.nextLeg();
          break;
        }
        this.start(
          "face",
          this.turnDuration(angle(this.goal.yaw - this.direction), this.place),
        );
        break;
      case "face":
        this.start("enter", this.transition);
        break;
      case "enter":
        this.start("perform", this.stay);
        break;
      case "perform":
        this.start("exit", this.transition);
        break;
      case "exit":
        this.previous = this.activity;
        if (this.activity !== "wave")
          this.until.set(
            this.activity,
            this.now + activities[this.activity].cool,
          );
        this.start("wait", 0.55 + this.random() * 1.25);
    }
  }
  get place() {
    if (this.activity === "phone") return this.phonePlace;
    return this.activity === "wave" ? "free" : activities[this.activity].place;
  }
  get transition() {
    return { free: 0.85, desk: 3.15, sofa: 1.95, bed: 3.45 }[this.place];
  }
  get progress() {
    return this.elapsed / this.duration;
  }
  get blend() {
    return this.phase === "enter"
      ? this.progress
      : this.phase === "perform"
        ? 1
        : this.phase === "exit"
          ? 1 - this.progress
          : 0;
  }
  get time() {
    return this.phase === "perform"
      ? this.elapsed
      : this.phase === "exit"
        ? this.stay
        : 0;
  }
  // Finish placing the feet during the approach, before bending the knees.
  get pivot() {
    const leaving = this.phase === "turn",
      arriving = this.phase === "face";
    const place = leaving
      ? this.departing
      : this.phase === "walk"
        ? "free"
        : this.place;
    const facing = leaving
      ? this.origin.yaw
      : arriving
        ? this.goal.yaw
        : this.at.yaw;
    const arc = leaving
      ? angle(this.direction - this.origin.yaw)
      : arriving
        ? angle(this.goal.yaw - this.direction)
        : 0;
    const progress = leaving || arriving ? this.progress : 1;
    const amount = ease(progress);
    const dock = place === "free" ? 0 : leaving ? 1 - amount : amount;
    return { place, facing, arc, progress, amount, dock, leaving };
  }
  get walked() {
    if (this.steps < 2) return 0;
    const u = this.stride;
    const units =
      u < 1
        ? (u * u) / 2
        : u > this.steps - 1
          ? this.steps - 1 - (this.steps - u) ** 2 / 2
          : u - 0.5;
    return (units * this.distance) / (this.steps - 1);
  }
  get stride() {
    return this.phase === "walk" ? this.progress * this.steps : 0;
  }
  tick(dt: number, realSeconds = dt) {
    if (this.response) {
      this.response.age += realSeconds;
      if (this.response.age < this.response.duration) return;
      dt = Math.min(dt, this.response.age - this.response.duration);
      this.response = undefined;
    }
    if (this.requested) {
      if (this.phase === "perform") {
        this.stay = this.elapsed;
        this.start("exit", this.transition);
      }
      if (this.phase === "wait") this.choose();
    }
    this.now += dt;
    while (dt > 0) {
      const slice = Math.min(dt, this.duration - this.elapsed);
      this.elapsed += slice;
      dt -= slice;
      const p = this.progress;
      if (this.phase === "turn")
        this.at.yaw =
          this.origin.yaw + angle(this.direction - this.origin.yaw) * ease(p);
      if (this.phase === "walk") {
        const t = this.distance ? this.walked / this.distance : 1;
        this.at.x = MathUtils.lerp(this.origin.x, this.goal.x, t);
        this.at.z = MathUtils.lerp(this.origin.z, this.goal.z, t);
        this.at.yaw = this.direction;
      }
      if (this.phase === "face")
        this.at.yaw =
          this.direction + angle(this.goal.yaw - this.direction) * ease(p);
      if (this.elapsed >= this.duration) this.advance();
    }
  }
}
