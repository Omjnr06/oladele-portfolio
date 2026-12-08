// Grind as a signed-in person (not the owner), against the real test database: the header,
// isolation, and signing out. Each test makes its own person, so they run independently.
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
  await page.goto("/grind?theme=modern-cyan");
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

test("signing out returns to the public board", async ({ page }) => {
  await page.goto("/grind/applications?theme=modern-cyan");
  await page.getByRole("button", { name: "Account: Ada" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/grind(\?|$)/);
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
  await page.goto("/grind/applications");
  await expect(page).toHaveURL(/\/grind\/login\?next=%2Fgrind%2Fapplications/);
});
