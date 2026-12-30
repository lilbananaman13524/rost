import { Store } from "../server/engine/store.ts";
import { config } from "../server/engine/config.ts";
import { Access } from "../server/access.js";
import { Gateway } from "../server/engine/gateway.ts";
import { production } from "../server/public.js";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { once } from "node:events";
import { randomBytes, randomUUID } from "node:crypto";
import assert from "node:assert/strict";

const env = {
  AI_MODEL: "test",
  OPENROUTER_API_KEY: "fake-token",
  AI_PRICES: '{"test":[1,1]}',
  AI_TOTAL_USD: "1",
  RESULT_KEY: randomBytes(32).toString("base64url"),
};
const cfg = config(env);
if (process.argv[2]) {
  const store = new Store(cfg, process.argv[2]);
  const access = new Access(
    store,
    env,
    new Gateway(cfg, store, async () => process.exit(17)),
  );
  await access.run(
    "A",
    randomUUID(),
    "classify-quest",
    { title: "Task", description: "", target: 1, unit: "item" },
    new AbortController().signal,
  );
  process.exit(1);
}
const dir = mkdtempSync(join(tmpdir(), "rost-crash-"));
const file = join(dir, "ai.sqlite");
const result = spawnSync(process.execPath, [
  "--import",
  "tsx",
  "tests/interruption.mjs",
  file,
]);
assert.equal(result.status, 17);
const store = new Store(cfg, file);
assert.equal(store.spend().active, 1);
assert.ok(store.spend().amounts[0] > 0);
const before = store.spend().amounts;
const access = new Access(store, env);
assert.deepEqual(store.spend().amounts, before);
assert.equal(store.spend().active, 0);
assert.equal(access.balance("A").score, 10);
store.db.close();

const { server } = production({
  ...env,
  AI_ENABLED: "0",
  DATA_DIR: dir,
  PUBLIC_ORIGIN: "https://rost.example",
  TRUSTED_PROXY: "127.0.0.1",
  IP_RPM: "1",
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
try {
  const get = async (headers = {}) =>
    new Promise((resolve, reject) => {
      import("node:http")
        .then(({ get }) =>
          get(
            {
              host: "127.0.0.1",
              port: server.address().port,
              path: "/",
              headers: { Host: "rost.example", ...headers },
            },
            (r) => {
              r.resume();
              resolve(r.statusCode);
            },
          ).on("error", reject),
        )
        .catch(reject);
    });
  const valid = { "X-Real-IP": "192.0.2.1", "X-Forwarded-Proto": "https" };
  assert.equal(await get(), 403);
  assert.equal(await get({ ...valid, Host: "example.org" }), 403);
  assert.equal(await get({ ...valid, Origin: "https://example.org" }), 403);
  assert.equal(await get(valid), 200);
  assert.equal(await get({ ...valid, "X-Forwarded-For": "192.0.2.10" }), 429);
  assert.equal(await get({ ...valid, "X-Real-IP": "192.0.2.2" }), 200);
} finally {
  server.close();
}
console.log(
  "Process interruption, durable reserve, trusted proxy and IP limit OK",
);
