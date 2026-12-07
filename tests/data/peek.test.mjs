// The posting reader behind /api/grind/peek. The server fetches a link a person typed, so most of
// this file is about the fences: what it refuses to fetch and where it refuses to connect.
// Parsing is tested on saved samples; nothing here touches the internet.
import { test } from "node:test";
import assert from "node:assert/strict";
import { atsTarget, clean, fetchable, fromAts, fromJsonLd, peek, privateIp, safeGet, safeLookup } from "../../src/lib/grind/peek.js";
import { api, PEEK_PER_MIN } from "../../src/lib/grind/data/api.js";
import { makeRoute } from "../../src/lib/grind/data/http.js";

test("private, reserved and internal addresses are refused", () => {
  const no = ["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0",
    "224.0.0.1", "255.255.255.255", "198.18.0.1", "::1", "::", "fc00::1", "fd12::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:10.0.0.1", "::ffff:7f00:1", "0:0:0:0:0:ffff:a00:1", "::FFFF:169.254.169.254",
    "64:ff9b::a00:1", "2002:a00:1::1", "not-an-ip"];
  for (const ip of no) assert.equal(privateIp(ip), true, ip);
  for (const ip of ["8.8.8.8", "104.16.1.1", "172.32.0.1", "2606:4700::1111", "::ffff:8.8.8.8"]) assert.equal(privateIp(ip), false, ip);
});

test("only plain https links to public-looking hosts are fetched", () => {
  const no = ["http://stripe.com/jobs", "https://stripe.com:8443/x", "https://user:pw@stripe.com/x", "https://localhost/x", "https://intranet/x",
    "https://127.0.0.1/x", "https://[::1]/x", "https://169.254.169.254/latest", "file:///etc/passwd", "ftp://stripe.com", "javascript:alert(1)", "not a url",
    "https://www.linkedin.com/jobs/view/1", "https://lnkd.in/x", "https://instagram.com/p/1", "https://ca.indeed.com/viewjob", "https://www.glassdoor.ca/job"];
  for (const u of no) assert.equal(fetchable(u), null, u);
  for (const u of ["https://stripe.com/jobs/1", "https://careers.example.co.uk/a", "https://stripe.com:443/x", "https://8.8.8.8/x"]) assert.ok(fetchable(u), u);
});

test("DNS answers are checked when the socket connects, so names that point inside are refused", async () => {
  const err = await new Promise((resolve) => safeLookup("localhost", {}, (e) => resolve(e)));
  assert.equal(err?.code, "EBLOCKED");
  const all = await new Promise((resolve) => safeLookup("localhost", { all: true }, (e, a) => resolve(e || a)));
  assert.equal(all?.code, "EBLOCKED");
  assert.equal(await safeGet("https://127.0.0.1/"), null);
  assert.equal(await safeGet("https://localhost/"), null);
});

