import { test, expect } from "@playwright/test";
import { caseStudies } from "../../src/content/caseStudies/index.js";
import { noSpotify } from "./helpers.mjs";

const desktopOnly = (info) => test.skip(info.project.name !== "smoke-desktop", "windows is desktop only");
const rscCounter = (page) => {
  const c = { n: 0 };
  page.on("request", (r) => {
    const h = r.headers();
    if ((h["rsc"] || r.url().includes("_rsc=")) && !h["next-router-prefetch"]) c.n++;
  });
  return c;
};
const win = (page, title) => page.locator(`.win[aria-label="${title}"]`);

test("phones fall back to paper even with the flag", async ({ page }, info) => {
  test.skip(info.project.name !== "smoke-phone", "phone only");
  await page.goto("/?preview=windows&theme=windows-aero");
  expect(await page.evaluate(() => document.documentElement.dataset.pack)).toBe("paper");
  await expect(page.locator(".win-taskbar")).toHaveCount(0);
});

test("the landing page opens inside its own window on the desktop", async ({ page }, info) => {
  desktopOnly(info);
  await page.goto("/resume?preview=windows&theme=windows-aero");
  await expect(page.locator("html")).toHaveAttribute("data-win-ready", "");
  await expect(win(page, "Resume")).toHaveAttribute("data-focused", "");
  await expect(win(page, "Resume").getByRole("heading", { name: "Project Manager" }).first()).toBeVisible();
  await expect(page.locator(".win-icon")).toHaveCount(10);
  await expect(page.getByRole("navigation", { name: "Taskbar" }).getByRole("button", { name: "Resume" })).toBeVisible();
});

test("opening, back and forward move between windows with no server requests", async ({ page }, info) => {
  desktopOnly(info);
  await page.goto("/?preview=windows&theme=windows-aero");
  await expect(page.locator("html")).toHaveAttribute("data-win-ready", "");
  await page.waitForLoadState("networkidle");
  const rsc = rscCounter(page);
  await page.locator(".win-icon", { hasText: "Grind" }).dblclick();
  await expect(page).toHaveURL(/\/grind\/board$/);
  await expect(win(page, "Grind")).toHaveAttribute("data-focused", "");
  await page.goBack();
  await expect(page).toHaveURL(/\/\?preview=windows|\/$/);
  await expect(win(page, "About Oladele")).toHaveAttribute("data-focused", "");
  await page.goForward();
  await expect(win(page, "Grind")).toHaveAttribute("data-focused", "");
  await win(page, "Grind").getByRole("button", { name: "Minimize Grind" }).click();
  await expect(win(page, "Grind")).toHaveAttribute("data-min", "");
  await page.getByRole("navigation", { name: "Taskbar" }).getByRole("button", { name: "Grind" }).click();
  await expect(win(page, "Grind")).not.toHaveAttribute("data-min", "");
  expect(rsc.n).toBe(0);
});

test("the lab is hidden from visitors", async ({ request }) => {
  expect((await request.get("/lab")).status()).toBe(404);
});

test("shut down hands back the paper page for the current address", async ({ page }, info) => {
  desktopOnly(info);
  await page.goto("/?preview=windows&theme=windows-aero");
  await expect(page.locator("html")).toHaveAttribute("data-win-ready", "");
  await page.locator(".win-icon", { hasText: "Grind" }).dblclick();
  await expect(page).toHaveURL(/\/grind\/board$/);
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("dialog", { name: "Start menu" }).getByRole("button", { name: "Shut down", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Open roles" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.dataset.pack)).toBe("paper");
  await expect(page.locator(".win-taskbar")).toHaveCount(0);
});

test("shut down keeps its screen up until the modern page loads", async ({ page }, info) => {
  desktopOnly(info);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "webdriver", { get: () => false });
    new MutationObserver(() => {
      if (document.querySelector(".wb--leave") && document.documentElement.dataset.pack !== "windows") sessionStorage.setItem("flash", "1");
    }).observe(document, { attributes: true, childList: true, subtree: true });
  });
  await page.goto("/resume?theme=windows-aero");
  await expect(page.locator("html")).toHaveAttribute("data-win-ready", "", { timeout: 15000 });
  await expect(page.locator(".wb")).toHaveCount(0, { timeout: 10000 });
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("dialog", { name: "Start menu" }).getByRole("button", { name: "Shut down", exact: true }).click();
  await expect(page.locator(".win-taskbar")).toHaveCount(0, { timeout: 10000 });
  await expect(page.getByRole("heading", { name: "Project Manager" }).first()).toBeVisible();
  expect(await page.evaluate(() => [document.documentElement.dataset.pack, sessionStorage.getItem("flash"), document.documentElement.hasAttribute("data-boot")])).toEqual(["paper", null, false]);
});

test("restart goes back to the version menu and boots windows by default", async ({ page }, info) => {
  desktopOnly(info);
  await page.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
  await page.goto("/resume?theme=windows-aero");
  await expect(page.locator("html")).toHaveAttribute("data-win-ready", "", { timeout: 15000 });
  await expect(page.locator(".wb")).toHaveCount(0, { timeout: 10000 });
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("button", { name: "More shut down options" }).click();
  await page.getByRole("menuitem", { name: /Restart/ }).click();
  const menu = page.getByRole("group", { name: "Choose a version" });
  await expect(menu.getByText(/booting windows in \d/)).toBeVisible({ timeout: 10000 });
  await expect(page).toHaveURL(/localhost:\d+\/$/);
  await expect(menu.getByRole("button", { name: /windows/ })).toHaveAttribute("data-active");
  await expect(page.locator(".wb:not(.wb--leave)")).toHaveCount(1, { timeout: 12000 });
  expect(await page.evaluate(() => document.documentElement.dataset.pack)).toBe("windows");
  await expect(page.locator(".win-taskbar")).toBeVisible({ timeout: 10000 });
});

