// The website's urlKey/normCompany must give exactly what the engine's Python gives, or "applied"
// stops lining up with board rows. Asks grind-backend's real functions (scripts/keys.py).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { normCompany, urlKey } from "../../src/lib/grind/keys.js";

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
  assert.equal(urlKey(null), "");
  assert.equal(normCompany("Google LLC"), "google");
});
