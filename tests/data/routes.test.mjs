// The front door every /api/grind route shares (http.js) and what the handlers (api.js) accept.
import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { api } from "../../src/lib/grind/data/api.js";
import { MAX_BODY, makeRoute } from "../../src/lib/grind/data/http.js";
import { A, B, URLS, pool, reset, skip } from "./helpers.mjs";

const ORIGIN = "http://localhost:3100";

describe("api routes", { skip }, () => {
  let admin;
  let db;
  let user;
  let on;
  const deps = { accountsOn: () => on, getUser: async () => user, pool: () => db, origin: () => ORIGIN };
  const routes = {
    list: ["GET", "/applications", api.listApplications],
    add: ["POST", "/applications", api.addApplication],
    update: ["PATCH", "/applications/x", api.updateApplication],
    remove: ["DELETE", "/applications/x", api.removeApplication],
    restore: ["POST", "/applications/x/restore", api.restoreApplication],
    export: ["GET", "/applications/export", api.exportApplications],
    events: ["GET", "/applications/events", api.listEvents],
    getSettings: ["GET", "/settings", api.getSettings],
    saveSettings: ["PUT", "/settings", api.saveSettings],
    deleteAccount: ["POST", "/account/delete", api.deleteAccount],
  };

  function call(name, { body, headers = {}, id, raw } = {}) {
    const [method, path, handler] = routes[name];
    const sends = ["POST", "PUT", "PATCH"].includes(method);
    const req = new Request(`${ORIGIN}/api/grind${path}`, {
      method,
      headers: {
        ...(method !== "GET" ? { origin: ORIGIN, "sec-fetch-site": "same-origin" } : {}),
        ...(sends ? { "content-type": "application/json" } : {}),
        ...headers,
      },
      body: sends ? (raw ?? JSON.stringify(body ?? {})) : undefined,
    });
    return makeRoute(deps, handler)(req, { params: Promise.resolve({ id }) });
  }
  const errOf = async (res) => (await res.json()).error;

  before(() => {
    admin = pool(URLS.admin);
    db = pool(URLS.app);
  });
  after(() => Promise.all([admin.end(), db.end()]));
  beforeEach(async () => {
    await reset(admin);
    user = { id: A };
    on = true;
  });

  test("every route is 404 while accounts are off and 401 when signed out", async () => {
    for (const name of Object.keys(routes)) {
      on = false;
      assert.equal((await call(name)).status, 404, name);
      on = true;
      user = null;
      const res = await call(name);
      assert.equal(res.status, 401, name);
      assert.equal(res.headers.get("cache-control"), "no-store");
      user = { id: A };
    }
  });

  test("every change from another site is refused", async () => {
    const tricks = [
      { origin: "https://evil.test", "sec-fetch-site": "cross-site" },
      { origin: "https://evil.test" },
      { origin: "null" },
      { "sec-fetch-site": "same-site", origin: ORIGIN },
      { origin: "" , "sec-fetch-site": "" },
    ];
    for (const name of ["add", "update", "remove", "restore", "saveSettings", "deleteAccount"]) {
      for (const headers of tricks) {
        const res = await call(name, { headers, body: name === "deleteAccount" ? { confirm: "delete" } : { company: "x" } });
        assert.equal(res.status, 403, `${name} ${JSON.stringify(headers)}`);
      }
    }
    const { rows } = await admin.query("select count(*)::int as n from applications");
    assert.equal(rows[0].n, 0);
  });

  test("deleting your account takes everything of yours with it, and nothing of anyone else's", async () => {
    // A and B each get two applications (one with history), a session and a sign-in account; A also settings.
    for (const who of [A, B]) {
      user = { id: who };
      const { item } = await (await call("add", { body: { company: `Co ${who}`, link: `https://x.test/${who}` } })).json();
      await call("add", { body: { company: `Co2 ${who}` } });
      await call("update", { id: item.id, body: { status: "Interviewing" } });
      await admin.query(`insert into "session" (id, "userId", token, "expiresAt", "createdAt", "updatedAt") values ($1, $2, $1, now() + interval '1 day', now(), now())`, [`s-${who}`, who]);
      await admin.query(`insert into "account" (id, "userId", "accountId", "providerId", "createdAt", "updatedAt") values ($1, $2, $1, 'google', now(), now())`, [`a-${who}`, who]);
    }
    user = { id: A };
    assert.equal((await call("saveSettings", { body: { tracks: [], regions: [], terms: [], targets: [] } })).status, 200);
    const left = async (who) => (await admin.query(
      `select (select count(*) from "user" where id = $1)::int as u, (select count(*) from "session" where "userId" = $1)::int as s,
              (select count(*) from "account" where "userId" = $1)::int as a, (select count(*) from applications where user_id = $1)::int as apps,
              (select count(*) from application_events where user_id = $1)::int as ev, (select count(*) from user_settings where user_id = $1)::int as st`,
      [who])).rows[0];
    const before = await left(A);
    assert.ok(before.ev > 0 && before.st === 1, "history and settings exist before");

    // it has to be asked for in so many words
    assert.equal((await call("deleteAccount", { body: {} })).status, 400);
    assert.equal((await call("deleteAccount", { body: { confirm: "yes" } })).status, 400);
    assert.equal((await left(A)).u, 1);

    const res = await call("deleteAccount", { body: { confirm: "delete" } });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { deleted: true, applications: 2 });
    const cookies = res.headers.getSetCookie();
    for (const c of ["grind.session_token", "__Secure-grind.session_token", "grind.session_data", "__Secure-grind.session_data"]) {
      assert.ok(cookies.some((x) => x.startsWith(`${c}=;`) && /Max-Age=0/.test(x)), `clears ${c}`);
    }
    assert.deepEqual(await left(A), { u: 0, s: 0, a: 0, apps: 0, ev: 0, st: 0 });
    const b = await left(B);
    assert.deepEqual({ u: b.u, s: b.s, a: b.a, apps: b.apps }, { u: 1, s: 1, a: 1, apps: 2 }, "B is untouched");
    assert.ok(b.ev > 0);
  });

  test("the owner account can't be deleted from the site", async () => {
    user = { id: A, role: "owner" };
    const res = await call("deleteAccount", { body: { confirm: "delete" } });
    assert.equal(res.status, 403);
    assert.equal((await errOf(res)).code, "OWNER");
    assert.equal((await admin.query(`select count(*)::int as n from "user" where id = $1`, [A])).rows[0].n, 1);
  });

  test("bodies must be JSON and small", async () => {
    assert.equal((await call("add", { headers: { "content-type": "text/plain" } })).status, 415);
    assert.equal((await call("add", { headers: { "content-type": "application/x-www-form-urlencoded" } })).status, 415);
    assert.equal((await call("add", { raw: "{nope" })).status, 400);
    const big = JSON.stringify({ company: "x", notes: "a".repeat(MAX_BODY) });
    assert.equal((await call("add", { raw: big })).status, 413);
  });

  test("a slipped-in user_id, unknown field or bad link is rejected, never stored", async () => {
    for (const body of [
      { company: "x", user_id: "user-b" },
      { company: "x", archived_at: null },
      { company: "x", link: "javascript:alert(1)" },
      { company: "x", link: "https://user:pass@evil.test/" },
      { company: "x", status: "Hired" },
      { company: "x", date_applied: "2026-02-30" },
      { company: "" },
      { company: "x\u0000y" },
    ]) {
      const res = await call("add", { body });
      assert.equal(res.status, 400, JSON.stringify(body));
      assert.equal((await errOf(res)).code, "INVALID");
    }
    const { rows } = await admin.query("select count(*)::int as n from applications");
    assert.equal(rows[0].n, 0);
  });

  test("add, edit, remove, undo and export through the routes", async () => {
    let res = await call("add", { body: { company: "Ramp", link: "https://ramp.com/j/1" } });
    assert.equal(res.status, 200);
    const { item } = await res.json();
    assert.equal(item.status, "Applied");
    assert.match(item.date_applied, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(item.user_id, undefined, "never echo internals");

    res = await call("add", { body: { company: "Ramp", link: "https://www.ramp.com/j/1?ref=a" } });
    assert.equal(res.status, 409);
    assert.deepEqual(await errOf(res), { code: "ALREADY_TRACKED", message: "You're already tracking this link.", id: item.id });

    // editing another application's link to one you already track names the one that has it
    const { item: other } = await (await call("add", { body: { company: "Brex", link: "https://brex.com/j/2" } })).json();
    res = await call("update", { id: other.id, body: { link: "https://ramp.com/j/1" } });
    assert.equal(res.status, 409);
    assert.deepEqual(await errOf(res), { code: "ALREADY_TRACKED", message: "You're already tracking this link.", id: item.id });
    res = await call("update", { id: item.id, body: { link: "https://ramp.com/j/1?ref=b" } });
    assert.equal(res.status, 200, "its own link, written differently, is fine");
    assert.equal((await call("remove", { id: other.id })).status, 200);

    res = await call("update", { id: item.id, body: { status: "Interviewing" } });
    assert.equal((await res.json()).item.status, "Interviewing");
    assert.equal((await call("update", { id: item.id, body: {} })).status, 400);
    assert.equal((await call("update", { id: "not-a-uuid", body: { status: "Offer" } })).status, 404);

    assert.equal((await call("remove", { id: item.id })).status, 200);
    assert.equal((await (await call("list")).json()).items.length, 0);
    assert.equal((await call("restore", { id: item.id })).status, 200);
    assert.equal((await (await call("list")).json()).items.length, 1);

    const { events } = await (await call("events")).json();
    assert.deepEqual(events.filter((e) => e.application_id === item.id).map((e) => [e.application_id, e.from_status, e.to_status]),
      [[item.id, null, "Interviewing"]], "a change within a minute of logging folds into the creation");
    const me = user;
    user = { id: B };
    assert.deepEqual((await (await call("events")).json()).events, [], "someone else's history stays hidden");
    user = me;

    res = await call("export");
    assert.equal(res.headers.get("content-type"), "text/csv; charset=utf-8");
    assert.match(res.headers.get("content-disposition"), /^attachment; filename="grind-applications-\d{4}-\d{2}-\d{2}\.csv"$/);
    assert.match(await res.text(), /"Ramp"/);
  });

  test("settings: only known fields, regions and terms are accepted", async () => {
    assert.deepEqual((await (await call("getSettings")).json()).settings.tracks, []);
    let res = await call("saveSettings", { body: { tracks: ["swe", "data"], regions: ["NYC"], terms: ["Summer 2027"], targets: ["Ramp", "ramp inc"] } });
    assert.equal(res.status, 200);
    const saved = (await res.json()).settings;
    assert.deepEqual(saved.targets, ["Ramp"]);
    assert.ok(saved.onboarded_at);
    for (const bad of [
      { tracks: ["medicine"], regions: [], terms: [], targets: [] },
      { tracks: [], regions: ["Atlantis"], terms: [], targets: [] },
      { tracks: [], regions: [], terms: ["soon"], targets: [] },
      { tracks: [], regions: [], terms: [], targets: ["!!!"] },
      { tracks: [], regions: [], terms: [], targets: Array.from({ length: 51 }, (_, i) => `Co ${i}`) },
      { tracks: [], regions: [], terms: [], targets: [], user_id: "user-b" },
    ]) {
      res = await call("saveSettings", { body: bad });
      assert.equal(res.status, 400, JSON.stringify(bad).slice(0, 80));
    }
  });

  test("database failures return a plain 500 without internals", async () => {
    const broken = { ...deps, pool: () => ({ connect: async () => { throw new Error("password authentication failed for user app at 10.0.0.1"); } }) };
    const errors = console.error;
    console.error = () => {};
    try {
      const res = await makeRoute(broken, api.listApplications)(new Request(`${ORIGIN}/api/grind/applications`), {});
      assert.equal(res.status, 500);
      const text = await res.text();
      assert.doesNotMatch(text, /password|10\.0\.0\.1|app/);
    } finally {
      console.error = errors;
    }
  });
});