test("restart menu can switch to paper instead", async ({ page }, info) => {
  desktopOnly(info);
  await page.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
  await page.goto("/resume?theme=windows-aero");
  await expect(page.locator("html")).toHaveAttribute("data-win-ready", "", { timeout: 15000 });
  await expect(page.locator(".wb")).toHaveCount(0, { timeout: 10000 });
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("button", { name: "More shut down options" }).click();
  await page.getByRole("menuitem", { name: /Restart/ }).click();
  await expect(page.getByRole("group", { name: "Choose a version" }).getByText(/booting windows in \d/)).toBeVisible({ timeout: 10000 });
  await page.keyboard.press("1");
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("omj-prefs")).pack)).toBe("paper");
  await expect(page.locator(".boot:not([data-auto])")).toHaveCount(0, { timeout: 8000 });
  expect(await page.evaluate(() => document.documentElement.dataset.pack)).toBe("paper");
  await expect(page.locator(".win-taskbar")).toHaveCount(0);
});

const ready = async (page, path = "/") => {
  await page.goto(`${path}${path.includes("?") ? "&" : "?"}preview=windows&theme=windows-aero`);
  await expect(page.locator("html")).toHaveAttribute("data-win-ready", "");
};

test("start menu: headshot, pinned apps, all programs and search", async ({ page }, info) => {
  desktopOnly(info);
  await ready(page, "/resume");
  await page.getByRole("button", { name: "Start" }).click();
  const menu = page.getByRole("dialog", { name: "Start menu" });
  await expect(menu.getByRole("img", { name: /Oladele/ })).toBeVisible();
  await expect(menu.getByRole("searchbox", { name: "Search programs and files" })).toBeFocused();
  await menu.getByRole("button", { name: "All Programs" }).click();
  await expect(menu.getByRole("button", { name: "The Vault" })).toBeVisible();
  await menu.getByRole("button", { name: "The Vault" }).click();
  await expect(menu).toHaveCount(0);
  await expect(page).toHaveURL(/\/projects\/vault$/);
  await expect(page.locator(".win[data-focused]")).toHaveAttribute("aria-label", "The Vault");
  await page.getByRole("button", { name: "Start" }).click();
  await menu.getByRole("searchbox").fill("grind");
  await expect(menu).toHaveCount(0);
  await expect(page.getByRole("combobox", { name: "Search the site" })).toHaveValue("grind");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Start" }).click();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Start" })).toBeFocused();
});

test("switch user goes to terminal", async ({ page }, info) => {
  desktopOnly(info);
  await ready(page, "/resume");
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("button", { name: "More shut down options" }).click();
  await page.getByRole("menuitem", { name: /Switch user/ }).click();
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.pack).catch(() => null)).toBe("modern");
  await expect(page.locator(".win-taskbar")).toHaveCount(0);
});

