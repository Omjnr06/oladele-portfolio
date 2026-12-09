// What each /api/grind route does once makeRoute (http.js) has let the request through.
import * as account from "./account.js";
import * as applications from "./applications.js";
import * as settings from "./settings.js";
import { applicationPatch, deleteAccount, newApplication, parse, peekRequest, settings as settingsSchema, uuid } from "./schema.js";
import { HttpError } from "./tx.js";
import { peek } from "../peek.js";

// Link reads per person per minute. Kept in memory, so it's per server instance: a brake on
// runaway clients, not a hard quota (only signed-in people can reach it at all).
export const PEEK_PER_MIN = 20;
const peeks = new Map();
export function peekAllowed(userId, now = Date.now()) {
  const recent = (peeks.get(userId) || []).filter((t) => now - t < 60_000);
  if (recent.length >= PEEK_PER_MIN) {
    peeks.set(userId, recent);
    return false;
  }
  recent.push(now);
  peeks.set(userId, recent);
  if (peeks.size > 5000) peeks.delete(peeks.keys().next().value);
  return true;
}

function idOf(params) {
  const r = uuid.safeParse(params?.id);
  if (!r.success) throw new HttpError(404, "NOT_FOUND", "That application doesn't exist.");
  return r.data;
}

export const api = {
  listApplications: async ({ tx }) => ({ items: await applications.list(tx) }),
  listEvents: async ({ tx }) => ({ events: await applications.events(tx) }),
  addApplication: async ({ tx, body }) => ({ item: await applications.add(tx, parse(newApplication, body)) }),
  updateApplication: async ({ tx, body, params }) =>
    ({ item: await applications.update(tx, idOf(params), parse(applicationPatch, body)) }),
  removeApplication: async ({ tx, params }) => ({ item: await applications.archive(tx, idOf(params)), undo: true }),
  restoreApplication: async ({ tx, params }) => ({ item: await applications.restore(tx, idOf(params)) }),
  exportApplications: async ({ tx }) => {
    const csv = await applications.exportCsv(tx);
    const day = new Date().toISOString().slice(0, 10);
    return new Response(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="grind-applications-${day}.csv"`,
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      },
    });
  },
  deleteAccount: async ({ tx, body, user }) => {
    parse(deleteAccount, body);
    const gone = await account.remove(tx, user);
    const headers = account.clearSessionCookies(new Headers({ "content-type": "application/json", "cache-control": "no-store" }));
    return new Response(JSON.stringify({ deleted: true, ...gone }), { status: 200, headers });
  },
  getSettings: async ({ tx }) => ({ settings: await settings.get(tx) }),
  saveSettings: async ({ tx, body }) => ({ settings: await settings.save(tx, parse(settingsSchema, body)) }),
  // No database: runs with makeRoute(..., { db: false }). `read` is swappable for tests.
  peekLink: async ({ body, user }, read = peek) => {
    const { url } = parse(peekRequest, body);
    if (!peekAllowed(user.id)) throw new HttpError(429, "SLOW_DOWN", "Too many links at once. Wait a minute and try again.");
    return { found: await read(url) };
  },
};
