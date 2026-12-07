// The Log application form's logic: link clean-up, the guess from a pasted link, the checks made
// before anything is sent, and the request body. The server re-checks everything (routes.test.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { check, emptyDraft, fromIssues, guessFromLink, normLink, toPayload, today } from "../../src/app/grind/lib/logForm.js";

const draft = (over = {}) => ({ ...emptyDraft(), company: "Stripe", ...over });

test("normLink adds https to bare domains and leaves everything else alone", () => {
  assert.equal(normLink("  linkedin.com/jobs/view/1  "), "https://linkedin.com/jobs/view/1");
  assert.equal(normLink("www.stripe.com"), "https://www.stripe.com");
  assert.equal(normLink("HTTP://x.com/a"), "HTTP://x.com/a");
  assert.equal(normLink("saw it on insta"), "saw it on insta");
  assert.equal(normLink(""), "");
});

test("guessFromLink reads hiring systems, company sites and where it came from", () => {
  const cases = [
    ["https://www.linkedin.com/jobs/view/4012", { source: "LinkedIn" }],
    ["lnkd.in/abc", { source: "LinkedIn" }],
    ["https://www.instagram.com/stories/x/1", { source: "Instagram" }],
    ["https://boards.greenhouse.io/janestreet/jobs/42", { company: "Janestreet", source: "Company site" }],
    ["https://job-boards.greenhouse.io/figma/jobs/1", { company: "Figma", source: "Company site" }],
    ["https://jobs.lever.co/jane-street/abc", { company: "Jane Street", source: "Company site" }],
    ["https://jobs.ashbyhq.com/ramp/123", { company: "Ramp", source: "Company site" }],
    ["https://nvidia.wd5.myworkdayjobs.com/en-US/Careers/job/1", { company: "Nvidia", source: "Company site" }],
    ["https://careers.stripe.com/jobs/1", { company: "Stripe", source: "Company site" }],
    ["https://www.shopify.com/careers/x", { company: "Shopify", source: "Company site" }],
    ["https://jobs.bbc.co.uk/x", { company: "Bbc", source: "Company site" }],
    ["https://ca.indeed.com/viewjob?jk=1", {}],
    ["https://app.joinhandshake.com/jobs/1", {}],
    ["https://forms.gle/abc", {}],
    ["https://boards.greenhouse.io/", {}],
    ["not a link", {}],
    ["https://user:pw@stripe.com/x", {}],
  ];
  for (const [link, want] of cases) assert.deepEqual(guessFromLink(link), want, link);
});

test("check catches what the server would reject, in plain words", () => {
  assert.deepEqual(check(draft()), {});
  assert.match(check(draft({ company: "   " })).company, /company name/);
  assert.match(check(draft({ link: "saw it on insta" })).link, /doesn't look like a link/);
  assert.deepEqual(check(draft({ link: "stripe.com/jobs/1" })), {});
  assert.match(check(draft({ date: "" })).date, /day you applied/);
  const now = new Date(2026, 11, 7, 23, 30);
  assert.deepEqual(check(draft({ date: "2026-12-07" }), now), {});
  assert.match(check(draft({ date: "2026-12-08" }), now).date, /future/);
  assert.match(check(draft({ role: "x".repeat(301) })).role, /under 300/);
  assert.match(check(draft({ source: "Other", sourceOther: "y".repeat(101) })).sourceOther, /under 100/);
});

test("toPayload trims, nulls blanks, fixes the link and resolves Other", () => {
  assert.deepEqual(toPayload(draft({ company: " Stripe ", role: "  ", link: "stripe.com/jobs/1", location: " Toronto ", source: "Other", sourceOther: " Handshake ", status: "Interviewing", date: "2026-12-01", notes: " hi " })), {
    company: "Stripe",
    role: null,
    location: "Toronto",
    link: "https://stripe.com/jobs/1",
    source: "Handshake",
    status: "Interviewing",
    date_applied: "2026-12-01",
    notes: "hi",
  });
  assert.equal(toPayload(draft({ source: "Other", sourceOther: "" })).source, "Other");
  assert.equal(toPayload(draft({ source: "" })).source, null);
  assert.equal(toPayload(draft()).date_applied, today());
});

test("fromIssues maps server problems onto form fields", () => {
  assert.deepEqual(Object.keys(fromIssues([{ path: "date_applied", message: "x" }, { path: "source", message: "y" }, { path: "", message: "z" }])), ["date", "sourceOther", "form"]);
  assert.match(fromIssues([{ path: "company", message: "is required" }]).company, /company name/);
});
