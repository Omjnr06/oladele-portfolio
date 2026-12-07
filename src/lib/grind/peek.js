// Reads a job posting link for the Log application form: { company, role, location }, or {}.
//
// Lever, Greenhouse, Ashby, SmartRecruiters and Workday: their public job JSON (no key; it's what their own pages load).
// Anything else: the schema.org JobPosting JSON that careers pages embed for Google Jobs.
// LinkedIn, Instagram, Indeed and similar are never fetched.
//
// The server fetches a URL a person typed, so every request is fenced in:
// https on port 443 only, no credentials in the URL, every DNS answer checked against private and
// reserved ranges at connect time (so a redirect or a rebinding DNS server can't reach the inside),
// at most 3 redirects, 4 seconds overall and 1 MB read.
import https from "node:https";
import dns from "node:dns";
import net from "node:net";

// Ashby only publishes a whole company's board in one file (descriptions included), so it gets more room.
export const LIMITS = { bytes: 1_000_000, bigBytes: 8_000_000, ms: 4000, redirects: 3 };

const NEVER = /(^|\.)(linkedin\.com|lnkd\.in|instagram\.com|indeed\.[a-z.]+|glassdoor\.[a-z.]+|facebook\.com|fb\.com|tiktok\.com|x\.com|twitter\.com|joinhandshake\.com|ziprecruiter\.com)$/i;

const blocked = new net.BlockList();
for (const [ip, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
]) blocked.addSubnet(ip, bits, "ipv4");
for (const [ip, bits] of [
  // (IPv4-mapped ::ffff:0:0/96 is handled in privateIp: BlockList would apply it to every IPv4 address)
  ["::", 128], ["::1", 128], ["64:ff9b::", 96], ["64:ff9b:1::", 48], ["100::", 64], ["2001::", 32],
  ["2001:db8::", 32], ["2002::", 16], ["fc00::", 7], ["fe80::", 10], ["fec0::", 10], ["ff00::", 8],
]) blocked.addSubnet(ip, bits, "ipv6");

/** True for anything that isn't a normal public internet address. */
export function privateIp(ip) {
  const v = net.isIP(ip);
  if (!v) return true;
  if (v === 6) {
    // canonical form, so ::ffff:7f00:1 and 0:0:0:0:0:ffff:127.0.0.1 look alike
    const canon = new URL(`http://[${ip}]`).hostname.slice(1, -1).toLowerCase();
    const dotted = canon.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (dotted) return privateIp(dotted[1]);
    const hex = canon.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hex) {
      const [a, b] = [parseInt(hex[1], 16), parseInt(hex[2], 16)];
      return privateIp(`${a >> 8}.${a & 255}.${b >> 8}.${b & 255}`);
    }
    return blocked.check(canon, "ipv6");
  }
  return blocked.check(ip, v === 4 ? "ipv4" : "ipv6");
}

/** The URL object if we're willing to fetch it at all, else null. */
export function fetchable(raw) {
  let u;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || (u.port && u.port !== "443") || u.username || u.password) return null;
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (!host.includes(".") && !net.isIP(host)) return null;
  if (NEVER.test(host)) return null;
  if (net.isIP(host) && privateIp(host)) return null; // IP literals skip DNS, so check them here
  return u;
}

/** dns.lookup that refuses to hand back a private address. Used as the socket's lookup, so it runs at connect time. */
export function safeLookup(hostname, options, cb) {
  if (typeof options === "function") [cb, options] = [options, {}];
  dns.lookup(hostname, { all: true, verbatim: true }, (err, addrs) => {
    if (err) return cb(err);
    if (!addrs.length || addrs.some((a) => privateIp(a.address))) {
      const e = new Error(`refusing to connect to ${hostname}`);
      e.code = "EBLOCKED";
      return cb(e);
    }
    if (options?.all) return cb(null, addrs);
    cb(null, addrs[0].address, addrs[0].family);
  });
}

