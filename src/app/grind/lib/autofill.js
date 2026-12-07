// Type-ahead for the Log application forms (board and Windows), from data the page already has:
// the live feed and your own applications. No network. Build the index once per feed/apps change,
// then every keystroke is a filter over a few thousand short strings.
import { normCompany, urlKey } from "../../../lib/grind/keys.js";

const MAX = 6;

function addLoc(map, raw, weight = 1) {
  for (const part of String(raw || "").split(/\s*[;|]\s*/)) {
    const name = part.trim();
    if (!name || name.length > 80) continue;
    const k = name.toLowerCase();
    const cur = map.get(k);
    if (cur) cur.n += weight;
    else map.set(k, { name, n: weight });
  }
}

/** roles: hydrated feed rows ({company, title, location, url}); apps: your applications ({company, role, location}). */
export function buildIndex(roles = [], apps = []) {
  const companies = new Map();
  const byCompany = new Map();
  const byUrl = new Map();
  const locs = new Map();
  for (const r of roles) {
    const k = normCompany(r.company);
    if (!k) continue;
    let c = companies.get(k);
    if (!c) companies.set(k, (c = { key: k, name: r.company, roles: 0, applied: 0 }));
    c.roles++;
    let list = byCompany.get(k);
    if (!list) byCompany.set(k, (list = []));
    list.push(r);
    if (r.url) byUrl.set(urlKey(r.url), r);
    addLoc(locs, r.location);
  }
  const history = new Map();
  for (const a of apps) {
    const k = normCompany(a.company);
    if (!k) continue;
    let c = companies.get(k);
    if (!c) companies.set(k, (c = { key: k, name: a.company, roles: 0, applied: 0 }));
    c.applied++;
    if (a.role) {
      let h = history.get(k);
      if (!h) history.set(k, (h = new Set()));
      h.add(a.role);
    }
    addLoc(locs, a.location, 3); // places you actually apply to rank higher
  }
  return { companies: [...companies.values()], byCompany, byUrl, history, locations: [...locs.values()] };
}

// 0 = starts with what you typed, 1 = a word starts with it, 2 = contains it; -1 = no match.
function score(name, q) {
  const n = name.toLowerCase();
  if (n.startsWith(q)) return 0;
  if (n.includes(` ${q}`) || n.includes(`-${q}`) || n.includes(`(${q}`)) return 1;
  return n.includes(q) ? 2 : -1;
}

function top(items, q, nameOf, rank) {
  const out = [];
  for (const it of items) {
    const s = score(nameOf(it), q);
    if (s >= 0) out.push([s, it]);
  }
  out.sort((a, b) => a[0] - b[0] || rank(a[1], b[1]) || nameOf(a[1]).length - nameOf(b[1]).length);
  return out.slice(0, MAX).map((x) => x[1]);
}

/** Company suggestions: { label, hint, value, company }. Companies you've applied to come first, then by open roles. */
export function suggestCompanies(index, text) {
  const q = text.trim().toLowerCase();
  if (!q || !index) return [];
  return top(index.companies, q, (c) => c.name, (a, b) => b.applied - a.applied || b.roles - a.roles).map((c) => ({
    key: c.key,
    label: c.name,
    value: c.name,
    hint: c.roles ? `${c.roles} open role${c.roles === 1 ? "" : "s"}` : "applied before",
    company: c,
  }));
}

/** Role suggestions for the company in the draft: its open roles on the board, then titles you've used there before. */
export function suggestRoles(index, company, text) {
  const k = normCompany(company);
  if (!k || !index) return [];
  const q = text.trim().toLowerCase();
  const seen = new Set();
  const items = [];
  for (const r of index.byCompany.get(k) || []) {
    const id = `${r.title}|${r.location}`.toLowerCase();
    if (seen.has(id)) continue;
    seen.add(id);
    items.push({ key: r.url || id, label: r.title, value: r.title, hint: r.location || "", role: r });
  }
  for (const t of index.history.get(k) || []) {
    if (items.some((i) => i.label.toLowerCase() === t.toLowerCase())) continue;
    items.push({ key: `h:${t}`, label: t, value: t, hint: "used before" });
  }
  if (!q) return items.slice(0, MAX);
  return top(items, q, (i) => i.label, () => 0);
}

/** Location suggestions, most common first; that company's own locations lead when one is picked. */
export function suggestLocations(index, company, text) {
  const q = text.trim().toLowerCase();
  if (!q || !index) return [];
  const own = new Set((index.byCompany.get(normCompany(company)) || []).map((r) => (r.location || "").toLowerCase()));
  return top(index.locations, q, (l) => l.name, (a, b) => own.has(b.name.toLowerCase()) - own.has(a.name.toLowerCase()) || b.n - a.n).map((l) => ({
    key: l.name.toLowerCase(),
    label: l.name,
    value: l.name,
  }));
}

/** The faint rest-of-word after the caret, only when the top match starts with exactly what you typed. */
export function ghostFor(text, items) {
  const first = items[0]?.value;
  if (!text || !first || first.length <= text.length) return "";
  return first.toLowerCase().startsWith(text.toLowerCase()) ? first.slice(text.length) : "";
}

/** A board role that matches a pasted link, if any. */
export const roleForLink = (index, link) => (index && link ? index.byUrl.get(urlKey(link)) || null : null);

/** What a board role fills in. */
export const fillFromRole = (r) => ({ company: r.company, role: r.title, location: r.location || "", link: r.url || "" });

/**
 * Merge a fill into the draft without touching anything you typed yourself: a field is only
 * filled when it's empty, or when autofill filled it last time. Returns { draft, auto }.
 */
export function applyFill(draft, patch, auto = new Set()) {
  const next = { ...draft };
  const filled = new Set(auto);
  for (const [k, v] of Object.entries(patch)) {
    if (v == null || v === "") continue;
    if (String(draft[k] ?? "").trim() && !auto.has(k)) continue;
    next[k] = v;
    filled.add(k);
  }
  return { draft: next, auto: filled };
}
