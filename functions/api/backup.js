const version = /^[A-Za-z0-9_-]{32}$/;
const reply = (value, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "no-store" } });

export async function onRequest({ request, env }) {
  if (request.method !== "POST") return reply(null, 405);
  if (request.headers.get("Origin") !== new URL(request.url).origin)
    return reply(null, 403);
  const auth = request.headers.get("Authorization");
  if (!/^Bearer [A-Za-z0-9_-]{43}$/.test(auth ?? "")) return reply(null, 401);
  if (!env.BACKUPS) return reply(null, 503);
  const size = Number(request.headers.get("Content-Length"));
  if (!size || size > 1800000) return reply(null, 413);
  const data = await request.json().catch(() => null);
  if (!data || typeof data !== "object") return reply(null, 400);
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(auth),
  );
  const owner = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  const db = env.BACKUPS;
  try {
    if (data.action === "latest") {
      const row = await db
        .prepare(
          "SELECT id, sent, token FROM copies WHERE owner=? ORDER BY sequence DESC LIMIT 1",
        )
        .bind(owner)
        .first();
      return reply(row, row ? 200 : 404);
    }
    const { id, parent, token } = data;
    if (
      data.action !== "save" ||
      typeof id !== "string" ||
      !version.test(id) ||
      typeof parent !== "string" ||
      (parent !== "" && !version.test(parent)) ||
      typeof token !== "string" ||
      !/^[A-Za-z0-9_-]{1,256}\.\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{22}$/.test(
        token,
      )
    )
      return reply(null, 400);
    // Compare and append in one statement. A lost response can be replayed by id.
    const saved = await db
      .prepare(
        `
      INSERT INTO copies(owner,id,sent,token)
      SELECT ?,?,?,? WHERE COALESCE(
        (SELECT id FROM copies WHERE owner=? ORDER BY sequence DESC LIMIT 1),''
      )=? RETURNING id,sent
    `,
      )
      .bind(owner, id, Date.now(), token, owner, parent)
      .first();
    if (saved) return reply(saved);
    const latest = await db
      .prepare(
        "SELECT id,sent FROM copies WHERE owner=? ORDER BY sequence DESC LIMIT 1",
      )
      .bind(owner)
      .first();
    return latest?.id === id ? reply(latest) : reply(null, 409);
  } catch {
    return reply(null, 503);
  }
}