test("hiring-system links map to their public job JSON", () => {
  assert.deepEqual(atsTarget("https://boards.greenhouse.io/figma/jobs/5551234?gh_src=x"),
    { kind: "greenhouse", slug: "figma", api: "https://boards-api.greenhouse.io/v1/boards/figma/jobs/5551234" });
  assert.equal(atsTarget("https://job-boards.greenhouse.io/figma/jobs/77").api, "https://boards-api.greenhouse.io/v1/boards/figma/jobs/77");
  assert.equal(atsTarget("https://boards.greenhouse.io/embed/job_app?for=figma&token=88").api, "https://boards-api.greenhouse.io/v1/boards/figma/jobs/88");
  const id = "0f3c6a1e-1111-2222-3333-444455556666";
  assert.equal(atsTarget(`https://jobs.lever.co/jane-street/${id}/apply`).api, `https://api.lever.co/v0/postings/jane-street/${id}`);
  assert.equal(atsTarget(`https://jobs.eu.lever.co/acme/${id}`).api, `https://api.eu.lever.co/v0/postings/acme/${id}`);
  assert.deepEqual(atsTarget(`https://jobs.ashbyhq.com/ramp/${id}`), { kind: "ashby", slug: "ramp", id, api: "https://api.ashbyhq.com/posting-api/job-board/ramp", big: true });
  assert.equal(atsTarget("https://applebank.wd5.myworkdayjobs.com/applebankcareers/job/New-York-NY/2027-Intern_R-1416").api,
    "https://applebank.wd5.myworkdayjobs.com/wday/cxs/applebank/applebankcareers/job/New-York-NY/2027-Intern_R-1416");
  assert.equal(atsTarget("https://nvidia.wd5.myworkdayjobs.com/en-US/NVIDIAExternalCareerSite/job/US-CA-Santa-Clara/Intern_JR1").api,
    "https://nvidia.wd5.myworkdayjobs.com/wday/cxs/nvidia/NVIDIAExternalCareerSite/job/US-CA-Santa-Clara/Intern_JR1");
  assert.equal(atsTarget("https://nvidia.wd5.myworkdayjobs.com/en-US/NVIDIAExternalCareerSite"), null);
  assert.equal(atsTarget("https://jobs.smartrecruiters.com/BoschGroup/744000154759734-ai-intern").api, "https://api.smartrecruiters.com/v1/companies/BoschGroup/postings/744000154759734");
  assert.equal(atsTarget("https://jobs.smartrecruiters.com/BoschGroup"), null);
  assert.equal(atsTarget("https://boards.greenhouse.io/figma"), null);
  assert.equal(atsTarget("https://jobs.lever.co/acme/not-an-id"), null);
  assert.equal(atsTarget("https://stripe.com/jobs/1"), null);
});

test("hiring-system JSON becomes company, role and location", () => {
  const gh = atsTarget("https://boards.greenhouse.io/figma/jobs/1");
  assert.deepEqual(fromAts(gh, { title: "Software Engineer Intern", location: { name: "San Francisco, CA" }, company_name: "Figma" }),
    { company: "Figma", role: "Software Engineer Intern", location: "San Francisco, CA" });
  const id = "0f3c6a1e-1111-2222-3333-444455556666";
  const lv = atsTarget(`https://jobs.lever.co/jane-street/${id}`);
  assert.deepEqual(fromAts(lv, { text: "SWE Intern", categories: { location: "New York" } }), { company: "Jane Street", role: "SWE Intern", location: "New York" });
  const ab = atsTarget(`https://jobs.ashbyhq.com/ramp/${id}`);
  assert.deepEqual(fromAts(ab, { jobs: [{ id: "other", title: "x" }, { id: id.toUpperCase(), title: "Ramp Intern", location: "NYC" }] }), { company: "Ramp", role: "Ramp Intern", location: "NYC" });
  assert.deepEqual(fromAts(ab, { jobs: [] }), {});
  const sr = atsTarget("https://jobs.smartrecruiters.com/BoschGroup/744000154759734");
  assert.deepEqual(fromAts(sr, { name: "AI Intern", company: { name: "Bosch Group" }, location: { city: "Sunnyvale", region: "CA", remote: false } }),
    { company: "Bosch Group", role: "AI Intern", location: "Sunnyvale, CA" });
  const wd = atsTarget("https://applebank.wd5.myworkdayjobs.com/careers/job/NY/x_1");
  assert.deepEqual(fromAts(wd, { jobPostingInfo: { title: "2027 Summer Intern", location: "New York, NY" }, hiringOrganization: { name: "Apple Bank" } }),
    { company: "Apple Bank", role: "2027 Summer Intern", location: "New York, NY" });
});

const page = (...blocks) => `<html><head><title>x</title>${blocks.map((b) => `<script type="application/ld+json">${typeof b === "string" ? b : JSON.stringify(b)}</script>`).join("")}</head><body>…</body></html>`;

test("schema.org JobPosting is read from careers pages, wherever it hides", () => {
  assert.deepEqual(fromJsonLd(page({ "@context": "https://schema.org", "@type": "JobPosting", title: "Software Engineer, Intern &amp; New Grad",
    hiringOrganization: { "@type": "Organization", name: "Stripe" },
    jobLocation: [{ "@type": "Place", address: { addressLocality: "Toronto", addressRegion: "ON", addressCountry: "CA" } }, { address: { addressLocality: "Toronto", addressRegion: "ON" } }] })),
  { company: "Stripe", role: "Software Engineer, Intern &amp; New Grad", location: "Toronto, ON" });
  assert.deepEqual(fromJsonLd(page("{ broken", { "@graph": [{ "@type": "WebPage" }, { "@type": ["JobPosting"], title: "Dev", hiringOrganization: "Shopify", jobLocationType: "TELECOMMUTE" }] })),
    { company: "Shopify", role: "Dev", location: "Remote" });
  assert.deepEqual(fromJsonLd(page({ "@type": "Organization", name: "Nope" })), {});
  assert.deepEqual(fromJsonLd("<p>no data</p>"), {});
});

