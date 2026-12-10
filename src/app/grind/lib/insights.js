// Everything the Applications dashboard says about your search, computed from your rows (and,
// once grind-backend 0004 has run, the status history). Pure functions; `now` is passed in.
import { RESPONDED } from "./status.js";
import { SOURCES } from "./logForm.js";
import { regionsFor } from "./normalize.js";
import { NAME } from "../../../lib/grind/brand.js";

const DAY = 864e5;
const pad = (n) => String(n).padStart(2, "0");
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };

/** The day you applied (local), as YYYY-MM-DD; falls back to when the row was logged. */
export function appliedKey(r) {
  if (/^\d{4}-\d{2}-\d{2}/.test(r.dateApplied || "")) return r.dateApplied.slice(0, 10);
  return r.created ? dayKey(new Date(r.created)) : null;
}

const heard = (r) => r.status && r.status !== "Applied";
const interviewed = (r) => RESPONDED.has(r.status);

export function summary(rows) {
  const total = rows.length;
  const counts = {};
  for (const r of rows) counts[r.status || "No status"] = (counts[r.status || "No status"] || 0) + 1;
  const responded = rows.filter(interviewed).length;
  return { total, counts, responded, rate: total ? responded / total : 0 };
}

/** Applied -> heard back (any reply, rejections included) -> interviewed -> offer. */
export function funnel(rows) {
  const steps = [
    ["Applied", rows.length],
    ["Heard back", rows.filter(heard).length],
    ["Interviewed", rows.filter(interviewed).length],
    ["Offer", rows.filter((r) => r.status === "Offer").length],
  ];
  return steps.map(([label, n], i) => ({
    label, n,
    ofAll: rows.length ? n / rows.length : 0,
    fromPrev: i === 0 ? 1 : steps[i - 1][1] ? n / steps[i - 1][1] : 0,
  }));
}

/** Applications per week (weeks start Monday), oldest first, with a trailing 4-week average. */
export function weekly(rows, now, weeks = 26) {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const first = new Date(monday);
  first.setDate(monday.getDate() - (weeks - 1) * 7);
  const n = new Array(weeks).fill(0);
  for (const r of rows) {
    const k = appliedKey(r);
    if (!k) continue;
    const i = Math.floor(Math.round((fromKey(k) - first) / DAY) / 7);
    if (i >= 0 && i < weeks) n[i]++;
  }
  const out = n.map((v, i) => {
    const start = new Date(first);
    start.setDate(first.getDate() + i * 7);
    const prev = n.slice(Math.max(0, i - 4), i);
    return {
      start: dayKey(start),
      label: start.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      n: v,
      avg: prev.length ? prev.reduce((a, b) => a + b, 0) / prev.length : null,
    };
  });
  const last = out.at(-1);
  return { weeks: out, thisWeek: last.n, average: last.avg ?? 0 };
}

/** Days in a row (ending today, or yesterday if you haven't applied yet today) with an application. */
export function streak(rows, now) {
  const days = new Set(rows.map(appliedKey).filter(Boolean));
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/** Applications in the last `days` days, today included. */
export function lastDays(rows, now, days) {
  const from = new Date(now);
  from.setHours(0, 0, 0, 0);
  from.setDate(from.getDate() - (days - 1));
  const cutoff = dayKey(from);
  return rows.filter((r) => (appliedKey(r) || "") >= cutoff).length;
}

/** Rows grouped by `keyOf`, biggest first; past `max` groups the rest fold into "Other". */
export function breakdown(rows, keyOf, max = 6) {
  const m = new Map();
  for (const r of rows) {
    const k = keyOf(r);
    const g = m.get(k) || { key: k, n: 0, interviewed: 0 };
    g.n++;
    if (interviewed(r)) g.interviewed++;
    m.set(k, g);
  }
  let groups = [...m.values()].sort((a, b) => b.n - a.n || a.key.localeCompare(b.key));
  if (groups.length > max) {
    const rest = groups.slice(max - 1).reduce((o, g) => ({ ...o, n: o.n + g.n, interviewed: o.interviewed + g.interviewed }), { key: "Other", n: 0, interviewed: 0 });
    groups = [...groups.slice(0, max - 1).filter((g) => g.key !== "Other"), rest];
  }
  return groups.map((g) => ({ ...g, rate: g.n ? g.interviewed / g.n : 0 }));
}

/** Where it came from. Rows marked from the board carry the tracker's name; those read as "Grind board". */
export const sourceOf = (r) => (!r.source ? "Not set" : SOURCES.includes(r.source) ? r.source : `${NAME} board`);

export function trackOf(r) {
  const t = (r.role || "").toLowerCase();
  if (/\b(product manag|associate product|apm|pm)\b/.test(t)) return "Product";
  if (/(software|engineer|developer|\bswe\b|\bsde\b|backend|front.?end|full.?stack|mobile|ios|android|machine learning|\bml\b|\bai\b|infrastructure|platform|devops|security)/.test(t)) return "Engineering";
  if (/(data|analyt|quant|research|scien)/.test(t)) return "Data & research";
  return t ? "Other" : "Not set";
}

export const regionOf = (r) => (r.location ? regionsFor(r.location)[0] : "Not set");

/** Still "Applied" this long after applying: likely ghosted. Oldest first. */
export function quiet(rows, now, days = 30) {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const cutoff = dayKey(new Date(today.getTime() - days * DAY));
  return rows
    .filter((r) => r.status === "Applied" && (appliedKey(r) || "9999") <= cutoff)
    .map((r) => ({ ...r, waited: Math.round((today - fromKey(appliedKey(r))) / DAY) }))
    .sort((a, b) => b.waited - a.waited);
}

const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

/** From the status history: how long replies and rejections take (days after the date applied).
 *  Uses the first time each application left "Applied". */
export function timing(rows, events) {
  const applied = new Map(rows.map((r) => [r.id, appliedKey(r)]));
  const seen = new Set();
  const reply = [];
  const reject = [];
  for (const e of events) {
    if (e.from !== "Applied" || seen.has(e.id) || !applied.get(e.id)) continue;
    seen.add(e.id);
    const days = Math.max(0, Math.floor((new Date(e.at) - fromKey(applied.get(e.id))) / DAY));
    (e.to === "Rejected" ? reject : reply).push(days);
  }
  return { reply: median(reply), replyN: reply.length, reject: median(reject), rejectN: reject.length };
}

const newestFirst = (a, b) => (appliedKey(b) || "").localeCompare(appliedKey(a) || "");

/** Applications with this status, newest first. */
export const withStatus = (rows, status) => rows.filter((r) => (r.status || "No status") === status).sort(newestFirst);

/** Applications in the week starting `start` (YYYY-MM-DD, a Monday), newest first. */
export function inDay(rows, key) {
  return rows.filter((r) => appliedKey(r) === key).sort(newestFirst);
}

export function inWeek(rows, start) {
  const end = fromKey(start);
  end.setDate(end.getDate() + 6);
  const last = dayKey(end);
  return rows.filter((r) => { const k = appliedKey(r); return k && k >= start && k <= last; }).sort(newestFirst);
}
