// What each /api/grind route does once makeRoute (http.js) has let the request through.
import * as applications from "./applications.js";
import * as settings from "./settings.js";
import { applicationPatch, newApplication, parse, settings as settingsSchema, uuid } from "./schema.js";
import { HttpError } from "./tx.js";

function idOf(params) {
  const r = uuid.safeParse(params?.id);
  if (!r.success) throw new HttpError(404, "NOT_FOUND", "That application doesn't exist.");
  return r.data;
}

export const api = {
  listApplications: async ({ tx }) => ({ items: await applications.list(tx) }),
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
  getSettings: async ({ tx }) => ({ settings: await settings.get(tx) }),
  saveSettings: async ({ tx, body }) => ({ settings: await settings.save(tx, parse(settingsSchema, body)) }),
};
