import { withUser } from "./tx.js";
import { NAME } from "../brand.js";

// Shared front door for every /api/grind data route. In order:
// accounts off -> 404; request from another site -> 403; wrong body type or too big -> 415/413;
// signed out -> 401; then the handler runs inside withUser (see tx.js).

export const MAX_BODY = 16 * 1024;
const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const BODY = new Set(["POST", "PUT", "PATCH"]);
const NO_STORE = { "cache-control": "no-store", "x-content-type-options": "nosniff" };

export const json = (status, body, headers) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", ...NO_STORE, ...headers } });

const fail = (status, code, message, extra) => json(status, { error: { code, message, ...extra } });

function sameSite(req, allowedOrigin) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const origin = req.headers.get("origin");
  if (!origin) return site === "same-origin";
  return !!allowedOrigin && origin === allowedOrigin;
}

async function readBody(req) {
  const type = (req.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (type !== "application/json") return { error: fail(415, "UNSUPPORTED", "Send JSON.") };
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > MAX_BODY) return { error: fail(413, "TOO_LARGE", "That's too much data.") };
  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY) return { error: fail(413, "TOO_LARGE", "That's too much data.") };
  try {
    return { body: JSON.parse(raw) };
  } catch {
    return { error: fail(400, "INVALID", "That isn't valid JSON.") };
  }
}

/**
 * deps: { accountsOn(): bool, getUser(): Promise<{id}|null>, pool, origin }
 * handler({ tx, body, params, req, user }) -> plain object (sent as JSON 200) | Response
 * opts.db = false: same front door, but no database transaction (tx is undefined). For routes that
 * don't touch the database, so a slow handler doesn't hold a pooled connection.
 */
export function makeRoute(deps, handler, { db = true } = {}) {
  return async function route(req, ctx) {
    if (!deps.accountsOn()) return fail(404, "NOT_FOUND", "Not found.");
    const method = req.method.toUpperCase();
    if (MUTATING.has(method) && !sameSite(req, deps.origin())) {
      return fail(403, "FORBIDDEN", `Requests must come from ${NAME} itself.`);
    }
    let body;
    if (BODY.has(method)) {
      const r = await readBody(req);
      if (r.error) return r.error;
      body = r.body;
    }
    const user = await deps.getUser();
    if (!user?.id) return fail(401, "SIGNED_OUT", `Sign in to ${NAME} first.`);
    try {
      const params = (await ctx?.params) ?? {};
      const out = db
        ? await withUser(deps.pool(), user.id, (tx) => handler({ tx, body, params, req, user }))
        : await handler({ body, params, req, user });
      return out instanceof Response ? out : json(200, out);
    } catch (e) {
      if (e?.status && e.status < 500 && e.code) return fail(e.status, e.code, e.message, e.extra);
      console.error("[grind] api error:", e?.code || "", e?.message);
      return fail(500, "SERVER", "Something went wrong on our side. Try again.");
    }
  };
}
