// /grind for someone who isn't signed in: the pitch, the live board reel, and two ways in.
// (Signed-in people skip it: tests/signed-in/applications.spec.mjs.)
import { test, expect } from "@playwright/test";
import { ruleMisses } from "./rules.mjs";

test("the home page explains Grind and leads to the board", async ({ page }) => {
  const blocked = [];
  page.on("console", (m) => /Content Security Policy/.test(m.text()) && blocked.push(m.text().slice(0, 120)));
  await page.goto("/grind?theme=modern-cyan");
  await expect(page.getByRole("heading", { level: 1, name: "Built by a student, for students." })).toBeVisible();
  // the test server runs accounts in beta: sign-up is the beta, and says it's invite-only
  await expect(page.getByRole("link", { name: "Join the beta" })).toHaveAttribute("href", "/grind/login?next=%2Fgrind%2Fboard");
  await expect(page.getByRole("heading", { name: "How it works" })).toBeVisible();
  const footer = page.locator("footer").last();
  await expect(footer.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/grind/privacy");
  await expect(footer.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/grind/terms");
  await page.waitForLoadState("networkidle");
  expect(blocked).toEqual([]);

  const browse = page.getByRole("link", { name: /^Browse [\d,]* ?open roles$/ });
  await expect(browse).toHaveAttribute("href", "/grind/board");
  await browse.click();
  await expect(page).toHaveURL(/\/grind\/board(\?|$)/);
  await expect(page.getByRole("heading", { name: "Open roles" })).toBeVisible();
});

test("the board reel moves, and stays still under reduced motion", async ({ page }) => {
  await page.goto("/grind?theme=modern-cyan");
  const track = page.locator(".board-reel-track");
  test.skip((await track.count()) === 0, "no feed in this environment, so no reel");
  await expect(track).toHaveCSS("animation-name", "board-reel");
  // decorative: hidden from screen readers, and the real roles are one click away
  await expect(page.locator(".board-reel")).toHaveAttribute("aria-hidden", "true");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(track).toHaveCSS("animation-name", "none");
});

test("paper: the home page's text sits on the ruled lines", async ({ page }) => {
  await page.goto("/grind?theme=paper-cream");
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(async () => (await ruleMisses(page, ".paper-page")).filter((r) => r.off > 1.5), { timeout: 8000 }).toEqual([]);
});

test("a deleted account's goodbye shows on the home page", async ({ page }) => {
  await page.goto("/grind?deleted=1&theme=modern-cyan");
  await expect(page).toHaveURL(/\/grind\?deleted=1/);
  await expect(page.getByRole("status")).toHaveText("Your Grind account and everything in it has been deleted.");
});

test("hovering 'student' brings out the grad-cap figure without moving the headline", async ({ page }, info) => {
  test.skip(info.project.name !== "smoke-desktop", "hover is a desktop gesture (phones get it on tap)");
  await page.goto("/grind?theme=modern-cyan");
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toHaveAccessibleName("Built by a student, for students.");
  await page.waitForTimeout(1500);
  const before = await h1.boundingBox();
  await page.locator(".cap-word").hover();
  await expect(page.locator(".cap-word")).toHaveAttribute("data-run", "true");
  await expect(page.locator(".cap-slot")).toBeVisible();
  await expect(page.locator(".cap-slot")).toHaveAttribute("aria-hidden", "true");
  expect(await h1.boundingBox()).toEqual(before);
  await expect(h1).toHaveAccessibleName("Built by a student, for students.");
});

test("under reduced motion the figure never appears", async ({ page }, info) => {
  test.skip(info.project.name !== "smoke-desktop", "hover is a desktop gesture");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/grind?theme=paper-cream");
  await page.locator(".cap-word").hover();
  await page.waitForTimeout(500);
  await expect(page.locator(".cap-slot")).toHaveCount(0);
});

test("the How it works cards lift on hover", async ({ page }, info) => {
  test.skip(info.project.name !== "smoke-desktop", "hover is a desktop gesture");
  await page.goto("/grind?theme=modern-cyan");
  const card = page.locator(".step-card").first();
  await card.scrollIntoViewIfNeeded();
  await expect(card).toHaveCSS("transform", "none");
  await card.hover();
  await expect(card).not.toHaveCSS("transform", "none");
});
