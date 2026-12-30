import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import { onRequest } from "../functions/api/backup.js";

export function localBackups(server) {
  mkdirSync(".rost-private", { recursive: true });
  const db = new DatabaseSync(".rost-private/backups.sqlite");
  db.exec(readFileSync("migrations/0001_backups.sql", "utf8"));
  server.httpServer?.once("close", () => db.close());
  const env = {
    BACKUPS: {
      prepare(sql) {
        const statement = db.prepare(sql);
        return { bind: (...args) => ({ first: () => statement.get(...args) }) };
      },
    },
  };
  server.middlewares.use("/api/backup", async (req, res, next) => {
    try {
      if (req.method !== "POST") {
        res.writeHead(405).end();
        return;
      }
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 1800000) {
          res.writeHead(413).end();
          return;
        }
        chunks.push(chunk);
      }
      const request = new Request(
        "http://" + req.headers.host + "/api/backup",
        { method: "POST", headers: req.headers, body: Buffer.concat(chunks) },
      );
      const response = await onRequest({ request, env });
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(await response.text());
    } catch (error) {
      next(error);
    }
  });
}
