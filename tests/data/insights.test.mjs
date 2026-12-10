// The Applications dashboard's numbers: funnel, pace, streak, groupings, quiet list and timing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { breakdown, funnel, inDay, inWeek, lastDays, quiet, withStatus, regionOf, sourceOf, streak, summary, timing, trackOf, weekly } from "../../src/app/grind/lib/insights.js";

const NOW = new Date(2026, 11, 9, 15, 0).getTime(); // Wed Dec 9 2026, local
const app = (dateApplied, status = "Applied", extra = {}) => ({ id: `${dateApplied}-${status}-${Math.random()}`, dateApplied, status, ...extra });

test("summary and funnel count every reply, rejections included, as heard back", () => {
  const rows = [app("2026-12-01"), app("2026-12-01", "Rejected"), app("2026-12-02", "Interviewing"), app("2026-12-03", "Offer"), app("2026-12-03", "Interview and Rejected")];
  const s = summary(rows);
  assert.equal(s.total, 5);
  assert.equal(s.responded, 3);
  assert.equal(s.counts.Rejected, 1);
  assert.deepEqual(funnel(rows).map((f) => [f.label, f.n]), [["Applied", 5], ["Heard back", 4], ["Interviewed", 3], ["Offer", 1]]);
  assert.equal(funnel(rows)[3].fromPrev, 1 / 3);
  assert.deepEqual(funnel([]).map((f) => f.ofAll), [0, 0, 0, 0]);
});

test("weekly buckets start on Monday and average the four weeks before", () => {
  const rows = [app("2026-12-07"), app("2026-12-09"), app("2026-12-06"), app("2026-11-30"), app("2026-11-02"), app("2025-01-01")];
  const w = weekly(rows, NOW, 6);
  assert.equal(w.weeks.length, 6);
  assert.equal(w.weeks.at(-1).start, "2026-12-07");
  assert.equal(w.thisWeek, 2, "Mon Dec 7 and Wed Dec 9");
  assert.deepEqual(w.weeks.map((x) => x.n), [1, 0, 0, 0, 2, 2]);
  assert.equal(w.average, (0 + 0 + 0 + 2) / 4);
  assert.equal(w.weeks[0].avg, null);
});

test("streak counts back from today, or from yesterday before today's first application", () => {
  assert.equal(streak([app("2026-12-09"), app("2026-12-08"), app("2026-12-07"), app("2026-12-05")], NOW), 3);
  assert.equal(streak([app("2026-12-08"), app("2026-12-07")], NOW), 2);
  assert.equal(streak([app("2026-12-06")], NOW), 0);
});

test("lastDays counts today and the days before it", () => {
  const rows = [app("2026-12-09"), app("2026-11-10"), app("2026-11-09")];
  assert.equal(lastDays(rows, NOW, 30), 2);
  assert.equal(lastDays(rows, NOW, 1), 1);
});

test("groupings: source, track and region, with the tail folded into Other", () => {
  assert.equal(sourceOf({ source: "Referral" }), "Referral");
  assert.equal(sourceOf({ source: "SimplifyJobs" }), "Grind board");
  assert.equal(sourceOf({ source: "" }), "Not set");
  assert.equal(trackOf({ role: "Associate Product Manager Intern" }), "Product");
  assert.equal(trackOf({ role: "Software Engineer Intern, iOS" }), "Engineering");
  assert.equal(trackOf({ role: "Quant Research Intern" }), "Data & research");
  assert.equal(trackOf({ role: "" }), "Not set");
  assert.equal(regionOf({ location: "Toronto, ON" }), "Toronto");
  assert.equal(regionOf({ location: "" }), "Not set");

  const rows = [..."abcdefgh"].flatMap((k, i) => Array.from({ length: 8 - i }, () => ({ source: k, status: i === 0 ? "Interviewing" : "Applied" })));
  const g = breakdown(rows, (r) => r.source, 4);
  assert.deepEqual(g.map((x) => x.key), ["a", "b", "c", "Other"]);
  assert.equal(g.at(-1).n, 5 + 4 + 3 + 2 + 1);
  assert.equal(g[0].rate, 1);
  assert.equal(g.reduce((s, x) => s + x.n, 0), rows.length);
});

test("quiet lists Applied rows 30+ days old, oldest first", () => {
  const rows = [app("2026-11-09"), app("2026-10-01"), app("2026-11-20"), app("2026-10-01", "Rejected")];
  const q = quiet(rows, NOW);
  assert.deepEqual(q.map((r) => r.dateApplied), ["2026-10-01", "2026-11-09"]);
  assert.equal(q[1].waited, 30);
});

test("timing uses the first move out of Applied and splits rejections from replies", () => {
  const rows = [
    { id: "a", dateApplied: "2026-11-01" }, { id: "b", dateApplied: "2026-11-01" },
    { id: "c", dateApplied: "2026-11-01" }, { id: "d", dateApplied: "2026-11-01" },
  ];
  const at = (d) => new Date(2026, 10, d, 12).toISOString();
  const events = [
    { id: "a", from: null, to: "Applied", at: at(1) },
    { id: "a", from: "Applied", to: "Interviewing", at: at(5) },
    { id: "a", from: "Interviewing", to: "Applied", at: at(6) },
    { id: "a", from: "Applied", to: "Rejected", at: at(20) },
    { id: "b", from: "Applied", to: "Interviewing", at: at(11) },
    { id: "c", from: "Applied", to: "Rejected", at: at(15) },
    { id: "gone", from: "Applied", to: "Offer", at: at(2) },
  ];
  assert.deepEqual(timing(rows, events), { reply: 7, replyN: 2, reject: 14, rejectN: 1 });
  assert.deepEqual(timing(rows, []), { reply: null, replyN: 0, reject: null, rejectN: 0 });
});

test("drill-downs: one status, or one Monday-to-Sunday week, newest first", () => {
  const rows = [app("2026-12-06"), app("2026-12-07", "Interviewing"), app("2026-12-13"), app("2026-12-14"), app("2026-12-09", "Interviewing")];
  assert.deepEqual(withStatus(rows, "Interviewing").map((r) => r.dateApplied), ["2026-12-09", "2026-12-07"]);
  assert.deepEqual(inWeek(rows, "2026-12-07").map((r) => r.dateApplied), ["2026-12-13", "2026-12-09", "2026-12-07"]);
});

test("a heatmap day lists just that day's applications, newest first", () => {
  const rows = [app("2026-12-04"), { id: "late", dateApplied: "", created: new Date(2026, 11, 4, 20).toISOString() }, app("2026-12-05"), app("2026-12-03")];
  assert.equal(inDay(rows, "2026-12-04").length, 2);
  assert.deepEqual(inDay(rows, "2026-12-06"), []);
});
