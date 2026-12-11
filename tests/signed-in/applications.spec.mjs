// Grind as a signed-in person (not the owner), against the real test database: the header,
// logging and changing an application (and its history), isolation, and signing out. Each test makes its own person, so they run independently.
import { expect, test } from "@playwright/test";
import { closeDb, db, ready, removeUser, signIn, skipReason } from "./session.mjs";

test.skip(!ready, skipReason);

let me;
test.beforeEach(async ({ context }) => {
  me = await signIn(context, { name: "Ada Lovelace" });
});
test.afterEach(async () => {
  if (me) await removeUser(me.id);
});
test.afterAll(closeDb);

test("header: greeting, account menu with a masked email, tabs; no owner-only extras", async ({ page }) => {
  await page.goto("/grind/board?theme=modern-cyan");
  await expect(page.getByText("hi, ada")).toBeVisible();
  const tabs = page.getByRole("navigation", { name: "Grind" });
  await expect(tabs.getByRole("link", { name: "Board" })).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".written-name").filter({ hasText: "Oladele" })).toHaveCount(0);
  await page.getByRole("button", { name: "Account: Ada" }).click();
  await expect(page.getByText(/^e•••@example\.test$/)).toBeVisible();
  await expect(page.getByText(me.email)).toHaveCount(0);
  await expect(page.getByText("owner", { exact: true })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0);
});

test("log an application, change its status, see it in the charts and the history", async ({ page }) => {
  await page.goto("/grind/board?theme=modern-cyan");
  await page.getByRole("heading", { name: "Open roles" }).waitFor();
  // On a slow runner the first keypress can land before the board's shortcuts are wired up,
  // so keep pressing until it navigates. (Production writes "?log=", dev "?log": both open the form.)
  await expect(async () => {
    if (!/\/grind\/applications/.test(page.url())) await page.keyboard.press("n");
    await expect(page).toHaveURL(/\/grind\/applications\?log(=|&|$)/, { timeout: 3000 });
  }).toPass({ timeout: 30_000 });
  const form = page.getByRole("form", { name: "Log an application" });
  await expect(form).toBeVisible({ timeout: 20_000 });
  await form.getByRole("combobox", { name: "Company" }).fill("Acme Robotics");
  await form.getByRole("combobox", { name: "Role" }).fill("Software Engineer Intern");
  await form.getByRole("button", { name: /^Log application/ }).click();
  await expect(page.getByText("Logged Acme Robotics.")).toBeVisible({ timeout: 15_000 });

  const row = page.locator("[data-app]").filter({ hasText: "Acme Robotics" });
  await expect(row).toBeVisible();
  // the charts load as their own chunk
  await expect(page.getByRole("img", { name: /Applied 1/ })).toBeVisible({ timeout: 20_000 });

  // the history trigger: creation, then the change (aged past the one-minute undo window first)
  await db().query(`update application_events set at = at - interval '2 minutes' where user_id = $1`, [me.id]);
  await row.getByRole("button", { name: /Applied/ }).click();
  await page.getByRole("option", { name: "Interviewing" }).click();
  await expect(page.getByText("Acme Robotics moved to Interviewing.")).toBeVisible();
  await expect.poll(async () => (await db().query(
    `select from_status, to_status from application_events where user_id = $1 order by at`, [me.id])).rows,
  ).toEqual([{ from_status: null, to_status: "Applied" }, { from_status: "Applied", to_status: "Interviewing" }]);
});

test("someone else's applications never show up", async ({ page, browser }) => {
  const other = await browser.newContext();
  const them = await signIn(other, { name: "Grace Hopper" });
  try {
    await db().query(`insert into applications (user_id, company, status) values ($1, 'Secret Startup', 'Offer')`, [them.id]);
    await page.goto("/grind/applications?theme=modern-cyan");
    await expect(page.getByText("Nothing logged yet.", { exact: false })).toBeVisible();
    await expect(page.getByText("Secret Startup")).toHaveCount(0);
    const events = await page.request.get("/api/grind/applications/events");
    expect((await events.json()).events).toEqual([]);
  } finally {
    await removeUser(them.id);
    await other.close();
  }
});

test("signed in, /grind skips the home page and opens the board (filters kept)", async ({ page }) => {
  await page.goto("/grind?theme=modern-cyan");
  await expect(page).toHaveURL(/\/grind\/board\?theme=modern-cyan$/);
  await page.goto("/grind?track=pm");
  await expect(page).toHaveURL(/\/grind\/board\?track=pm$/);
});