test("desktop view sizes, sort, pinned taskbar and hidden tray icons", async ({ page }, info) => {
  desktopOnly(info);
  await ready(page, "/resume");
  await page.getByRole("button", { name: "Show desktop" }).click();
  await page.mouse.click(900, 300, { button: "right" });
  await page.getByRole("menuitem", { name: "View" }).hover();
  const view = page.getByRole("menu", { name: "View" });
  await expect(view.getByRole("menuitemradio", { name: "Medium icons" })).toHaveAttribute("aria-checked", "true");
  await view.getByRole("menuitemradio", { name: "Large icons" }).click();
  await expect(page.locator(".win-desktop")).toHaveAttribute("data-size", "lg");
  await page.reload();
  await expect(page.locator(".win-desktop")).toHaveAttribute("data-size", "lg");
  await page.getByRole("button", { name: "Show desktop" }).click();
  await page.mouse.click(900, 300, { button: "right" });
  await page.getByRole("menuitem", { name: "Sort by" }).press("ArrowRight");
  await expect(page.getByRole("menu", { name: "Sort by" }).getByRole("menuitem", { name: "Name" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator(".win-icon", { hasText: "About Oladele" })).toHaveAttribute("style", /translate\(0px, 0px\)/);
  const bar = page.getByRole("navigation", { name: "Taskbar" });
  const snake = page.locator('[data-task="snake"]');
  await expect(snake).toHaveCount(0);
  await expect(bar.getByRole("button", { name: "Gallery" })).not.toHaveAttribute("data-running", "");
  await bar.getByRole("button", { name: "Gallery" }).click();
  await expect(page.locator(".win[data-focused]")).toHaveAttribute("aria-label", "Gallery");
  await expect(bar.getByRole("button", { name: "Gallery" })).toHaveAttribute("aria-pressed", "true");
  await bar.getByRole("button", { name: "Show hidden icons" }).click();
  await page.getByRole("group", { name: "Hidden icons" }).getByRole("button", { name: "Task Manager" }).click();
  await expect(page.locator(".win[data-focused]")).toHaveAttribute("aria-label", "Task Manager");
  await expect(page.locator('[data-task="taskmgr"]')).toHaveAttribute("data-running", "");
});

// Real mouse gestures against real timings (a shake is 4 direction changes inside 800ms), so a
// heavily loaded runner can miss one. Retried on its own; a retry still shows up as "flaky".
test.describe(() => {
  test.describe.configure({ retries: 2 });

test("aero snap docks a window to the edges and shake clears the others", async ({ page }, info) => {
  desktopOnly(info);
  await ready(page, "/resume");
  const resume = win(page, "Resume");
  const bar = resume.locator(".win-bar");
  // Press on the title bar once the window has stopped moving (a restore slides it back): on a busy
  // runner a position read mid-slide puts the press beside the bar. Then check a drag really started.
  const html = page.locator("html");
  const grab = async () => {
    await expect(html).not.toHaveAttribute("data-win-anim", "");
    let b = await bar.boundingBox();
    await expect(async () => {
      const prev = b;
      await page.waitForTimeout(60);
      b = await bar.boundingBox();
      expect(b).toEqual(prev);
    }).toPass();
    await page.mouse.move(b.x + 120, b.y + 12);
    await page.mouse.down();
    await expect(html).toHaveAttribute("data-win-drag", "");
  };
  await grab();
  await page.mouse.move(400, 200, { steps: 4 });
  await page.mouse.move(1, 300, { steps: 6 });
  await expect(page.locator(".win-snap")).toBeVisible();
  await page.mouse.up();
  await expect(page.locator(".win-snap")).toHaveCount(0);
  await expect(resume).toHaveAttribute("data-snap", "");
  expect(Math.round((await resume.boundingBox()).width)).toBe(683);
  await grab();
  await page.mouse.move(600, 200, { steps: 6 });
  await page.mouse.move(600, 0, { steps: 6 });
  // Let the maximise preview register before letting go, as the left-edge drag above does.
  await expect(page.locator(".win-snap")).toBeVisible();
  await page.mouse.up();
  await expect(resume).toHaveAttribute("data-max", "");
  await expect(resume).not.toHaveAttribute("data-snap", "");
  await resume.getByRole("button", { name: "Restore Resume" }).click();
  await expect(resume).not.toHaveAttribute("data-max", "");
  await page.getByRole("navigation", { name: "Taskbar" }).getByRole("button", { name: "Gallery" }).click();
  await expect(win(page, "Gallery")).toHaveAttribute("data-focused", "");
  // Gallery is in front now and can cover Resume's title bar: bring Resume forward before grabbing it.
  await page.getByRole("navigation", { name: "Taskbar" }).getByRole("button", { name: "Resume" }).click();
  await expect(resume).toHaveAttribute("data-focused", "");
  await grab();
  // A shake is 4 direction changes inside 800ms. A busy CI runner can stretch six quick moves past
  // that, so keep shaking (mouse still held) until it counts; a real slow drag never minimises.
  await expect(async () => {
    for (const x of [300, 500, 300, 500, 300, 500]) await page.mouse.move(x, 200, { steps: 2 });
    await expect(win(page, "Gallery")).toHaveAttribute("data-min", "", { timeout: 500 });
  }).toPass({ timeout: 15000 });
  await page.mouse.up();
  await expect(win(page, "Gallery")).toHaveAttribute("data-min", "");
  await expect(resume).not.toHaveAttribute("data-min", "");
});
});

test("taskbar previews, peek and jump lists", async ({ page }, info) => {
  desktopOnly(info);
  await ready(page, "/resume");
  const bar = page.getByRole("navigation", { name: "Taskbar" });
  await bar.getByRole("button", { name: "Gallery" }).click();
  await bar.getByRole("button", { name: "Resume" }).hover();
  const shot = page.getByRole("button", { name: "Switch to Resume" });
  await expect(shot).toBeVisible();
  await expect(page.locator(".tt-stage > *")).toHaveCount(1);
  await shot.hover();
  await expect(page.locator("html")).toHaveAttribute("data-win-peek", "");
  await expect(win(page, "Resume")).toHaveAttribute("data-peeked", "");
  await shot.click();
  await expect(page.locator(".win[data-focused]")).toHaveAttribute("aria-label", "Resume");
  await expect(page.locator("html")).not.toHaveAttribute("data-win-peek", "");
  await bar.getByRole("button", { name: "Resume" }).click({ button: "right" });
  const jump = page.getByRole("menu", { name: "Resume jump list" });
  await expect(jump.getByRole("menuitem", { name: "Open resume PDF" })).toBeVisible();
  await jump.getByRole("menuitem", { name: "Close window" }).click();
  await expect(win(page, "Resume")).toHaveCount(0);
  await bar.getByRole("button", { name: "Music" }).click({ button: "right" });
  await page.getByRole("menu", { name: "Music jump list" }).getByRole("menuitem", { name: "Unpin this program from taskbar" }).click();
  await expect(page.locator('[data-task="music"]')).toHaveCount(0);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-win-ready", "");
  await expect(page.locator('[data-task="music"]')).toHaveCount(0);
  await expect(page.locator('[data-task="gallery"]')).toHaveCount(1);
});

test("desktop right-click menu and drag-to-select", async ({ page }, info) => {
  desktopOnly(info);
  await ready(page, "/resume");
  await page.getByRole("button", { name: "Show desktop" }).click();
  await page.mouse.click(900, 300, { button: "right" });
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitem")).toHaveText(["View", "Sort by", "Refresh", "Personalize", "About Oladele"]);
  await menu.getByRole("menuitem", { name: "Personalize" }).click();
  await expect(page.locator(".win[data-focused]")).toHaveAttribute("aria-label", "Personalize");
  await page.getByRole("button", { name: "Show desktop" }).click();
  await page.mouse.move(4, 4);
  await page.mouse.down();
  await page.mouse.move(60, 190, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator(".win-icon[data-selected]")).toHaveCount(2);
});

test("first windows visit plays the OMJ OS boot once per session", async ({ page }, info) => {
  desktopOnly(info);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "webdriver", { get: () => false });
    new MutationObserver(() => {
      if (document.querySelector(".wb .wb-caption")) window.__booted = document.querySelector(".wb .wb-caption").textContent;
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto("/?preview=windows&theme=windows-aero");
  await expect.poll(() => page.evaluate(() => window.__booted ?? null)).toBe("Starting OMJ OS");
  await expect(page.locator(".wb")).toHaveCount(0, { timeout: 8000 });
  await expect(page.locator("html")).not.toHaveAttribute("data-win-boot", "");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-win-ready", "");
  await page.waitForTimeout(400);
  await expect(page.locator(".wb")).toHaveCount(0);
});

test("sound toggle in the tray saves the preference", async ({ page }, info) => {
  desktopOnly(info);
  await ready(page, "/resume");
  await page.getByRole("button", { name: "Mute sounds" }).click();
  await expect(page.getByRole("button", { name: "Turn sounds on" })).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("omj-prefs")).sound)).toBe(false);
});

