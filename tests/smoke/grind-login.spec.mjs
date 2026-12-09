import { test, expect } from "@playwright/test";
import { ruleMisses } from "./rules.mjs";

const TOLERANCE = 1.5;
const offLine = async (page, root) => (await ruleMisses(page, root)).filter((r) => r.off > TOLERANCE);

test("sign-in: in paper every line of text sits on the card's ruled lines", async ({ page }) => {
  await page.goto("/grind/login?theme=paper-cream&error=INVALID_TOKEN");
  const card = page.locator("section.paper-card");
  await expect(card.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(() => offLine(page, "section.paper-card"), { timeout: 8000 }).toEqual([]);
  expect((await ruleMisses(page, "section.paper-card")).length).toBeGreaterThan(5);

  // The card is server-rendered, so on a slow runner a click can land before React wires the button
  // up and is simply lost. Opening the email form is idempotent: click until it shows.
  const email = card.getByRole("textbox", { name: "Email address" });
  await expect(async () => {
    if (!(await email.isVisible())) await card.getByRole("button", { name: "Email me a sign-in link" }).click({ timeout: 2000 });
    await expect(email).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15000 });
  await expect.poll(() => offLine(page, "section.paper-card"), { timeout: 8000 }).toEqual([]);

  await expect.poll(() => offLine(page, ".paper-page"), { timeout: 8000 }).toEqual([]);
});

test("sign-in: terminal is a centered window and nothing is snapped", async ({ page }) => {
  await page.goto("/grind/login?theme=modern-cyan");
  const card = page.locator("section.paper-card");
  await expect(card.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  const { left, right } = await card.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const p = el.closest(".paper-page").getBoundingClientRect();
    return { left: r.left - p.left, right: p.right - r.right };
  });
  expect(Math.abs(left - right)).toBeLessThan(40);
  expect(await page.locator("[data-snapped]").count()).toBe(0);
});
