// Editing an application: the draft made from a saved row, what Save sends, a kept draft catching
// up with the row, and the status timeline.
import { test } from "node:test";
import assert from "node:assert/strict";
import { changesFrom, draftFromRow, editProblems, historyOf, rebase } from "../../src/app/grind/lib/editForm.js";

const row = {
  id: "a1", company: "Stripe", role: "SWE Intern", link: "https://stripe.com/jobs/1", location: "Toronto",
  source: "LinkedIn", status: "Applied", dateApplied: "2026-11-03", notes: "", created: "2026-11-03T14:00:00Z",
};
const now = new Date("2026-12-08T12:00:00");

test("a saved row becomes a draft; an unlisted source becomes Other + its text", () => {
  assert.deepEqual(draftFromRow(row), {
    company: "Stripe", role: "SWE Intern", link: "https://stripe.com/jobs/1", location: "Toronto",
    source: "LinkedIn", sourceOther: "", status: "Applied", date: "2026-11-03", notes: "",
  });
  const d = draftFromRow({ ...row, source: "Handshake", role: null, notes: null });
  assert.equal(d.source, "Other");
  assert.equal(d.sourceOther, "Handshake");
  assert.equal(d.role, "");
  assert.equal(draftFromRow({ ...row, source: null }).source, "");
});

test("Save sends every changed field, cleaned the way logging does, and nothing else", () => {
  const d = draftFromRow(row);
  assert.deepEqual(changesFrom(d, row), {});
  assert.deepEqual(changesFrom({ ...d, status: "Offer", notes: "yay", role: "SWE Intern " }, row), { status: "Offer", notes: "yay" });
  assert.deepEqual(changesFrom({ ...d, role: "", link: "stripe.com/jobs/2", date: "2026-11-01" }, row),
    { role: null, link: "https://stripe.com/jobs/2", date_applied: "2026-11-01" });
  assert.deepEqual(changesFrom({ ...d, source: "Other", sourceOther: "Career fair" }, row), { source: "Career fair" });
});

test("history: logged first, then each change; older applications start from their logged date", () => {
  const ev = [
    { id: "a1", from: "Applied", to: "Interviewing", at: "2026-11-12T10:00:00Z" },
    { id: "zz", from: "Applied", to: "Offer", at: "2026-11-13T10:00:00Z" },
    { id: "a1", from: "Interviewing", to: "Offer", at: "2026-12-01T10:00:00Z" },
  ];
  assert.deepEqual(historyOf(row, ev), [
    { status: "Applied", at: "2026-11-03T14:00:00Z", logged: true },
    { status: "Interviewing", at: "2026-11-12T10:00:00Z", logged: false },
    { status: "Offer", at: "2026-12-01T10:00:00Z", logged: false },
  ]);
  // logged after history was switched on: the insert itself is the first event
  assert.deepEqual(historyOf(row, [{ id: "a1", from: null, to: "Applied", at: "2026-11-03T14:00:01Z" }]), [
    { status: "Applied", at: "2026-11-03T14:00:01Z", logged: true },
  ]);
  assert.deepEqual(historyOf({ ...row, status: "Rejected" }, []), [{ status: "Rejected", at: row.created, logged: true }]);
});

test("a kept draft follows the row for untouched fields and keeps what you changed", () => {
  assert.deepEqual(rebase(undefined, row), draftFromRow(row));
  const entry = { base: row, draft: { ...draftFromRow(row), notes: "call Sam" } };
  const moved = { ...row, status: "Interviewing", notes: "" };
  const d = rebase(entry, moved);
  assert.equal(d.status, "Interviewing", "the status changed from the list, not by you");
  assert.equal(d.notes, "call Sam");
  assert.deepEqual(changesFrom(d, moved), { notes: "call Sam" }, "so Save won't undo the list's change");
  // you changed the status too: yours wins
  assert.equal(rebase({ base: row, draft: { ...draftFromRow(row), status: "Offer" } }, moved).status, "Offer");
});

test("a saved date that reads as tomorrow (server UTC) doesn't block saving other fields; a new one still does", () => {
  const evening = new Date("2026-12-08T21:00:00"); // local; the server's UTC date is already the 9th
  const utcDated = { ...row, dateApplied: "2026-12-09" };
  const d = draftFromRow(utcDated);
  assert.deepEqual(editProblems({ ...d, notes: "x" }, utcDated, evening), {});
  assert.deepEqual(editProblems({ ...d, date: "2026-12-10" }, utcDated, evening), { date: "That date is in the future." });
  assert.deepEqual(editProblems({ ...d, company: "" }, utcDated, evening), { company: "Add the company name." });
});