test("pages with a native app open as that app, not the web page", async ({ page }, info) => {
  desktopOnly(info);
  await ready(page, "/resume");
  const resume = win(page, "Resume");
  await expect(resume.getByRole("navigation", { name: "Resume sections" })).toBeVisible();
  await expect(resume.getByRole("link", { name: "Open PDF" })).toHaveAttribute("target", "_blank");
  await expect(page.locator("#win-page")).toBeHidden();
});

test("projects explorer opens case studies as their own windows", async ({ page }, info) => {
  desktopOnly(info);
  await ready(page, "/?app=projects");
  const explorer = win(page, "Projects");
  await explorer.getByRole("button", { name: "Case studies" }).click();
  const files = explorer.getByRole("option");
  await expect(files).toHaveCount(caseStudies.length);
  await files.filter({ hasText: "The Vault" }).dblclick();
  await expect(page).toHaveURL(/\/projects\/vault$/);
  const study = win(page, "The Vault");
  await expect(study).toHaveAttribute("data-focused", "");
  await study.getByRole("tab", { name: "Design" }).click();
  await expect(study.getByRole("tab", { name: "Design" })).toHaveAttribute("aria-selected", "true");
});

test("gallery steps through photos and contact composes a reply", async ({ page }, info) => {
  desktopOnly(info);
  await ready(page, "/?app=gallery");
  const viewer = win(page, "Gallery");
  await expect(viewer.getByText(/^1 of \d+$/)).toBeVisible();
  await viewer.getByRole("button", { name: "Next photo" }).click();
  await expect(viewer.getByText(/^2 of \d+$/)).toBeVisible();
  await page.locator(".win-icon", { hasText: "Contact" }).dblclick();
  const mail = win(page, "Contact");
  await expect(mail.getByRole("heading", { name: "Thanks for stopping by" })).toBeVisible();
  await mail.getByRole("button", { name: "Reply" }).click();
  await expect(mail.getByRole("textbox", { name: "Subject" })).toBeVisible();
  await expect(mail.getByRole("button", { name: "Send" })).toBeVisible();
});

test("personalize lists every pack and can leave windows", async ({ page }, info) => {
  desktopOnly(info);
  await ready(page, "/?app=personalize");
  const panel = win(page, "Personalize");
  await expect(panel.getByRole("button", { name: "Aero" })).toHaveAttribute("aria-pressed", "true");
  await panel.getByRole("button", { name: "Kraft" }).click();
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.pack).catch(() => null)).toBe("paper");
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe("kraft");
});

test("double-clicking a project without a case study opens its live site", async ({ page, context }, info) => {
  desktopOnly(info);
  await ready(page, "/?app=projects");
  const explorer = win(page, "Projects");
  await expect(explorer.locator(".wa-file-badge")).toHaveCount(0);
  const popup = context.waitForEvent("page");
  await explorer.getByRole("option").filter({ hasText: "Distributed URL Shortener" }).dblclick();
  expect((await popup).url()).toContain("mlh-meta-production-engineering-hack");
});

test("double-clicking Grind opens its case study", async ({ page }, info) => {
  desktopOnly(info);
  await ready(page, "/?app=projects");
  const explorer = win(page, "Projects");
  await explorer.getByRole("option").filter({ hasText: "Grind: Internship Board and Tracker" }).dblclick();
  const study = page.locator(".win[data-focused]");
  await expect(study).toHaveAttribute("aria-label", "Grind");
  await expect(study.getByRole("heading", { name: "Grind", level: 1 })).toBeVisible();
});

