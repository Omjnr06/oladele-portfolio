// User A can never see or change user B's data. Run twice: once as the real `app` login (both locks),
// once as a login that skips row-level security (only the `where user_id` lock), so each lock is
// proven on its own.
import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import * as applications from "../../src/lib/grind/data/applications.js";
import * as settings from "../../src/lib/grind/data/settings.js";
import { withUser } from "../../src/lib/grind/data/tx.js";
import { A, B, URLS, pool, reset, skip } from "./helpers.mjs";

const APP = { company: "Ramp", role: "Software Engineer Intern", status: "Applied", link: "https://www.ramp.com/careers/123?src=x" };

for (const mode of ["app", "skiprls"]) {
  describe(`isolation as the ${mode} login`, { skip }, () => {
    let admin;
    let db;
    const as = (user, fn) => withUser(db, user, fn);
    const code = (p) => p.then(() => "ok", (e) => e.code);

    before(() => {
      admin = pool(URLS.admin);
      db = pool(URLS[mode]);
    });
    after(() => Promise.all([admin.end(), db.end()]));
    beforeEach(() => reset(admin));

    test("A's applications are invisible and untouchable to B", async () => {
      const mine = await as(A, (tx) => applications.add(tx, APP));
      assert.equal((await as(A, applications.list)).length, 1);
      assert.deepEqual(await as(B, applications.list), []);
      assert.equal(await code(as(B, (tx) => applications.update(tx, mine.id, { status: "Offer" }))), "NOT_FOUND");
      assert.equal(await code(as(B, (tx) => applications.archive(tx, mine.id))), "NOT_FOUND");
      await as(A, (tx) => applications.archive(tx, mine.id));
      assert.equal(await code(as(B, (tx) => applications.restore(tx, mine.id))), "NOT_FOUND");
      assert.doesNotMatch(await as(B, applications.exportCsv), /Ramp/);
      const { rows } = await admin.query("select status, archived_at from applications where id = $1", [mine.id]);
      assert.equal(rows[0].status, "Applied");
      assert.ok(rows[0].archived_at, "still removed: B's restore did nothing");
    });

    test("the same link can be tracked by A and B separately", async () => {
      await as(A, (tx) => applications.add(tx, APP));
      await as(B, (tx) => applications.add(tx, APP));
      assert.equal((await as(A, applications.list)).length, 1);
      assert.equal((await as(B, applications.list)).length, 1);
    });

    test("settings are per person", async () => {
      await as(A, (tx) => settings.save(tx, { tracks: ["swe"], regions: ["NYC"], terms: ["Summer 2027"], targets: ["Ramp"] }));
      assert.deepEqual((await as(B, settings.get)).tracks, []);
      await as(B, (tx) => settings.save(tx, { tracks: ["pm"], regions: [], terms: [], targets: [] }));
      const a = await as(A, settings.get);
      assert.deepEqual([a.tracks, a.targets], [["swe"], ["Ramp"]]);
    });

    if (mode === "app") {
      test("row-level security refuses a row written for someone else", async () => {
        const err = await as(B, (tx) => tx.query("insert into applications (user_id, company) values ($1, 'Sneaky')", [A])).catch((e) => e);
        assert.equal(err.code, "42501");
        const { rows } = await admin.query("select count(*)::int as n from applications where company = 'Sneaky'");
        assert.equal(rows[0].n, 0);
      });

      test("with no user attached the app login sees no rows at all", async () => {
        await as(A, (tx) => applications.add(tx, APP));
        const { rows } = await db.query("select count(*)::int as n from applications");
        assert.equal(rows[0].n, 0);
        await assert.rejects(withUser(db, "", applications.list), /no user/);
        await assert.rejects(withUser(db, undefined, applications.list), /no user/);
      });
    }
  });
}

describe("application rules", { skip }, () => {
  let admin;
  let db;
  const as = (user, fn) => withUser(db, user, fn);
  before(() => {
    admin = pool(URLS.admin);
    db = pool(URLS.app);
  });
  after(() => Promise.all([admin.end(), db.end()]));
  beforeEach(() => reset(admin));

  test("the same job link twice is 'already tracked', even written differently", async () => {
    const first = await as(A, (tx) => applications.add(tx, APP));
    const again = { ...APP, link: "http://ramp.com/careers/123/#apply" };
    const err = await as(A, (tx) => applications.add(tx, again)).catch((e) => e);
    assert.equal(err.code, "ALREADY_TRACKED");
    assert.equal(err.status, 409);
    assert.equal(err.extra.id, first.id);
  });

  test("remove then undo; undo is refused if the link was tracked again meanwhile", async () => {
    const first = await as(A, (tx) => applications.add(tx, APP));
    await as(A, (tx) => applications.archive(tx, first.id));
    assert.deepEqual(await as(A, applications.list), []);
    await as(A, (tx) => applications.restore(tx, first.id));
    assert.equal((await as(A, applications.list)).length, 1);

    await as(A, (tx) => applications.archive(tx, first.id));
    await as(A, (tx) => applications.add(tx, APP));
    const err = await as(A, (tx) => applications.restore(tx, first.id)).catch((e) => e);
    assert.equal(err.code, "ALREADY_TRACKED");
  });

  test("editing the link re-keys it; editing never touches fields not sent", async () => {
    const row = await as(A, (tx) => applications.add(tx, { ...APP, notes: "keep me" }));
    await as(A, (tx) => applications.update(tx, row.id, { link: "https://jobs.example.com/9" }));
    const { rows } = await admin.query("select url_key, notes, role from applications where id = $1", [row.id]);
    assert.deepEqual(rows[0], { url_key: "jobs.example.com/9", notes: "keep me", role: APP.role });
  });

  test("CSV export neutralises spreadsheet formulas and escapes quotes", async () => {
    await as(A, (tx) => applications.add(tx, { company: '=HYPERLINK("http://evil.test","x")', status: "Applied", notes: "+1 @boss -dash" }));
    const csv = await as(A, applications.exportCsv);
    assert.match(csv, /"'=HYPERLINK\(""http:\/\/evil\.test"",""x""\)"/);
    assert.match(csv, /"'\+1 @boss -dash"/);
    assert.doesNotMatch(csv, /(^|,)"[=+@-]/m);
  });
});
