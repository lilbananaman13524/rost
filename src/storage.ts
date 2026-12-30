import { derive, random, seal, unseal } from "./privacy";
import { byId } from "./wardrobe/catalog";
import Dexie, { liveQuery } from "dexie";
import { schema, fresh, type State, type Quest } from "./model";
import {
  expand,
  unlocked,
  amount,
  split,
  totals,
  wardrobeProgress,
} from "./domain";
const db = new Dexie("rost-v1");
db.version(1).stores({ data: "" });
const table = db.table("data");
export function validate(data: unknown, audit = true) {
  const s = schema.parse(data);
  // Older saves used the visible reward titles as identifiers.
  const rename = (name: string) => {
    if (name === "Студия") return "Творческое пространство";
    if (name === "Лаборатория") return "Два монитора";
    if (name === "Гостиная") return "Радио";
    return name;
  };
  for (const event of s.events) event.items = event.items.map(rename);
  for (const [slot, name] of Object.entries(s.slots))
    s.slots[slot] = rename(name);
  if (s.quests.some((q) => !q.createdAt)) {
    const first = new Map<string, string>();
    const latest = new Map<string, string>();
    for (const event of s.events) {
      if (!first.has(event.source)) first.set(event.source, event.time);
      latest.set(event.source, event.time);
    }
    for (const q of s.quests) {
      if (q.createdAt) continue;
      q.createdAt = first.get(q.id) ?? first.get(q.plan || q.key);
      q.updatedAt ??= latest.get(q.key) ?? q.createdAt;
    }
  }
  if (!s.appearance) s.appearance = {};
  for (const ids of [
    s.plans.map((p) => p.id),
    s.quests.map((q) => q.key),
    s.events.map((e) => e.id),
  ])
    if (new Set(ids).size !== ids.length) throw Error("Дубликаты записей");
  if (s.quests.some((q) => q.plan && !s.plans.some((p) => p.id === q.plan)))
    throw Error("План не найден");
  const values = totals(s);
  for (const choice of Object.values(s.appearance.outfit ?? {})) {
    const req = choice && byId.get(choice.id)?.unlock;
    if (req && !wardrobeProgress(values, req).available)
      throw Error("Для этой вещи ещё не достигнут нужный уровень");
  }
  if (!audit) return s;
  const items = new Set(unlocked(s));
  if (Object.values(s.slots).some((item) => !items.has(item)))
    throw Error("Награда не найдена");
  const ledger = new Map<string, number[]>();
  const plans = new Map(s.plans.map((p) => [p.id, p]));
  const tasks = new Map(s.quests.map((q) => [q.key, q]));
  const awards = new Map<string, number[]>();
  const completed = new Map<string, number>();
  const groups = new Map<string, Map<string, Quest[]>>();
  for (const [index, event] of s.events.entries()) {
    if (event.xp.some((value) => value > 1300))
      throw Error("Недопустимый размер награды");
    if (event.completedWithoutXP) {
      const quest = tasks.get(event.source);
      if (
        !quest?.noXP ||
        quest.state !== "done" ||
        event.xp.some(Boolean) ||
        completed.has(event.source)
      )
        throw Error("Неверная запись о задаче без XP");
      completed.set(event.source, index);
    }
    if (!event.xp.some(Boolean)) continue;
    if (plans.has(event.source)) {
      const entries = awards.get(event.source) ?? [];
      entries.push(index);
      awards.set(event.source, entries);
      continue;
    }
    if (!tasks.get(event.source)?.progress)
      throw Error("Начисление без связанной задачи или плана");
    if (event.xp[5]) {
      if (event.xp[5] !== 5) throw Error("Неверная награда за дисциплину");
      completed.set(event.source, index);
    }
    const prior = ledger.get(event.source);
    ledger.set(
      event.source,
      event.xp.map((value, i) => value + (prior?.[i] ?? 0)),
    );
  }
  for (const q of s.quests) {
    if (!q.progress) continue;
    const expected = split(
      Math.floor((amount(q, q.bonus) * q.progress) / q.target),
      q.weights,
    );
    if (q.state === "done" && q.plan) {
      if (!q.noXP) expected[5] = 5;
      if (!completed.has(q.key))
        throw Error("Нет записи о выполнении задачи плана");
      const stages = groups.get(q.plan) ?? new Map<string, Quest[]>();
      groups.set(q.plan, stages);
      for (const stage of [q.stage, ""]) {
        const list = stages.get(stage) ?? [];
        list.push(q);
        stages.set(stage, list);
      }
    }
    const actual = ledger.get(q.key);
    if (expected.some((value, i) => (actual?.[i] ?? 0) !== value))
      throw Error("Начисления не совпадают с прогрессом");
  }
  for (const p of s.plans) {
    const stages = p.status === "done" ? [...p.finished, ""] : p.finished;
    const entries = awards.get(p.id) ?? [];
    if (
      new Set(stages).size !== stages.length ||
      entries.length !== stages.length
    )
      throw Error("Количество наград не совпадает с прогрессом плана");
    stages.forEach((stage, i) => {
      const list = groups.get(p.id)?.get(stage);
      if (!list?.length) throw Error("Нет выполненных задач для награды");
      const last = list.reduce((a, b) =>
        completed.get(a.key)! > completed.get(b.key)! ? a : b,
      );
      const points = stage ? 200 : 500;
      const actual = s.events[entries[i]].xp;
      const matches = (q: Quest) =>
        split(points, q.weights).every((v, j) => v === actual[j]);
      // Older versions allocated bonuses in task list order.
      if (
        completed.get(last.key)! >= entries[i] ||
        (!matches(last) && !matches(list[list.length - 1]))
      )
        throw Error("Награда не совпадает с прогрессом плана");
    });
  }
  return s;
}

