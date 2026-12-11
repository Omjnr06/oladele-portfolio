import { test, expect } from "@playwright/test";

test("filters in the URL are applied, and old /grind?filter links land on the board", async ({ page }) => {
  await page.goto("/grind?track=pm&q=google");
  await expect(page).toHaveURL(/\/grind\/board\?track=pm&q=google$/);
  const track = page.getByRole("radiogroup", { name: "Track" });
  await expect(track.locator('[data-value="pm"]')).toHaveAttribute("aria-checked", "true");
  await expect(page.getByPlaceholder("Company, role or city")).toHaveValue("google");
});

test("slash focuses the search", async ({ page }, info) => {
  test.skip(info.project.name !== "smoke-desktop", "keyboard shortcut is a desktop feature");
  await page.goto("/grind/board");
  await page.waitForTimeout(800);
  await page.keyboard.press("/");
  await expect(page.getByPlaceholder("Company, role or city")).toBeFocused();
});

test("changing a filter updates the URL", async ({ page }) => {
  await page.goto("/grind/board");
  await page.getByRole("radiogroup", { name: "Track" }).locator('[data-value="swe"]').click();
  await expect(page).toHaveURL(/track=swe/);
});

test("the track filter has every live track; ?track=quant picks Quant and signed-out people get no For you", async ({ page }) => {
  await page.goto("/grind/board?track=quant&theme=modern-cyan");
  const track = page.getByRole("radiogroup", { name: "Track" });
  const values = await track.getByRole("radio").evaluateAll((els) => els.map((e) => e.dataset.value));
  expect(values).toEqual(["all", "swe", "pm", "data", "quant", "hardware"]);
  await expect(track.locator('[data-value="quant"]')).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("[data-track-picker]")).toHaveCount(0);

  await page.goto("/grind/board?track=foryou");
  await expect(track.locator('[data-value="all"]')).toHaveAttribute("aria-checked", "true");
  await expect(page).not.toHaveURL(/track=/);
});

test("on a phone the track filter scrolls inside its row instead of widening the page", async ({ page }, info) => {
  test.skip(info.project.name !== "smoke-phone", "phone layout");
  await page.goto("/grind/board?theme=modern-cyan");
  await expect(page.getByRole("radiogroup", { name: "Track" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
