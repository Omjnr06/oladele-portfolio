// The "Log application" form's logic, kept free of React so it can be unit tested:
// the empty draft, link clean-up, the company/source guess from a pasted link, the checks the
// server would make anyway (so mistakes show before anything is sent), and the request body.

export const SOURCES = ["LinkedIn", "Instagram", "Referral", "Company site", "Other"];

export const LIMITS = { company: 200, role: 300, location: 300, link: 2000, source: 100, notes: 10_000 };

const pad = (n) => String(n).padStart(2, "0");
/** Today in the browser's own timezone, as YYYY-MM-DD. */
export const today = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const emptyDraft = () => ({
  company: "",
  role: "",
  link: "",
  location: "",
  source: "",
  sourceOther: "",
  status: "Applied",
  date: today(),
  notes: "",
});

/** "linkedin.com/jobs/1" -> "https://linkedin.com/jobs/1". Leaves anything that isn't domain-like alone. */
export function normLink(raw) {
  const s = (raw || "").trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$|\?|#)/i.test(s)) return `https://${s}`;
  return s;
}

export function validLink(s) {
  if (!/^https?:\/\//i.test(s)) return false;
  try {
    const u = new URL(s);
    return !!u.hostname && u.hostname.includes(".") && !u.username && !u.password;
  } catch {
    return false;
  }
}

const pretty = (slug) =>
  decodeURIComponent(slug)
    .replace(/[-_]+/g, " ")
    .trim()
    .replace(/\b[a-z]/g, (c) => c.toUpperCase());

// Hiring systems whose first path segment (or subdomain) is the company's own slug.
const BY_PATH = /^(boards|job-boards)\.greenhouse\.io$|^jobs\.(lever\.co|ashbyhq\.com|smartrecruiters\.com)$|^apply\.workable\.com$/;
const BY_SUB = /^([a-z0-9-]+)\.(wd\d+\.myworkdayjobs\.com|bamboohr\.com|recruitee\.com|teamtailor\.com|breezy\.hr)$/;
// Places a link can come from that say nothing about the company.
const NOT_COMPANY = /(^|\.)(linkedin|instagram|indeed|glassdoor|joinhandshake|handshake|wellfound|angel|simplify|ziprecruiter|monster|google|goo|forms|bit|lnkd|linktr|x|twitter|tiktok|facebook|youtube|notion|github|discord|reddit|myworkdayjobs|greenhouse|lever|ashbyhq|workable|smartrecruiters)\.[a-z.]+$/;

/** What a pasted link tells us: { company?, source? }. Only ever a suggestion; the form keeps what you typed. */
export function guessFromLink(raw) {
  const link = normLink(raw);
  if (!validLink(link)) return {};
  const u = new URL(link);
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  if (/(^|\.)linkedin\.com$|^lnkd\.in$/.test(host)) return { source: "LinkedIn" };
  if (/(^|\.)instagram\.com$/.test(host)) return { source: "Instagram" };
  const first = u.pathname.split("/").filter(Boolean)[0];
  if (BY_PATH.test(host)) return first ? { company: pretty(first), source: "Company site" } : {};
  const sub = host.match(BY_SUB);
  if (sub) return { company: pretty(sub[1]), source: "Company site" };
  if (NOT_COMPANY.test(host)) return {};
  // careers.stripe.com, stripe.com/jobs, jobs.janestreet.co.uk -> the registrable name
  const parts = host.split(".");
  const tld2 = parts.length >= 3 && /^(co|com|org|ac|gov)$/.test(parts.at(-2));
  const name = parts.at(tld2 ? -3 : -2);
  return name ? { company: pretty(name), source: "Company site" } : {};
}

const FIELD_OF = { date_applied: "date", source: "sourceOther" };
const SERVER_SAYS = {
  company: "Add the company name.",
  link: "That doesn't look like a link. Paste the full posting URL, or leave it empty.",
  date: "Pick a real date that isn't in the future.",
};

/** Problems keyed by draft field, in plain words. Empty object = good to send. */
export function check(d, now = new Date()) {
  const e = {};
  if (!d.company.trim()) e.company = "Add the company name.";
  const link = normLink(d.link);
  if (link && !validLink(link)) e.link = "That doesn't look like a link. Paste the full posting URL, or leave it empty.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date || "")) e.date = "Pick the day you applied.";
  else if (d.date > today(now)) e.date = "That date is in the future.";
  for (const [k, max] of Object.entries(LIMITS)) {
    const v = k === "link" ? link : k === "source" ? sourceOf(d) || "" : d[k] || "";
    if (v.length > max) e[k === "source" ? "sourceOther" : k] = `Keep this under ${max.toLocaleString()} characters.`;
  }
  return e;
}

function sourceOf(d) {
  if (d.source === "Other") return d.sourceOther.trim() || "Other";
  return d.source || null;
}

const orNull = (s) => (s && s.trim() ? s.trim() : null);

/** The body for POST /api/grind/applications. */
export function toPayload(d) {
  return {
    company: d.company.trim(),
    role: orNull(d.role),
    location: orNull(d.location),
    link: orNull(normLink(d.link)),
    source: sourceOf(d),
    status: d.status,
    date_applied: d.date,
    notes: orNull(d.notes),
  };
}

/** Server validation issues ({ path, message }) -> the same shape check() returns. */
export function fromIssues(issues = []) {
  const e = {};
  for (const i of issues) {
    const f = FIELD_OF[i.path] || i.path || "form";
    e[f] ||= SERVER_SAYS[f] || (f === "form" ? "Something in the form needs fixing." : "Check this field: it may be too long.");
  }
  return e;
}
