import { urlKey } from "../keys.js";
import { HttpError } from "./tx.js";

const COLUMNS = `id, company, role, location, link, source, status,
  to_char(date_applied, 'YYYY-MM-DD') as date_applied, notes, created_at, updated_at`;
const EDITABLE = ["company", "role", "location", "link", "source", "status", "date_applied", "notes"];
export const MAX_ROWS = 5000;

function conflict(e, existing) {
  if (e?.code === "23505") {
    throw new HttpError(409, "ALREADY_TRACKED", "You're already tracking this link.", existing ? { id: existing } : undefined);
  }
  throw e;
}

async function activeIdForKey(tx, key) {
  if (!key) return null;
  const { rows } = await tx.query(
    "select id from applications where user_id = $1 and url_key = $2 and archived_at is null",
    [tx.userId, key],
  );
  return rows[0]?.id ?? null;
}

export async function list(tx) {
  const { rows } = await tx.query(
    `select ${COLUMNS} from applications where user_id = $1 and archived_at is null
     order by date_applied desc, created_at desc limit ${MAX_ROWS}`,
    [tx.userId],
  );
  return rows;
}

export async function add(tx, app) {
  const key = urlKey(app.link) || null;
  const existing = await activeIdForKey(tx, key);
  if (existing) conflict({ code: "23505" }, existing);
  const { rows: [{ n }] } = await tx.query(
    "select count(*)::int as n from applications where user_id = $1 and archived_at is null",
    [tx.userId],
  );
  if (n >= MAX_ROWS) throw new HttpError(409, "TOO_MANY", `You can track up to ${MAX_ROWS} applications.`);
  try {
    const { rows } = await tx.query(
      `insert into applications (user_id, company, role, location, link, url_key, source, status, date_applied, notes)
       values ($1, $2, $3, $4, $5, $6, $7, $8, coalesce($9::date, current_date), $10)
       returning ${COLUMNS}`,
      [tx.userId, app.company, app.role ?? null, app.location ?? null, app.link ?? null, key,
        app.source ?? null, app.status, app.date_applied ?? null, app.notes ?? null],
    );
    return rows[0];
  } catch (e) {
    return conflict(e);
  }
}

export async function update(tx, id, patch) {
  const sets = [];
  const values = [id, tx.userId];
  for (const k of EDITABLE) {
    if (!(k in patch)) continue;
    if (k === "company" && patch.company == null) continue;
    values.push(patch[k]);
    sets.push(`${k} = $${values.length}`);
    if (k === "link") {
      values.push(urlKey(patch.link) || null);
      sets.push(`url_key = $${values.length}`);
    }
  }
  if (!sets.length) throw new HttpError(400, "INVALID", "Nothing to change.");
  // A link you already track on another application: say which one, so the UI can show it.
  if ("link" in patch) {
    const existing = await activeIdForKey(tx, urlKey(patch.link) || null);
    if (existing && existing !== id) conflict({ code: "23505" }, existing);
  }
  try {
    const { rows } = await tx.query(
      `update applications set ${sets.join(", ")} where id = $1 and user_id = $2 and archived_at is null
       returning ${COLUMNS}`,
      values,
    );
    if (!rows[0]) throw new HttpError(404, "NOT_FOUND", "That application doesn't exist.");
    return rows[0];
  } catch (e) {
    return conflict(e);
  }
}

// Soft remove: kept 30 days so Undo works, then the daily cleanup deletes it for good.
export async function archive(tx, id) {
  const { rows } = await tx.query(
    `update applications set archived_at = now() where id = $1 and user_id = $2 and archived_at is null
     returning ${COLUMNS}`,
    [id, tx.userId],
  );
  if (!rows[0]) throw new HttpError(404, "NOT_FOUND", "That application doesn't exist.");
  return rows[0];
}

export async function restore(tx, id) {
  try {
    const { rows } = await tx.query(
      `update applications set archived_at = null where id = $1 and user_id = $2 and archived_at is not null
       returning ${COLUMNS}`,
      [id, tx.userId],
    );
    if (!rows[0]) throw new HttpError(404, "NOT_FOUND", "Nothing to undo for that application.");
    return rows[0];
  } catch (e) {
    return conflict(e);
  }
}

// Spreadsheet apps run cells starting with these as formulas; a leading ' keeps them plain text.
const FORMULA = /^[=+\-@\t\r]/;
function cell(v) {
  let s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v);
  if (FORMULA.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
const CSV_COLUMNS = ["company", "role", "location", "link", "status", "date_applied", "source", "notes", "created_at"];

export async function exportCsv(tx) {
  const rows = await list(tx);
  const lines = [CSV_COLUMNS.join(","), ...rows.map((r) => CSV_COLUMNS.map((c) => cell(r[c])).join(","))];
  return `﻿${lines.join("\r\n")}\r\n`;
}

/** Status history for the dashboard (written only by the database trigger; see grind-backend 0004).
 *  Empty until that migration has run, so the site works either side of it. */
export async function events(tx) {
  const { rows: [{ ready }] } = await tx.query("select to_regclass('public.application_events') is not null as ready");
  if (!ready) return [];
  const { rows } = await tx.query(
    `select application_id, from_status, to_status, at from application_events
     where user_id = $1 and at > now() - interval '400 days' order by at limit 20000`,
    [tx.userId],
  );
  return rows;
}
