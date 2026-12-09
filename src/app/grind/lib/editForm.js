// Editing an application you already track. Kept free of React so it can be unit tested. It reuses
// the Log application form's draft shape, checks and request body (logForm.js), so a value that
// can't be logged can't be saved either, and the server's rules never come as a surprise.
import { SOURCES, check, toPayload } from "./logForm.js";

/** A saved application (the client row shape) -> the form draft. */
export function draftFromRow(r) {
  const known = SOURCES.includes(r.source);
  return {
    company: r.company || "",
    role: r.role || "",
    link: r.link || "",
    location: r.location || "",
    source: !r.source ? "" : known ? r.source : "Other",
    sourceOther: r.source && !known ? r.source : "",
    status: r.status || "Applied",
    date: r.dateApplied || "",
    notes: r.notes || "",
  };
}

/** Every field that differs from what's saved, as one patch for PATCH /api/grind/applications/:id. */
export function changesFrom(draft, row) {
  const next = toPayload(draft);
  const saved = toPayload(draftFromRow(row));
  return Object.fromEntries(Object.entries(next).filter(([k, v]) => v !== saved[k]));
}

/**
 * The status timeline for one application, oldest first: [{ status, at, logged }].
 * History is only recorded from when it was switched on, so an application logged before then
 * starts with its "Logged" date and whatever changes came after.
 */
export function historyOf(row, events) {
  const mine = events.filter((e) => e.id === row.id).sort((a, b) => String(a.at).localeCompare(String(b.at)));
  const out = [];
  if (!mine.length || mine[0].from != null) {
    out.push({ status: mine[0]?.from ?? row.status, at: row.created || row.dateApplied, logged: true });
  }
  for (const e of mine) out.push({ status: e.to, at: e.at, logged: e.from == null });
  return out;
}

/**
 * A kept draft, brought up to date with the row: fields you haven't touched follow the row (say the
 * status changed from the list), fields you changed keep your value. entry = { base, draft }, where
 * base is the row as it was when you last edited.
 */
export function rebase(entry, row) {
  const now = draftFromRow(row);
  if (!entry) return now;
  const was = draftFromRow(entry.base);
  return Object.fromEntries(Object.keys(now).map((k) => [k, entry.draft[k] === was[k] ? now[k] : entry.draft[k]]));
}

/**
 * What stops Save: the Log form's checks, except a date you didn't touch. Rows marked applied before
 * the board sent local dates were dated by the server in UTC, so in the evening (west of UTC) a saved
 * date can read as "tomorrow"; that mustn't block saving some other field.
 */
export function editProblems(draft, row, now = new Date()) {
  const problems = check(draft, now);
  if (draft.date === draftFromRow(row).date) delete problems.date;
  return problems;
}