test("signing out returns to the Grind home page", async ({ page }) => {
  await page.goto("/grind/applications?theme=modern-cyan");
  await page.getByRole("button", { name: "Account: Ada" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/grind(\?|$)/);
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
  await page.goto("/grind/applications");
  await expect(page).toHaveURL(/\/grind\/login\?next=%2Fgrind%2Fapplications/);
});

test("delete my account: typed confirmation, then everything is gone and you're signed out", async ({ page }) => {
  await db().query(`insert into applications (user_id, company, status) values ($1, 'Acme', 'Applied'), ($1, 'Globex', 'Offer')`, [me.id]);
  await page.goto("/grind/applications?theme=modern-cyan");
  await page.getByRole("button", { name: "Account: Ada" }).click();
  // The account menu's link (the footer has one too).
  await expect(page.getByRole("link", { name: "Privacy" }).first()).toHaveAttribute("href", "/grind/privacy");
  await page.getByRole("button", { name: "Delete my account…" }).click();

  const dlg = page.getByRole("dialog", { name: "Delete your Grind account?" });
  await expect(dlg).toBeVisible();
  await expect(dlg.getByText(/your 2 applications/)).toBeVisible();
  const del = dlg.getByRole("button", { name: "Delete my account" });
  await expect(del).toBeDisabled();
  await dlg.getByRole("textbox").fill("delet");
  await expect(del).toBeDisabled();
  // Cancel really cancels
  await dlg.getByRole("button", { name: "Cancel" }).click();
  await expect(dlg).toBeHidden();
  expect((await db().query(`select count(*)::int as n from "user" where id = $1`, [me.id])).rows[0].n).toBe(1);

  await page.getByRole("button", { name: "Account: Ada" }).click();
  await page.getByRole("button", { name: "Delete my account…" }).click();
  await dlg.getByRole("textbox").fill("delete");
  await dlg.getByRole("button", { name: "Delete my account" }).click();

  await page.waitForURL(/\/grind\?deleted=1$/);
  await expect(page.getByText("Your Grind account and everything in it has been deleted.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Account:/ })).toHaveCount(0);
  const { rows: [left] } = await db().query(
    `select (select count(*) from "user" where id = $1)::int as u, (select count(*) from "session" where "userId" = $1)::int as s,
            (select count(*) from applications where user_id = $1)::int as apps`, [me.id]);
  expect(left).toEqual({ u: 0, s: 0, apps: 0 });
  expect((await page.request.get("/api/grind/applications")).status()).toBe(401);
  me = null; // already gone: nothing for afterEach to remove
});

test("the activity heatmap lives in Overview, and clicking a day lists what you applied to that day", async ({ page }) => {
  await db().query(
    `insert into applications (user_id, company, status, date_applied) values
       ($1, 'Acme', 'Applied', current_date - 3), ($1, 'Globex', 'Interviewing', current_date - 3), ($1, 'Initech', 'Applied', current_date)`,
    [me.id],
  );
  await page.goto("/grind/applications?theme=modern-cyan");
  const panel = page.locator("#ins-panel");
  await expect(page.getByRole("heading", { name: "Activity · last 12 months" })).toHaveCount(1);
  await expect(panel.getByRole("heading", { name: "Activity · last 12 months" })).toBeVisible();

  const day = panel.getByRole("button", { name: /^2 applications on / });
  await day.click();
  await expect(day).toHaveAttribute("aria-pressed", "true");
  const list = panel.getByRole("heading", { name: / · 2 applied$/ });
  await expect(list).toBeVisible();
  await expect(panel.getByRole("button", { name: /Acme/ })).toBeVisible();
  await expect(panel.getByRole("button", { name: /Globex/ })).toBeVisible();
  await expect(panel.getByRole("button", { name: /Initech/ })).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
  await expect(day).toHaveAttribute("aria-pressed", "false");
});

test("first visit asks for tracks; saving them makes the board open on For you, and the menu reopens it", async ({ page }) => {
  await page.goto("/grind/board?theme=modern-cyan");
  const card = page.locator("[data-track-picker]");
  await expect(card.getByRole("heading", { name: "What are you looking for?" })).toBeVisible();
  const save = card.getByRole("button", { name: "Pick at least one" });
  await expect(save).toBeDisabled();
  await card.getByRole("button", { name: "Data & AI" }).click();
  await card.getByRole("button", { name: "Quant" }).click();
  await card.getByRole("button", { name: "Show me these 2" }).click();
  await expect(card).toHaveCount(0);

  const track = page.getByRole("radiogroup", { name: "Track" });
  await expect(track.locator('[data-value="foryou"]')).toHaveAttribute("aria-checked", "true");
  await expect(page).not.toHaveURL(/track=/);
  const { rows: [s] } = await db().query("select tracks, onboarded_at from user_settings where user_id = $1", [me.id]);
  expect([...s.tracks].sort()).toEqual(["data", "quant"]);
  expect(s.onboarded_at).not.toBeNull();

  await page.reload();
  await expect(track.locator('[data-value="foryou"]')).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("[data-track-picker]")).toHaveCount(0);
  await track.locator('[data-value="all"]').click();
  await expect(page).toHaveURL(/track=all/);

  await page.getByRole("button", { name: "Account: Ada" }).click();
  await page.getByRole("link", { name: "Your tracks" }).click();
  await expect(card.getByRole("button", { name: "Data & AI" })).toHaveAttribute("aria-pressed", "true");
  await expect(card.getByRole("button", { name: "Software" })).toHaveAttribute("aria-pressed", "false");
  await card.getByRole("button", { name: "Cancel" }).click();
  await expect(card).toHaveCount(0);
});

test("'Not now' answers the question for good and leaves the board on All", async ({ page }) => {
  await page.goto("/grind/board?theme=paper");
  const card = page.locator("[data-track-picker]");
  await card.getByRole("button", { name: "Not now" }).click();
  await expect(card).toHaveCount(0);
  const track = page.getByRole("radiogroup", { name: "Track" });
  await expect(track.locator('[data-value="all"]')).toHaveAttribute("aria-checked", "true");
  await expect(track.locator('[data-value="foryou"]')).toHaveCount(0);
  await page.reload();
  await expect(page.locator("[data-track-picker]")).toHaveCount(0);
  const { rows: [s] } = await db().query("select tracks, onboarded_at from user_settings where user_id = $1", [me.id]);
  expect(s.tracks).toEqual([]);
  expect(s.onboarded_at).not.toBeNull();
});
