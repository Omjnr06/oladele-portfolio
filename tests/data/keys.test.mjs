// The website's urlKey/normCompany must give exactly what the engine's Python gives, or "applied"
// stops lining up with board rows. Asks grind-backend's real functions (scripts/keys.py).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { normCompany, urlKey, urlKeyV1 } from "../../src/lib/grind/keys.js";

const BACKEND = process.env.GRIND_BACKEND_DIR;
const PYTHON = process.env.PYTHON || "python";

const URLS = [
  "https://www.ramp.com/careers/123",
  "HTTPS://WWW.Ramp.com/Careers/123/",
  "http://ramp.com/careers/123/?utm_source=x#apply",
  "https://jobs.lever.co/ramp/abc-def?lever-source=Simplify",
  "https://boards.greenhouse.io/ramp/jobs/42#app",
  "  https://example.com/a//  ",
  "https://example.com/a?b=c?d#e?f",
  "https://example.com/#/route?x",
  "https://wwww.example.com/x",
  "https://www.example.com",
  "http://www2.example.com/X/Y/",
  "https://example.com/path%20with%20space/",
  "https://exämple.com/ünï/",
  "ftp://example.com/x",
  "",
  // Job ids in the query (Dec 2026): different roles on one page must get different keys.
  "https://careers.ibm.com/en_US/careers/JobDetail?jobId=12345&source=simplify",
  "https://careers.ibm.com/en_US/careers/JobDetail?jobId=67890",
  "https://careers.ibm.com/en_US/careers/JobDetail?JOBID=67890#apply",
  "https://stripe.com/jobs/search?gh_jid=8128745&utm_source=x",
  "https://boards.greenhouse.io/stripe/jobs/8128745?gh_jid=8128745",
  "https://boards.greenhouse.io/embed/job_app?for=coinbase&token=5555",
  "https://x.com/apply?req=R-1&id=9&jobid=&job_id",
  "https://x.com/a?token=a=b&id=7&id=7&ID=6",
  "https://x.com/a?utm_source=simplify&ref=abc",
  "https://x.com/a?",
  "https://x.com?jobid=5",
  "https://x.com/jobs/abc?id=abc",
  "https://x.com/p?id=%41%42&jid=a+b",
  "https://x.com/p?id=é&id=z&id=ä",
];

const COMPANIES = [
  "Google LLC", "The Walt Disney Company", "IBM Canada Ltd.", "Inc. Inc", "co-op Co", "Checkout.com",
  "AT&T", "  Jane   Street  ", "Two Sigma Investments, LP", "Ünïcode Corp", "the", "", "Ramp (Fintech)",
  "Amazon.com, Inc.", "Cockroach Labs", "Meta Platforms, Inc.", "L'Oréal",
];

test("urlKey and normCompany match the engine exactly", { skip: BACKEND ? false : "set GRIND_BACKEND_DIR to a grind-backend checkout" }, () => {
  const out = JSON.parse(execFileSync(PYTHON, ["-m", "scripts.keys"], {
    cwd: BACKEND,
    input: JSON.stringify({ urls: URLS, companies: COMPANIES }),
    encoding: "utf-8",
    env: { ...process.env, PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8" },
  }));
  for (const u of URLS) assert.equal(urlKey(u), out.urls[u], `url ${JSON.stringify(u)}`);
  for (const c of COMPANIES) assert.equal(normCompany(c), out.companies[c], `company ${JSON.stringify(c)}`);
});

test("keys behave sensibly without the engine", () => {
  assert.equal(urlKey("https://www.Ramp.com/j/1/?x=1#y"), "ramp.com/j/1");
  const ibm = "https://careers.ibm.com/en_US/careers/JobDetail";
  assert.notEqual(urlKey(`${ibm}?jobId=1`), urlKey(`${ibm}?jobId=2`)); // the IBM bug
  assert.equal(urlKey(`${ibm}?jobId=1&source=simplify`), urlKey(`${ibm}?jobid=1`));
  assert.equal(urlKey("https://boards.greenhouse.io/s/jobs/42?gh_jid=42"), "boards.greenhouse.io/s/jobs/42");
  assert.equal(urlKeyV1(`${ibm}?jobId=1`), urlKeyV1(`${ibm}?jobId=2`)); // the old rule, kept for reference
  assert.equal(urlKey(null), "");
  assert.equal(normCompany("Google LLC"), "google");
});