test("whatever comes back is cleaned: no tags, entities decoded, no control characters, length-capped", () => {
  assert.equal(clean("<b>Data</b> &amp; AI&#39;s \u0007 Intern&nbsp;", 100), "Data & AI's Intern");
  assert.equal(clean("x".repeat(500), 300).length, 300);
  assert.equal(clean({ not: "a string" }, 10), "");
});

test("peek ties it together and never throws", async () => {
  const id = "0f3c6a1e-1111-2222-3333-444455556666";
  const asked = [];
  const get = async (url) => {
    asked.push(url);
    if (url.includes("api.lever.co")) return { type: "application/json", body: JSON.stringify({ text: "<i>SWE</i> Intern", categories: { location: "NYC" } }) };
    if (url.includes("stripe.com")) return { type: "text/html", body: page({ "@type": "JobPosting", title: "Intern", hiringOrganization: { name: "Stripe" } }) };
    if (url.includes("broken.example")) return { type: "application/json", body: "{oops" };
    throw new Error("network down");
  };
  assert.deepEqual(await peek(`https://jobs.lever.co/jane-street/${id}`, { get }), { company: "Jane Street", role: "SWE Intern", location: "NYC" });
  assert.deepEqual(await peek("https://stripe.com/jobs/1", { get }), { company: "Stripe", role: "Intern" });
  assert.deepEqual(await peek("https://down.example/x", { get }), {});
  assert.deepEqual(await peek("https://www.linkedin.com/jobs/view/1", { get }), {});
  assert.deepEqual(await peek("http://10.0.0.1/admin", { get }), {});
  assert.ok(!asked.some((u) => /linkedin|10\.0\.0\.1/.test(u)), "refused links are never requested");
});

// The route's front door, without a database (makeRoute with db: false).
const ORIGIN = "https://grind.test";
const deps = (user) => ({ accountsOn: () => true, getUser: async () => user, pool: () => { throw new Error("no database here"); }, origin: () => ORIGIN });
const post = (body, headers = {}) => new Request(`${ORIGIN}/api/grind/peek`, {
  method: "POST",
  headers: { "content-type": "application/json", origin: ORIGIN, "sec-fetch-site": "same-origin", ...headers },
  body: typeof body === "string" ? body : JSON.stringify(body),
});

test("the peek route: same-site, signed-in, strict body, per-person brake, no database", async () => {
  const read = async (url) => ({ role: `read ${url}` });
  const route = (user) => makeRoute(deps(user), (ctx) => api.peekLink(ctx, read), { db: false });
  const me = { id: `peek-${Date.now()}` };
  const ok = await route(me)(post({ url: "https://stripe.com/jobs/1" }));
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { found: { role: "read https://stripe.com/jobs/1" } });
  assert.equal((await route(null)(post({ url: "https://x.com" }))).status, 401);
  assert.equal((await route(me)(post({ url: "https://x.com" }, { origin: "https://evil.example", "sec-fetch-site": "cross-site" }))).status, 403);
  assert.equal((await route(me)(post({ url: "https://x.com", extra: 1 }))).status, 400);
  assert.equal((await route(me)(post({ url: "" }))).status, 400);
  assert.equal((await route(me)(post({ url: "x".repeat(2001) }))).status, 400);
  const busy = { id: `busy-${Date.now()}` };
  for (let i = 0; i < PEEK_PER_MIN; i++) assert.equal((await route(busy)(post({ url: "https://stripe.com/x" }))).status, 200);
  const slow = await route(busy)(post({ url: "https://stripe.com/x" }));
  assert.equal(slow.status, 429);
  assert.equal((await slow.json()).error.code, "SLOW_DOWN");
});
