// The case study's public totals: numbers under 10 never leave the server (a small beta count could point to a person).
import { test } from "node:test";
import assert from "node:assert/strict";
import { pickPublic, MIN_PUBLIC } from "../../src/lib/grind/publicPick.js";

const usage = { applications: 240, accounts: 9, interviews: 10, offers: 2, companies: 0, roles_tracked: 18000, runs_ok: 4000, first_role_seen: "2026-07-17T00:00:00Z" };

test("only totals of 10 or more are shown; smaller ones are left out entirely", () => {
  const ids = pickPublic(usage, 3).map((n) => n.id);
  assert.deepEqual(ids, ["applications", "interviews", "roles", "runs"]);
  assert.equal(MIN_PUBLIC, 10);
});

test("each shown number carries its real value and notes", () => {
  const roles = pickPublic(usage, 50).find((n) => n.id === "roles");
  assert.equal(roles.value, 18000);
  assert.equal(roles.note, "since July 2026");
  assert.equal(pickPublic(usage, 50).find((n) => n.id === "opened").value, 50);
});

test("no database, an error or missing fields show nothing instead of failing", () => {
  assert.deepEqual(pickPublic(null, null), []);
  assert.deepEqual(pickPublic({ error: "down" }, 12).map((n) => n.id), ["opened"]);
  assert.deepEqual(pickPublic({}, undefined), []);
});