test("readme opens in notepad and its link runs recruiter.exe", async ({ page }, info) => {
  desktopOnly(info);
  await ready(page, "/resume");
  await page.getByRole("button", { name: "Show desktop" }).click();
  await page.locator(".win-icon", { hasText: "readme.txt" }).dblclick();
  const pad = win(page, "readme.txt - Notepad");
  await expect(pad.getByText(/all my friends call me Junior/)).toBeVisible();
  await expect(pad.getByText("Oladele (Junior)")).toBeVisible();
  await pad.getByRole("menuitem", { name: "Format" }).click();
  await expect(pad.getByRole("menuitemcheckbox", { name: "Word Wrap" })).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  await pad.getByRole("button", { name: "recruiter.exe" }).click();
  await expect(page).toHaveURL(/\?app=recruiter/);
  await expect(page.locator(".win[data-focused]")).toHaveAttribute("aria-label", "recruiter.exe");
});

test("recruiter.exe shows the resume, contact and the three highlighted projects", async ({ page }, info) => {
  desktopOnly(info);
  await ready(page, "/?app=recruiter");
  const rx = win(page, "recruiter.exe");
  await expect(rx.getByRole("heading", { name: "Oladele Magbadelo" })).toBeVisible();
  await expect(rx.locator(".rx-project")).toHaveCount(3);
  await expect(rx.locator(".rx-role")).toHaveCount(3);
  await expect(rx.getByRole("button", { name: "Copy email" })).toBeVisible();
  await expect(rx.getByRole("link", { name: "LinkedIn" })).toHaveAttribute("target", "_blank");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("dialog", { name: "Start menu" }).locator(".sm-item").first()).toHaveText("recruiter.exe");
  await page.keyboard.press("Escape");
  await rx.getByRole("button", { name: "View resume" }).click();
  await expect(page.locator(".win[data-focused]")).toHaveAttribute("aria-label", "Resume");
});

test("task manager opens from the taskbar, lists windows and ends tasks", async ({ page }, info) => {
  desktopOnly(info);
  await ready(page, "/resume");
  await page.getByRole("navigation", { name: "Taskbar" }).click({ button: "right", position: { x: 900, y: 20 } });
  await page.getByRole("menuitem", { name: "Start Task Manager" }).click();
  const tm = win(page, "Task Manager");
  await expect(tm).toHaveAttribute("data-focused", "");
  const list = tm.getByRole("listbox", { name: "Running applications" });
  await list.getByRole("option", { name: /Resume/ }).click();
  await tm.getByRole("button", { name: "End Task" }).click();
  await expect(win(page, "Resume")).toHaveCount(0);
  await tm.getByRole("tab", { name: "Performance" }).click();
  await expect(tm.getByRole("meter", { name: "CPU usage" })).toBeVisible();
  await tm.getByRole("tab", { name: "Networking" }).click();
  await expect(tm.getByRole("heading", { name: "Looks picked" })).toBeVisible();
});

test("sudoku fills a cell and snake runs into the wall", async ({ page }, info) => {
  desktopOnly(info);
  await ready(page, "/?app=games");
  await win(page, "Games").getByRole("option", { name: "Sudoku" }).dblclick();
  const sd = win(page, "Sudoku");
  const cells = sd.locator(".sd-cell");
  await expect(cells).toHaveCount(81);
  const empty = sd.locator(".sd-cell:not([data-given])").first();
  await empty.click();
  await page.keyboard.press("5");
  await expect(sd.locator('.sd-cell[aria-current="true"]')).toHaveText("5");
  await page.keyboard.press("Backspace");
  await expect(sd.locator('.sd-cell[aria-current="true"]')).toHaveText("");
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("dialog", { name: "Start menu" }).getByRole("button", { name: "All Programs" }).click();
  await page.getByRole("dialog", { name: "Start menu" }).getByRole("button", { name: "Snake" }).click();
  const sn = win(page, "Snake");
  await expect(sn.getByText("Arrow keys or WASD. Space pauses.")).toBeVisible();
  await sn.getByRole("application").focus();
  await page.keyboard.press("ArrowRight");
  await expect(sn.locator(".sn-overlay")).toHaveCount(0);
  await expect(sn.getByText("Game over")).toBeVisible({ timeout: 8000 });
});

test("the clock opens a calendar", async ({ page }, info) => {
  desktopOnly(info);
  await ready(page, "/resume");
  await page.locator(".win-clock").click();
  const cal = page.getByRole("dialog", { name: "Date and time" });
  await expect(cal.locator('[aria-current="date"]')).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(cal).toHaveCount(0);
});

