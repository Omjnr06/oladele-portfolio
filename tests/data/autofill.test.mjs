// Type-ahead for the Log application forms: ranking, the board link match, and the rule that
// autofill never overwrites what you typed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyFill, buildIndex, fillFromRole, ghostFor, roleForLink, suggestCompanies, suggestLocations, suggestRoles } from "../../src/app/grind/lib/autofill.js";

const role = (company, title, location, url) => ({ company, title, location, url });
const ROLES = [
  role("Jane Street", "Software Engineer Intern", "New York, NY", "https://www.janestreet.com/join/1?src=x"),
  role("Jane Street", "Quant Trader Intern", "New York, NY", "https://www.janestreet.com/join/2"),
  role("Jane Street", "Software Engineer Intern", "New York, NY", "https://www.janestreet.com/join/3"),
  role("Janus Henderson", "Data Intern", "Denver, CO", "https://janus.example/1"),
  role("Stripe", "Software Engineer, Intern", "Toronto, ON; Remote", "https://stripe.com/jobs/9"),
  role("Shopify", "Dev Intern", "Toronto, ON", "https://shopify.com/careers/4"),
  role("Hudson River Trading", "Software Engineer", "New York, NY", "https://hrt.example/5"),
];
const APPS = [
  { company: "Janus Henderson", role: "Data Analyst Intern", location: "Denver, CO" },
  { company: "Small Startup Inc.", role: "Founding Engineer", location: "Waterloo, ON" },
];
const idx = buildIndex(ROLES, APPS);

test("company suggestions: prefix first, companies you applied to lead, then by open roles", () => {
  const s = suggestCompanies(idx, "ja");
  assert.deepEqual(s.map((x) => x.label), ["Janus Henderson", "Jane Street"]);
  assert.equal(s[1].hint, "3 open roles");
  assert.deepEqual(suggestCompanies(idx, "small").map((x) => [x.label, x.hint]), [["Small Startup Inc.", "applied before"]]);
  assert.deepEqual(suggestCompanies(idx, "river").map((x) => x.label), ["Hudson River Trading"], "word start matches too");
  assert.deepEqual(suggestCompanies(idx, ""), []);
  assert.deepEqual(suggestCompanies(idx, "zzz"), []);
});

test("role suggestions come from that company's board roles, deduped, then your history", () => {
  const s = suggestRoles(idx, "jane street", "");
  assert.deepEqual(s.map((x) => x.label), ["Software Engineer Intern", "Quant Trader Intern"]);
  assert.ok(s[0].role, "board roles carry the role so picking can fill link + location");
  assert.deepEqual(suggestRoles(idx, "Jane Street", "quant").map((x) => x.label), ["Quant Trader Intern"]);
  assert.deepEqual(suggestRoles(idx, "Janus Henderson Inc", "").map((x) => [x.label, x.hint]), [["Data Intern", "Denver, CO"], ["Data Analyst Intern", "used before"]]);
  assert.deepEqual(suggestRoles(idx, "", "eng"), [], "no company, no role guesses");
});

test("location suggestions split multi-location rows and favour the picked company", () => {
  assert.deepEqual(suggestLocations(idx, "", "toronto").map((x) => x.label), ["Toronto, ON"]);
  assert.deepEqual(suggestLocations(idx, "", "remote").map((x) => x.label), ["Remote"]);
  assert.equal(suggestLocations(idx, "Janus Henderson", "d")[0].label, "Denver, CO");
});

test("ghost text only completes an exact prefix", () => {
  const items = suggestCompanies(idx, "Jane");
  assert.equal(ghostFor("Jane", items), " Street");
  assert.equal(ghostFor("jane s", suggestCompanies(idx, "jane s")), "treet");
  assert.equal(ghostFor("river", suggestCompanies(idx, "river")), "", "a mid-word match shows in the list, not as ghost text");
  assert.equal(ghostFor("", items), "");
});

test("a pasted link that's on the board finds its role, ignoring tracking bits", () => {
  const r = roleForLink(idx, "HTTPS://janestreet.com/join/1/#apply");
  assert.equal(r?.title, "Software Engineer Intern");
  assert.equal(roleForLink(idx, "https://nope.example/1"), null);
  assert.deepEqual(fillFromRole(r), { company: "Jane Street", role: "Software Engineer Intern", location: "New York, NY", link: "https://www.janestreet.com/join/1?src=x" });
});

test("applyFill fills empty fields and its own earlier fills, never what you typed", () => {
  const d = { company: "", role: "My own title", location: "", link: "x" };
  const one = applyFill(d, { company: "Janestreet", role: "Their title", location: "NYC" });
  assert.deepEqual(one.draft, { company: "Janestreet", role: "My own title", location: "NYC", link: "x" });
  assert.deepEqual([...one.auto].sort(), ["company", "location"]);
  const two = applyFill(one.draft, { company: "Jane Street", location: "" }, one.auto);
  assert.equal(two.draft.company, "Jane Street", "a better guess replaces an earlier guess");
  assert.equal(two.draft.location, "NYC", "empty values never clear a field");
  const typed = new Set(two.auto);
  typed.delete("company"); // you edited it
  assert.equal(applyFill(two.draft, { company: "Other" }, typed).draft.company, "Jane Street");
});

test("indexing a full-size feed and filtering per keystroke stays fast", () => {
  const big = Array.from({ length: 6000 }, (_, i) => role(`Company ${i % 1500}`, `Role ${i}`, `City ${i % 200}`, `https://x.example/${i}`));
  let t = performance.now();
  const b = buildIndex(big, []);
  const built = performance.now() - t;
  t = performance.now();
  for (const q of ["c", "co", "com", "comp", "company 1", "company 14"]) suggestCompanies(b, q);
  const typed = (performance.now() - t) / 6;
  assert.ok(built < 200, `index took ${built.toFixed(1)}ms`);
  assert.ok(typed < 20, `a keystroke took ${typed.toFixed(1)}ms`);
});