function getOnce(u, signal, maxBytes) {
  return new Promise((resolve, reject) => {
    const req = https.get(u, {
      lookup: safeLookup,
      signal,
      timeout: LIMITS.ms,
      headers: { "user-agent": "Mozilla/5.0 (compatible; LinkReader/1.0)", accept: "application/json, text/html;q=0.9", "accept-encoding": "identity" },
    }, (res) => {
      const status = res.statusCode || 0;
      if (status >= 300 && status < 400 && res.headers.location) {
        res.resume();
        return resolve({ redirect: new URL(res.headers.location, u).toString() });
      }
      const type = String(res.headers["content-type"] || "").toLowerCase();
      if (status !== 200 || !/text\/html|application\/(ld\+)?json/.test(type)) {
        res.resume();
        return resolve({ status, body: null });
      }
      const chunks = [];
      let size = 0;
      res.on("data", (c) => {
        size += c.length;
        if (size > maxBytes) {
          chunks.push(c.subarray(0, c.length - (size - maxBytes)));
          res.destroy();
          return resolve({ status, type, body: Buffer.concat(chunks).toString("utf8"), cut: true });
        }
        chunks.push(c);
      });
      res.on("end", () => resolve({ status, type, body: Buffer.concat(chunks).toString("utf8") }));
      res.on("error", reject);
    });
    req.on("timeout", () => req.destroy(new Error("timed out")));
    req.on("error", reject);
  });
}

/** GET with the fences above. Resolves { body, type } or null. */
export async function safeGet(raw, { signal, maxBytes = LIMITS.bytes } = {}) {
  const deadline = AbortSignal.timeout(LIMITS.ms);
  const sig = signal ? AbortSignal.any([signal, deadline]) : deadline;
  let url = raw;
  for (let hop = 0; hop <= LIMITS.redirects; hop++) {
    const u = fetchable(url);
    if (!u) return null;
    const r = await getOnce(u, sig, Math.min(maxBytes, LIMITS.bigBytes));
    if (r.redirect) {
      url = r.redirect;
      continue;
    }
    return r.body == null ? null : r;
  }
  return null;
}

// ---- reading what came back (pure, tested with saved samples) ----

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'", "#x27": "'", "#038": "&" };
const CONTROL = /[\u0000-\u001F\u007F]/g;
export function clean(s, max) {
  if (typeof s !== "string") return "";
  const out = s
    .replace(/<[^>]*>/g, " ")
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
      const k = e.toLowerCase();
      if (ENT[k]) return ENT[k];
      if (k.startsWith("#x")) return String.fromCodePoint(parseInt(k.slice(2), 16) || 32);
      if (k.startsWith("#")) return String.fromCodePoint(parseInt(k.slice(1), 10) || 32);
      return m;
    })
    .replace(CONTROL, " ")
    .replace(/\s+/g, " ")
    .trim();
  return out.slice(0, max);
}

const pretty = (slug) => decodeURIComponent(slug).replace(/[-_]+/g, " ").trim().replace(/\b[a-z]/g, (c) => c.toUpperCase());

/** Which hiring system a link belongs to, and the public JSON to ask instead of the page. */
export function atsTarget(raw) {
  const u = fetchable(raw);
  if (!u) return null;
  const host = u.hostname.toLowerCase();
  const seg = u.pathname.split("/").filter(Boolean);
  if (/^(boards|job-boards)(\.eu)?\.greenhouse\.io$/.test(host)) {
    if (seg[0] === "embed") {
      const slug = u.searchParams.get("for");
      const id = u.searchParams.get("token");
      if (slug && /^\d+$/.test(id || "")) return { kind: "greenhouse", slug, api: `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs/${id}` };
      return null;
    }
    const i = seg.indexOf("jobs");
    if (seg[0] && i > 0 && /^\d+$/.test(seg[i + 1] || "")) return { kind: "greenhouse", slug: seg[0], api: `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(seg[0])}/jobs/${seg[i + 1]}` };
    return null;
  }
  const lever = host.match(/^jobs(\.eu)?\.lever\.co$/);
  if (lever && seg[0] && /^[0-9a-f-]{36}$/i.test(seg[1] || "")) {
    return { kind: "lever", slug: seg[0], api: `https://api${lever[1] || ""}.lever.co/v0/postings/${encodeURIComponent(seg[0])}/${seg[1]}` };
  }
  if (host === "jobs.ashbyhq.com" && seg[0] && /^[0-9a-f-]{36}$/i.test(seg[1] || "")) {
    return { kind: "ashby", slug: seg[0], id: seg[1].toLowerCase(), api: `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(seg[0])}`, big: true };
  }
  const sr = host === "jobs.smartrecruiters.com" && seg[0] && (seg[1] || "").match(/^(\d{6,})/);
  if (sr) return { kind: "smartrecruiters", slug: seg[0], api: `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(seg[0])}/postings/${sr[1]}` };
  // tenant.wd5.myworkdayjobs.com/[en-US/]site/job/place/slug -> the JSON their own page loads
  const wd = host.match(/^([a-z0-9-]+)\.wd\d+\.myworkdayjobs\.com$/);
  if (wd) {
    const rest = /^[a-z]{2}(-[a-z]{2})?$/i.test(seg[0] || "") ? seg.slice(1) : seg;
    const j = rest.indexOf("job");
    if (j === 1 && rest.length > 2) {
      const path = rest.slice(2).map(encodeURIComponent).join("/");
      return { kind: "workday", slug: wd[1], api: `https://${host}/wday/cxs/${wd[1]}/${encodeURIComponent(rest[0])}/job/${path}` };
    }
  }
  return null;
}