type Session = { key: CryptoKey; salt: string };
let active: Session | undefined;
function session() {
  if (!active) throw Error("Locked");
  return active;
}

async function write(key: CryptoKey, name: string, value: unknown) {
  await table.put(
    await Dexie.waitFor(seal(key, "rost-1-" + name, value)),
    name,
  );
}
async function read(key: CryptoKey, name: string) {
  const token = await table.get(name);
  return Dexie.waitFor(unseal(key, "rost-1-" + name, token));
}

export async function openProfile(password?: string) {
  const result = await db.transaction("rw", table, async () => {
    const device: Session | undefined = await table.get("device");
    const salt = await table.get("salt");
    if (device && device.salt !== salt) throw Error("Invalid storage");
    if (!device && salt !== undefined && password === undefined) return null;
    const local = device ?? {
      salt: random(16),
      key: await Dexie.waitFor(
        crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, [
          "encrypt",
          "decrypt",
        ]),
      ),
    };
    let profile: State;
    if (device) {
      profile = validate(await read(device.key, "profile"), false);
    } else {
      let drafts: Record<string, unknown> = {};
      if (salt !== undefined) {
        const legacyKey = await Dexie.waitFor(derive(password!, salt));
        profile = validate(await read(legacyKey, "profile"), false);
        drafts = await read(legacyKey, "drafts");
      } else {
        const previous = await table.get("profile");
        if (typeof previous === "string") throw Error("Missing device key");
        profile = validate(previous ?? fresh(), false);
        await table.each((value, cursor) => {
          const id = String(cursor.key);
          if (id.startsWith("draft-")) drafts[id] = value;
          else if (id !== "profile") throw Error("Unknown record");
        });
      }
      await table.clear();
      await table.put(local, "device");
      await table.put(local.salt, "salt");
      await write(local.key, "drafts", drafts);
    }
    const before = JSON.stringify(profile);
    expand(profile);
    if (!device || before !== JSON.stringify(profile))
      await saveProfile(local.key, profile);
    return { local, profile };
  });
  if (!result) return null;
  active = result.local;
  return result.profile;
}
async function transaction<T>(work: (key: CryptoKey) => Promise<T>) {
  const { key, salt } = session();
  return db.transaction("rw", table, async () => {
    if ((await table.get("salt")) !== salt) throw Error("Storage changed");
    return work(key);
  });
}
export async function modify(change: (s: State) => void) {
  return transaction(async (key) => {
    const state: State = await read(key, "profile");
    change(state);
    expand(state);
    const saved = validate(state, false);
    await saveProfile(key, saved);
    return saved;
  });
}
export async function draft(id: string, value?: unknown) {
  return transaction(async (key) => {
    if (id === "profile" && value === undefined) return read(key, id);
    if (!id.startsWith("draft-")) throw Error("Invalid draft");
    const drafts = await read(key, "drafts");
    if (value === undefined) return drafts[id];
    if (value === null) delete drafts[id];
    else drafts[id] = value;
    await write(key, "drafts", drafts);
  });
}
export async function erase() {
  await transaction(async () => {
    await table.clear();
  });
  active = undefined;
}
export async function replace(data: State) {
  const s = validate(data);
  await transaction(async (key) => {
    await write(key, "drafts", {});
    await saveProfile(key, s);
  });
  return s;
}

