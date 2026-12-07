// JavaScript ports of the engine's normalisers (grind-backend engine/sources.norm_url and
// engine/classify.norm_company). Kept identical; CI compares them to the Python originals.

export function urlKey(u) {
  if (!u) return "";
  const bare = u.trim().split("#")[0].split("?")[0];
  return bare.toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, "");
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
