// JavaScript ports of the engine's normalisers (grind-backend engine/sources.norm_url and
// engine/classify.norm_company). Kept identical; CI compares them to the Python originals.

// Query values that identify the job (same set as JOB_ID_PARAMS in grind-backend engine/sources.py).
const JOB_ID_PARAMS = new Set([
  "gh_jid", "id", "jid", "job", "job_id", "jobid", "opportunityid", "postingid", "req", "reqid", "requisitionid", "token",
]);

// The key before Dec 2026: everything after "?" dropped (engine norm_url_v1).
export function urlKeyV1(u) {
  if (!u) return "";
  const bare = u.trim().split("#")[0].split("?")[0];
  return bare.toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, "");
}

// Python's sorted() compares code points; JS's default compares UTF-16 units. Same for every BMP
// character, but this keeps the two identical for any input.
const byCodePoint = (a, b) => {
  const x = Array.from(a, (c) => c.codePointAt(0));
  const y = Array.from(b, (c) => c.codePointAt(0));
  for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i] - y[i];
  return x.length - y.length;
};

// A role's key: lowercase, no scheme/www/fragment/trailing slash, and only the query values that
// identify the job and aren't already in the path (so .../jobs/42?gh_jid=42 stays .../jobs/42).
// Different IBM roles (.../JobDetail?jobId=1 and ?jobId=2) get different keys. Parsed by hand,
// without percent-decoding, exactly like the engine's norm_url.
export function urlKey(u) {
  const base = urlKeyV1(u);
  if (!base) return "";
  const noFragment = u.trim().split("#")[0];
  const q = noFragment.indexOf("?");
  if (q === -1) return base;
  const query = noFragment.slice(q + 1).toLowerCase();
  const slash = base.indexOf("/");
  const inPath = new Set((slash === -1 ? "" : base.slice(slash + 1)).split(/[^a-z0-9]+/));
  const keep = new Set();
  for (const part of query.split("&")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const name = part.slice(0, eq);
    const value = part.slice(eq + 1);
    if (!value || !JOB_ID_PARAMS.has(name) || inPath.has(value)) continue;
    keep.add(`${name}=${value}`);
  }
  return keep.size ? `${base}?${[...keep].sort(byCodePoint).join("&")}` : base;
}

const STRIP = /\b(inc|inc\.|llc|corp|corporation|co|ltd|the|company)\b/g;

export function normCompany(name) {
  return (name || "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(STRIP, " ")
    .replace(/\s+/g, " ")
    .trim();
}