test("grind opens as a native list with filters", async ({ page }, info) => {
  desktopOnly(info);
  await ready(page, "/grind");
  const g = win(page, "Grind");
  await expect(page.locator("#win-page")).toBeHidden();
  const list = g.getByRole("listbox", { name: "Open roles" });
  const failed = g.getByText(/feed didn't load/);
  await expect(list.or(failed)).toBeVisible({ timeout: 25000 });
  if (await failed.isVisible()) return;
  await g.getByRole("button", { name: /^PM/ }).click();
  await expect(g.getByRole("button", { name: /^PM/ })).toHaveAttribute("aria-pressed", "true");
  const first = list.getByRole("option").first();
  if (await first.count()) {
    await first.click();
    await expect(g.getByRole("button", { name: "Open posting" })).toBeVisible();
  }
});

const player = (page) => page.locator('.win[data-win="player"]');
const serveClips = (page) =>
  page.route(/supabase\.co\/.*\.(mp4|mov|m4a|mp3)/, (route) => route.fulfill({ path: "public/assets/music/generated/piano-01.mp4", contentType: "video/mp4" }));

test("music opens as an explorer library with instrument folders and a playlist", async ({ page }, info) => {
  desktopOnly(info);
  await noSpotify(page);
  await ready(page, "/resume");
  await page.locator(".win-icon", { hasText: "Music" }).dblclick();
  const music = win(page, "Music");
  await expect(music).toHaveAttribute("data-focused", "");
  await expect(music.locator(".mv-board")).toHaveCount(0);
  const nav = music.getByRole("navigation", { name: "Music folders" });
  await nav.getByRole("button", { name: "Piano Covers" }).click();
  const files = music.getByRole("listbox", { name: "Piano Covers" }).getByRole("option");
  await expect(files).toHaveCount(7);
  await expect(files.first()).toContainText("Liebestraum No. 3 Cover.mp4");
  await expect(music.locator(".wa-details")).toContainText("Franz Liszt");
  await nav.getByRole("button", { name: "My Playlist" }).click();
  await expect(music.getByRole("listbox", { name: "My Playlist" }).getByRole("option")).toHaveCount(5);
  await expect(music.getByRole("link", { name: "Open in Spotify" })).toHaveAttribute("href", /open\.spotify\.com\/track\//);
});

test("clips play in VLC media player, keep playing when minimised and stop on close", async ({ page }, info) => {
  desktopOnly(info);
  await serveClips(page);
  await ready(page, "/music");
  const music = win(page, "Music");
  await music.getByRole("button", { name: "Piano Covers" }).click();
  await music.getByRole("option", { name: /Liebestraum/ }).dblclick();
  const vp = player(page);
  await expect(vp).toHaveAttribute("aria-label", /Liebestraum No\. 3 Cover - VLC media player/);
  await expect(vp.getByRole("listbox", { name: "Playlist" }).getByRole("option")).not.toHaveCount(0);
  await expect.poll(() => vp.locator("video").evaluate((v) => !v.paused)).toBe(true);
  await vp.getByRole("button", { name: /Minimize/ }).click();
  await expect(vp).toHaveAttribute("data-min", "");
  await page.waitForTimeout(500);
  expect(await vp.locator("video").evaluate((v) => !v.paused && v.currentTime > 0)).toBe(true);
  await page.locator('[data-task="player"]').click();
  await vp.locator(".vp").focus();
  await page.keyboard.press("m");
  await expect(vp.getByRole("button", { name: "Unmute" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowDown");
  await expect(vp.locator(".vp-pct")).toHaveText("0%");
  await page.keyboard.press("m");
  await expect(vp.locator(".vp-pct")).toHaveText("75%");
  await page.keyboard.press("n");
  await expect(vp).not.toHaveAttribute("aria-label", /Liebestraum/);
  await vp.getByRole("menuitem", { name: "Help" }).click();
  await vp.getByRole("menuitem", { name: "About" }).click();
  await expect(vp.getByRole("dialog", { name: "About VLC media player" })).toContainText("VideoLAN");
  await vp.getByRole("button", { name: "OK" }).click();
  await vp.getByRole("button", { name: /^Close / }).click();
  await expect(player(page)).toHaveCount(0);
});

test("a music deep link opens the library and plays the clip", async ({ page }, info) => {
  desktopOnly(info);
  await serveClips(page);
  await ready(page, "/music?track=piano 01");
  await expect(win(page, "Music")).toHaveCount(1);
  await expect(player(page)).toHaveAttribute("aria-label", /Liebestraum No\. 3 Cover/);
  await expect(win(page, "Music").getByRole("option", { name: /Liebestraum/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".mv-cp-overlay")).toHaveCount(0);
});

test("explorer views select like windows: ctrl, shift, ctrl+a, right-click", async ({ page }, info) => {
  desktopOnly(info);
  await ready(page, "/?app=projects");
  const ex = win(page, "Projects");
  const files = ex.getByRole("listbox", { name: "Projects" }).getByRole("option");
  const status = ex.locator(".wa-status");
  await files.nth(0).click();
  await expect(status).toContainText("1 item selected");
  await files.nth(1).click({ modifiers: ["Control"] });
  await expect(status).toContainText("2 items selected");
  await expect(ex.locator(".wa-details")).toContainText("2 items selected");
  await files.nth(3).click({ modifiers: ["Shift"] });
  await expect(status).toContainText("3 items selected");
  await page.keyboard.press("Control+a");
  await expect(status).toContainText(`${await files.count()} items selected`);
  await page.keyboard.press("Escape");
  await expect(status).not.toContainText("selected");
  await files.nth(2).click({ button: "right" });
  await expect(page.getByRole("menuitem", { name: "Open" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(status).toContainText("1 item selected");
});

test("selected clips play together in vlc", async ({ page }, info) => {
  desktopOnly(info);
  await serveClips(page);
  await ready(page, "/music");
  const music = win(page, "Music");
  await music.getByRole("button", { name: "Piano Covers" }).click();
  const files = music.getByRole("option");
  await files.nth(0).click();
  await files.nth(2).click({ modifiers: ["Control"] });
  await expect(music.locator(".wa-status")).toContainText("2 items selected");
  await expect(music.getByRole("button", { name: "Open the interactive canvas" })).toHaveCount(0);
  await music.getByRole("button", { name: "Play selected" }).click();
  await expect(player(page).getByRole("listbox", { name: "Playlist" }).getByRole("option")).toHaveCount(2);
});

test("grind in windows: public view hides top companies, sign-in goes to Grind, owner tracks applications", async ({ page }, info) => {
  desktopOnly(info);
  let owner = false;
  const now = Date.now();
  const rows = [
    ["A", "swe", "Stripe", "Software Engineer Intern", "San Francisco, CA", ["Bay Area"], "Summer 2027", "simplify", "https://example.com/stripe", now - 36e5],
    ["B", "pm", "Acme", "Product Manager Intern", "Toronto, ON", ["Toronto"], "Summer 2027", "simplify", "https://example.com/acme", now - 72e5],
  ];
  const stripe = { id: "n1", company: "Stripe", role: "Software Engineer Intern", location: "San Francisco, CA", link: "https://example.com/stripe", source: "simplify", status: "Applied", notes: null, date_applied: "2026-11-20", created_at: "2026-11-20T12:00:00Z" };
  await page.route("**/api/grind/feed", (r) => r.fulfill({ json: { generatedAt: new Date(now).toISOString(), rows, error: null, owner, signedIn: owner } }));
  await page.route("**/api/grind/applications**", (r) => {
    const m = r.request().method();
    if (m === "GET") return r.fulfill({ json: { items: [stripe] } });
    if (m === "POST") return r.fulfill({ json: { item: { ...stripe, ...r.request().postDataJSON(), id: "n2", role: "Product Manager Intern", date_applied: "2026-11-25" } } });
    if (m === "PATCH") return r.fulfill({ json: { item: { ...stripe, ...r.request().postDataJSON() } } });
    return r.fulfill({ json: { item: stripe, undo: true } });
  });
  await ready(page, "/grind");
  const g = win(page, "Grind");
  const list = g.getByRole("listbox", { name: "Open roles" });
  await expect(list.getByRole("option")).toHaveCount(2, { timeout: 25000 });
  await expect(g.getByRole("button", { name: "Top companies" })).toHaveCount(0);
  await expect(g.locator(".gr-top")).toHaveCount(0);
  await expect(g.getByRole("tab")).toHaveCount(0);

  await expect(g.getByRole("button", { name: /Sign in/ })).toHaveCount(0);
  const search = g.getByRole("searchbox", { name: "Search roles" });
  await search.fill("runas");
  await search.press("Enter");
  await expect(search).toHaveValue("");
  const dlg = g.getByRole("dialog");
  await expect(dlg.getByPlaceholder("Owner key")).toHaveCount(0);
  await dlg.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/grind\/login\?next=%2Fgrind%2Fboard$/);

  owner = true;
  await ready(page, "/grind");
  await expect(list.getByRole("option")).toHaveCount(2, { timeout: 25000 });
  await expect(g.getByRole("tab", { name: "My applications" })).toBeVisible();
  await expect(g.getByRole("button", { name: "Top companies" })).toBeVisible();
  await expect(g.locator(".gr-top")).toHaveCount(1);

  await list.getByRole("option", { name: /Acme/ }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Mark applied" }).click();
  await expect(g.getByRole("status")).toContainText("Marked Acme as applied.");
  await expect(g.getByRole("button", { name: "Undo" })).toBeVisible();

  await g.getByRole("tab", { name: "My applications" }).click();
  const apps = g.getByRole("listbox", { name: "Your applications" });
  await expect(apps.locator(".wl-row")).toHaveCount(2);
  await apps.getByRole("combobox", { name: "Status for Stripe" }).selectOption("Interviewing");
  await expect(g.getByRole("status")).toContainText("Stripe moved to Interviewing.");
  await expect(g.locator(".ga-stats")).toContainText("Interviewing1");
  await expect(g.locator(".wa-status")).toContainText("2 applications, 2 active");

  // Properties: the New application dialog in edit mode; OK sends only what changed
  let patched = null;
  page.on("request", (r) => { if (r.method() === "PATCH" && r.url().includes("/api/grind/applications/")) patched = r.postDataJSON(); });
  await apps.getByRole("option", { name: /Stripe/ }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Properties…" }).click();
  const props = g.getByRole("dialog", { name: "Stripe Properties" });
  await expect(props.getByRole("combobox", { name: "Role:" })).toHaveValue("Software Engineer Intern");
  await props.getByRole("textbox", { name: "Notes:" }).fill("Recruiter: Sam");
  await props.getByRole("button", { name: "OK" }).click();
  await expect(props).toHaveCount(0);
  await expect(g.getByRole("status")).toContainText("Saved Stripe.");
  expect(patched).toEqual({ notes: "Recruiter: Sam" });
});

test("grind in windows: New application autofills from the board, a pasted link, and never overwrites what you typed", async ({ page }, info) => {
  desktopOnly(info);
  const now = Date.now();
  const rows = [
    ["A", "swe", "Stripe", "Software Engineer Intern", "San Francisco, CA", ["Bay Area"], "Summer 2027", "simplify", "https://example.com/stripe", now - 36e5],
    ["B", "swe", "Stripe", "Data Intern", "Toronto, ON", ["Toronto"], "Summer 2027", "simplify", "https://example.com/stripe-data", now - 36e5],
    ["B", "pm", "Acme", "Product Manager Intern", "Toronto, ON", ["Toronto"], "Summer 2027", "simplify", "https://example.com/acme", now - 72e5],
  ];
  const posted = [];
  const peeked = [];
  await page.route("**/api/grind/feed", (r) => r.fulfill({ json: { generatedAt: new Date(now).toISOString(), rows, error: null, owner: true, signedIn: true } }));
  await page.route("**/api/grind/peek", (r) => {
    peeked.push(r.request().postDataJSON().url);
    return r.fulfill({ json: { found: { company: "Figma", role: "Product Design Intern", location: "San Francisco, CA" } } });
  });
  await page.route("**/api/grind/applications**", (r) => {
    if (r.request().method() === "GET") return r.fulfill({ json: { items: [] } });
    const body = r.request().postDataJSON();
    posted.push(body);
    return r.fulfill({ json: { item: { id: `n${posted.length}`, ...body, created_at: new Date(now).toISOString() } } });
  });
  await ready(page, "/grind");
  const g = win(page, "Grind");
  await expect(g.getByRole("listbox", { name: "Open roles" }).getByRole("option")).toHaveCount(3, { timeout: 25000 });

  await g.getByRole("button", { name: /New application/ }).click();
  const dlg = g.getByRole("dialog", { name: "New application" });
  await expect(dlg.getByLabel("Link:")).toBeFocused();

  // type-ahead: ghost text + Tab takes the company; ↓ Enter picks a board role, which brings its link and location
  const company = dlg.getByRole("combobox", { name: "Company:" });
  await company.fill("St");
  await expect(dlg.locator(".gr-ac-list:not([hidden]) [role=option]", { hasText: "Stripe" })).toBeVisible();
  await expect(dlg.locator(".gr-ac-ghost")).toHaveText("Stripe");
  await company.press("Tab");
  await expect(company).toHaveValue("Stripe");
  const role = dlg.getByRole("combobox", { name: "Role:" });
  await role.focus();
  await expect(dlg.locator(".gr-ac-list:not([hidden]) [role=option]")).toHaveCount(2);
  await role.press("ArrowDown");
  await role.press("Enter");
  await expect(role).toHaveValue("Software Engineer Intern");
  await expect(dlg.getByRole("combobox", { name: "Location:" })).toHaveValue("San Francisco, CA");
  await expect(dlg.getByLabel("Link:")).toHaveValue("https://example.com/stripe");
  await dlg.getByRole("button", { name: "Save" }).click();
  await expect(g.getByRole("status")).toContainText("Logged Stripe.");
  await expect(g.getByRole("tab", { name: "My applications" })).toHaveAttribute("aria-selected", "true");
  expect(posted[0]).toMatchObject({ company: "Stripe", role: "Software Engineer Intern", location: "San Francisco, CA", link: "https://example.com/stripe", status: "Applied" });

  // a pasted link the board doesn't have is read by the server; your own role stays
  await g.getByRole("button", { name: /New application/ }).click();
  await expect(dlg.getByRole("combobox", { name: "Company:" })).toHaveValue("");
  await dlg.getByRole("combobox", { name: "Role:" }).fill("My own title");
  await dlg.getByLabel("Link:").fill("https://boards.greenhouse.io/figma/jobs/123");
  await dlg.getByLabel("Link:").press("Tab");
  await expect(dlg.getByText("Filled company and location from the posting.")).toBeVisible();
  await expect(dlg.getByRole("combobox", { name: "Company:" })).toHaveValue("Figma");
  await expect(dlg.getByRole("combobox", { name: "Role:" })).toHaveValue("My own title");
  await expect(dlg.getByRole("combobox", { name: "Location:" })).toHaveValue("San Francisco, CA");
  expect(peeked).toEqual(["https://boards.greenhouse.io/figma/jobs/123"]);

  // LinkedIn is never fetched: it only picks Found via
  await dlg.getByLabel("Link:").fill("https://www.linkedin.com/jobs/view/42");
  await dlg.getByLabel("Link:").press("Tab");
  await expect(dlg.getByLabel("Found via:")).toHaveValue("LinkedIn");
  expect(peeked).toHaveLength(1);

  await page.keyboard.press("Escape");
  await expect(dlg).toHaveCount(0);
});

test("the Grand Theatre show opens as itself, maximised, with the formal write-up a tab away", async ({ page }, info) => {
  desktopOnly(info);
  const study = caseStudies.find((c) => c.slug === "emissions-dashboard");
  await ready(page, "/projects/emissions-dashboard");
  const w = win(page, study.title);
  await expect(w).toHaveAttribute("data-max", "");
  const show = page.frameLocator(`.win[aria-label="${study.title}"] iframe`);
  // Inside the frame the site has no theme of its own: no second desktop.
  await expect(show.locator("html")).toHaveAttribute("data-embed", "");
  await expect(show.locator("html")).toHaveAttribute("data-pack", "paper");
  await expect(show.locator(".win-taskbar")).toHaveCount(0);
  await expect(show.locator("#decisions")).toBeAttached();
  // The show's own link to the formal case study switches the tab instead of loading in the frame.
  await show.locator(".gt-top a[href$='/case-study']").click();
  await expect(w.getByRole("button", { name: "Formal case study" })).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/\/projects\/emissions-dashboard\/case-study$/);
  await w.getByRole("button", { name: "The show" }).click();
  await expect(page).toHaveURL(/\/projects\/emissions-dashboard$/);
  // ...and "Back to projects" opens the Projects window on the desktop.
  await show.locator(".gt-top a[href='/projects']").click();
  await expect(win(page, "Projects")).toHaveAttribute("data-focused", "");
});
