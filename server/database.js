import { DatabaseSync, backup } from "node:sqlite";
import { resolve } from "node:path";
import { mkdirSync, openSync, closeSync } from "node:fs";
import { config } from "./engine/config.ts";
import { Store } from "./engine/store.ts";

export async function maintain(mode, dir, file) {
  const live = resolve(dir, "ai.sqlite");
  if (mode === "migrate") {
    mkdirSync(dir, { recursive: true });
    new Store(config({}), live).db.close();
    return;
  }
  if (!["backup", "restore"].includes(mode) || !file)
    throw Error("Expected backup or restore and file path");
  const source = new DatabaseSync(mode === "backup" ? live : file, {
    readOnly: true,
  });
  const target = mode === "backup" ? file : live;
  try {
    if (source.prepare("PRAGMA integrity_check").get().integrity_check !== "ok")
      throw Error("Source damaged");
    if (mode === "restore") mkdirSync(dir, { recursive: true });
    closeSync(openSync(target, "wx", 0o600));
    await backup(source, target);
    const copy = new DatabaseSync(target);
    try {
      if (copy.prepare("PRAGMA integrity_check").get().integrity_check !== "ok")
        throw Error("Copy damaged");
      if (
        mode === "restore" &&
        copy.prepare("PRAGMA user_version").get().user_version === 2
      )
        copy.exec("DELETE FROM sessions");
    } finally {
      copy.close();
    }
  } finally {
    source.close();
  }
}
if (import.meta.main)
  await maintain(process.argv[2], process.env.DATA_DIR, process.argv[3]);