type Queue = {
  wrapped: string;
  head: string;
  sent: number;
  pending: boolean;
  flight?: { id: string; snapshot: string };
};

async function queue(): Promise<Queue | undefined> {
  return table.get("outbox");
}

async function saveProfile(key: CryptoKey, profile: State) {
  await write(key, "profile", profile);
  const current = await queue();
  if (current && !current.pending)
    await table.put({ ...current, pending: true }, "outbox");
}

export const backupQueue = liveQuery(queue);

async function wrapCode(key: CryptoKey, code: string) {
  return Dexie.waitFor(seal(key, "rost-recovery", code));
}

export function enableCopies() {
  return transaction(startCopies);
}
export function defaultCopies() {
  return transaction(async (key) => {
    if (!(await queue()) && !(await table.get("copiesDisabled")))
      await startCopies(key);
  });
}
async function startCopies(key: CryptoKey) {
  if (await queue()) throw Error("Already enabled");
  const code = random(32);
  await table.put(
    {
      wrapped: await wrapCode(key, code),
      head: "",
      sent: 0,
      pending: true,
    },
    "outbox",
  );
  await table.delete("copiesDisabled");
  return code;
}

export function recoveryCode(): Promise<string> {
  return transaction(async (key) => {
    const current = await queue();
    if (!current) throw Error("Disabled");
    return Dexie.waitFor(unseal(key, "rost-recovery", current.wrapped));
  });
}

export function disableCopies() {
  return transaction(async () => {
    await table.put(true, "copiesDisabled");
    await table.delete("outbox");
  });
}

// Keep the exact snapshot until its server acknowledgement survives a restart.
export function nextCopy() {
  return transaction(async (key) => {
    const current = await queue();
    if (!current || (!current.pending && !current.flight)) return;
    if (!current.flight) {
      current.flight = { id: random(24), snapshot: await table.get("profile") };
      current.pending = false;
      await table.put(current, "outbox");
    }
    const code: string = await Dexie.waitFor(
      unseal(key, "rost-recovery", current.wrapped),
    );
    const profile: State = await Dexie.waitFor(
      unseal(key, "rost-1-profile", current.flight.snapshot),
    );
    return { code, profile, parent: current.head, id: current.flight.id };
  });
}

export function confirmCopy(id: string, sent: number) {
  return transaction(async () => {
    const current = await queue();
    if (current?.flight?.id !== id) return;
    delete current.flight;
    await table.put({ ...current, head: id, sent }, "outbox");
  });
}

export function restorePoint() {
  return transaction(() => table.get("profile"));
}

export function installCopy(
  profile: State,
  code: string,
  head: string,
  sent: number,
  previous: string,
) {
  const restored = validate(profile);
  return transaction(async (key) => {
    if ((await table.get("profile")) !== previous || (await queue()))
      throw Error("Profile changed");
    await write(key, "drafts", {});
    await write(key, "profile", restored);
    await table.put(
      { wrapped: await wrapCode(key, code), head, sent, pending: false },
      "outbox",
    );
  });
}

export async function backup() {
  const device = session();
  const state = await transaction((key) => read(key, "profile"));
  const code = random(24);
  const salt = random(16);
  const key = await derive(code, salt);
  const file = JSON.stringify({
    format: "rost-2",
    salt,
    token: await seal(key, "rost-1-backup", state),
    wrapped: await seal(device.key, "rost-2-code", code),
  });
  return { file, code };
}
export async function restore(data: unknown, password: string) {
  if (!data || typeof data !== "object" || !("format" in data))
    return validate(data);
  if (
    (data.format !== "rost-1" && data.format !== "rost-2") ||
    !("salt" in data) ||
    typeof data.salt !== "string" ||
    !("token" in data) ||
    typeof data.token !== "string"
  )
    throw Error("Invalid backup");
  if (
    !password &&
    data.format === "rost-2" &&
    "wrapped" in data &&
    typeof data.wrapped === "string"
  )
    password = await unseal(session().key, "rost-2-code", data.wrapped);
  if (!password) throw Error("Backup code required");
  return validate(
    await unseal(
      await derive(password, data.salt),
      "rost-1-backup",
      data.token,
    ),
  );
}