/** The ATS JSON -> { company, role, location }. */
export function fromAts(t, data) {
  if (!data || typeof data !== "object") return {};
  if (t.kind === "greenhouse") return { company: data.company_name || pretty(t.slug), role: data.title, location: data.location?.name };
  if (t.kind === "lever") return { company: pretty(t.slug), role: data.text, location: data.categories?.location || data.categories?.allLocations?.[0] };
  if (t.kind === "smartrecruiters") {
    const l = data.location || {};
    return { company: data.company?.name || pretty(t.slug), role: data.name, location: l.remote ? "Remote" : [l.city, l.region].filter(Boolean).join(", ") };
  }
  if (t.kind === "workday") {
    const i = data.jobPostingInfo || {};
    return { company: data.hiringOrganization?.name || pretty(t.slug), role: i.title, location: i.location };
  }
  if (t.kind === "ashby") {
    const job = (data.jobs || []).find((j) => String(j.id).toLowerCase() === t.id);
    return job ? { company: pretty(t.slug), role: job.title, location: job.location || (job.isRemote ? "Remote" : "") } : {};
  }
  return {};
}

function* walk(node, depth = 0) {
  if (!node || typeof node !== "object" || depth > 6) return;
  if (Array.isArray(node)) {
    for (const n of node) yield* walk(n, depth + 1);
    return;
  }
  yield node;
  if (node["@graph"]) yield* walk(node["@graph"], depth + 1);
}

const isJob = (n) => [].concat(n["@type"] || []).some((t) => String(t).toLowerCase() === "jobposting");

function place(loc) {
  const a = loc?.address || loc;
  if (!a || typeof a !== "object") return typeof loc === "string" ? loc : "";
  const country = typeof a.addressCountry === "object" ? a.addressCountry?.name : a.addressCountry;
  const parts = [a.addressLocality, a.addressRegion].filter((x) => typeof x === "string" && x.trim());
  if (!parts.length && typeof country === "string") parts.push(country);
  return parts.join(", ");
}

/** schema.org JobPosting embedded in a page -> { company, role, location }. */
export function fromJsonLd(html) {
  if (typeof html !== "string") return {};
  const re = /<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    let data;
    try {
      data = JSON.parse(m[1].trim());
    } catch {
      continue;
    }
    for (const n of walk(data)) {
      if (!isJob(n)) continue;
      const org = n.hiringOrganization;
      const locs = [].concat(n.jobLocation || []).map(place).filter(Boolean);
      const remote = String(n.jobLocationType || "").toUpperCase() === "TELECOMMUTE";
      return {
        company: typeof org === "string" ? org : org?.name,
        role: n.title,
        location: locs.length ? [...new Set(locs)].slice(0, 3).join("; ") : remote ? "Remote" : "",
      };
    }
  }
  return {};
}

const tidy = (r) => {
  const out = {};
  const company = clean(r.company, 200);
  const role = clean(r.role, 300);
  const location = clean(r.location, 300);
  if (company) out.company = company;
  if (role) out.role = role;
  if (location) out.location = location;
  return out;
};

/** The whole thing: link -> { company?, role?, location? }. Never throws. */
export async function peek(link, { get = safeGet } = {}) {
  try {
    if (!fetchable(link)) return {};
    const t = atsTarget(link);
    if (t) {
      const r = await get(t.api, t.big ? { maxBytes: LIMITS.bigBytes } : undefined);
      if (!r?.body) return {};
      return tidy(fromAts(t, JSON.parse(r.body)));
    }
    const r = await get(link);
    if (!r?.body || !/html/.test(r.type || "")) return {};
    return tidy(fromJsonLd(r.body));
  } catch {
    return {};
  }
}
