import { maintain } from "../server/database.js";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
const dir = mkdtempSync(join(tmpdir(), "rost-db-"));
const file = join(dir, "ai.sqlite"),
  old = join(dir, "old.db"),
  latest = join(dir, "new.db");
await maintain("migrate", dir);
const db = new DatabaseSync(file);
db.exec(
  "DROP TABLE sessions; DROP TABLE actions; PRAGMA user_version=1; UPDATE totals SET spent=3456",
);
db.close();
await maintain("backup", dir, old);
await maintain("migrate", dir);
const migrated = new DatabaseSync(file);
migrated.exec("INSERT INTO sessions VALUES('id','owner',0,9999)");
await maintain("backup", dir, latest);
migrated.close();
for (const [version, path] of [
  [1, old],
  [2, latest],
]) {
  const dest = join(dir, "restore" + version);
  await maintain("restore", dest, path);
  await assert.rejects(maintain("restore", dest, path), /EEXIST/);
  const restored = new DatabaseSync(join(dest, "ai.sqlite"));
  assert.equal(
    restored.prepare("PRAGMA user_version").get().user_version,
    version,
  );
  assert.equal(restored.prepare("SELECT spent FROM totals").get().spent, 3456);
  if (version === 2)
    assert.equal(
      restored.prepare("SELECT count(*) n FROM sessions").get().n,
      0,
    );
  restored.close();
}
console.log("Migration, snapshot rollback and restore OK");
