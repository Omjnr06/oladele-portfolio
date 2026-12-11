import { today } from "./logForm";

// Browser side of /api/grind/applications. Rows come back in the shape the board, dashboard and
// Windows app already use (dateApplied, created), so the UI didn't have to change.

const BASE = "/api/grind/applications";
const JSON_HEADERS = { "Content-Type": "application/json" };

const toRow = (a) => ({
  id: a.id,
  company: a.company,
  role: a.role || "",
  location: a.location || "",
  link: a.link || "",
  source: a.source || "",
  status: a.status,
  notes: a.notes || "",
  dateApplied: a.date_applied,
  created: a.created_at,
});

async function call(url, init) {
  const res = await fetch(url, { cache: "no-store", ...init });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(j.error?.message || `Something went wrong (HTTP ${res.status}).`);
    err.code = j.error?.code;
    err.id = j.error?.id;
    err.issues = j.error?.issues;
    err.status = res.status;
    throw err;
  }
  return j;
}

export async function listApplications() {
  const j = await call(BASE);
  return j.items.map(toRow);
}

/** Status changes (oldest first), for the dashboard's timing insights. Never throws: no history is fine. */
export async function listEvents() {
  try {
    const j = await call(`${BASE}/events`);
    return j.events.map((e) => ({ id: e.application_id, from: e.from_status, to: e.to_status, at: e.at }));
  } catch {
    return [];
  }
}

const clip = (s, n) => (s ? String(s).trim().slice(0, n) : null);

/** Board role -> new application. Resolves to the saved row; if the link was already tracked, to that row's id. */
export async function addFromRole(r) {
  const body = {
    company: clip(r.company, 200) || "Unknown company",
    role: clip(r.title, 300),
    location: clip(r.location, 300),
    link: /^https?:\/\//i.test(r.url || "") ? clip(r.url, 2000) : null,
    source: clip(r.source, 100),
    // the day in your timezone, not the server's (UTC is already tomorrow on a North American evening)
    date_applied: today(),
  };
  try {
    const j = await call(BASE, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(body) });
    return toRow(j.item);
  } catch (e) {
    if (e.code === "ALREADY_TRACKED" && e.id) return { ...body, id: e.id, already: true, status: "Applied", dateApplied: null };
    throw e;
  }
}

/** One you log by hand (the Log application form). Throws with e.code "ALREADY_TRACKED" + e.id, or "INVALID" + e.issues. */
export async function addApplication(body) {
  const j = await call(BASE, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(body) });
  return toRow(j.item);
}

/** Ask the server to read a posting link: { company?, role?, location? }. Empty on any failure. */
export async function peekLink(url, signal) {
  try {
    const j = await call("/api/grind/peek", { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ url }), signal });
    return j.found || {};
  } catch {
    return {};
  }
}

export const removeApplication = (id) => call(`${BASE}/${encodeURIComponent(id)}`, { method: "DELETE" });

/** Undo a remove: resolves to the row, back as it was. */
export async function restoreApplication(id) {
  const j = await call(`${BASE}/${encodeURIComponent(id)}/restore`, { method: "POST", headers: JSON_HEADERS, body: "{}" });
  return toRow(j.item);
}

/** Save some fields of an application (API field names). Throws like addApplication. */
export async function updateApplication(id, patch) {
  const j = await call(`${BASE}/${encodeURIComponent(id)}`, { method: "PATCH", headers: JSON_HEADERS, body: JSON.stringify(patch) });
  return toRow(j.item);
}

export async function setApplicationStatus(id, status) {
  const j = await call(`${BASE}/${encodeURIComponent(id)}`, { method: "PATCH", headers: JSON_HEADERS, body: JSON.stringify({ status }) });
  return toRow(j.item);
}

/** Delete your account and everything in it. Resolves to { deleted, applications }. */
export async function deleteAccount() {
  return call("/api/grind/account/delete", { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ confirm: "delete" }) });
}

/** Save someone's tracks, keeping the rest of their settings as they are. */
export async function saveTracks(settings, tracks) {
  const { regions = [], terms = [], targets = [] } = settings || {};
  const j = await call("/api/grind/settings", {
    method: "PUT", headers: JSON_HEADERS, body: JSON.stringify({ tracks, regions, terms, targets }),
  });
  return j.settings;
}
