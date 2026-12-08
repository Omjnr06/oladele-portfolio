// Editing an application (Edit on its row, then Save changes), against the real test database:
// nothing is saved until you choose Save changes, a bad value is refused on its field and never sent,
// closing keeps your draft and Cancel throws it away, Remove has Undo, and the board's View link
// opens the editor.
import { expect, test } from "@playwright/test";
import { closeDb, db, ready, removeUser, signIn, skipReason } from "./session.mjs";

test.skip(!ready, skipReason);

let me;
let app;
test.beforeEach(async ({ context }) => {
  me = await signIn(context, { name: "Ada Lovelace" });
  const { rows } = await db().query(
    `insert into applications (user_id, company, role, link, url_key, status)
     values ($1, 'Acme Robotics', 'Software Engineer Intern', 'https://acme.example/jobs/1', 'acme.example/jobs/1', 'Applied'),
            ($1, 'Globex', 'Data Intern', 'https://globex.example/jobs/9', 'globex.example/jobs/9', 'Applied')
     returning id, company`,
    [me.id],
  );
  app = rows.find((r) => r.company === "Acme Robotics");
});
test.afterEach(async () => {
  if (me) await removeUser(me.id);
});
test.afterAll(closeDb);

const saved = async (id) => (await db().query("select role, link, notes, status, archived_at from applications where id = $1", [id])).rows[0];
const EDIT = "Edit Acme Robotics, Software Engineer Intern";

async function openEditor(page) {
  await page.goto("/grind/applications?theme=modern-cyan");
  await page.getByRole("button", { name: EDIT }).click();
  const panel = page.getByRole("form", { name: "Edit Acme Robotics" });
  await expect(panel).toBeVisible({ timeout: 20_000 });
  return panel;
}

test("changes save only when you choose Save changes, then stay after a reload", async ({ page }) => {
  const panel = await openEditor(page);
  const save = panel.getByRole("button", { name: "Save changes" });
  await expect(save).toBeDisabled();
  await panel.getByRole("combobox", { name: "Role" }).fill("Robotics Software Intern");
  await panel.getByRole("textbox", { name: "Notes" }).fill("Referred by Sam");
  await panel.getByRole("radio", { name: "Interviewing" }).click();
  await page.waitForTimeout(1500);
  expect(await saved(app.id)).toMatchObject({ role: "Software Engineer Intern", notes: null, status: "Applied" });

  await save.click();
  await expect(page.getByText("Saved Acme Robotics.")).toBeVisible();
  await expect(panel).toBeHidden();
  expect(await saved(app.id)).toMatchObject({ role: "Robotics Software Intern", notes: "Referred by Sam", status: "Interviewing" });

  await page.reload();
  await page.getByRole("button", { name: "Edit Acme Robotics, Robotics Software Intern" }).click();
  const again = page.getByRole("form", { name: "Edit Acme Robotics" });
  await expect(again.getByRole("textbox", { name: "Notes" })).toHaveValue("Referred by Sam");
  await expect(again.getByText("Logged")).toBeVisible();
  await expect(again.getByText("Interviewing", { exact: true }).last()).toBeVisible();
});

test("a bad link is refused on its field and nothing is sent", async ({ page }) => {
  const panel = await openEditor(page);
  const link = panel.getByRole("textbox", { name: "Link" });
  await link.fill("not a link");
  await panel.getByRole("button", { name: "Save changes" }).click();
  await expect(panel.getByText(/doesn't look like a link/)).toBeVisible();
  await expect(link).toBeFocused();
  expect((await saved(app.id)).link).toBe("https://acme.example/jobs/1");

  // a link already on another application: the server says so, with a way to it
  await link.fill("https://globex.example/jobs/9");
  await panel.getByRole("button", { name: "Save changes" }).click();
  await expect(panel.getByText("You're already tracking this link.")).toBeVisible();
  await expect(panel.getByRole("button", { name: "Show it" })).toBeVisible();
  expect((await saved(app.id)).link).toBe("https://acme.example/jobs/1");
});

test("closing keeps your draft; Cancel throws it away", async ({ page }) => {
  const panel = await openEditor(page);
  await panel.getByRole("textbox", { name: "Notes" }).fill("half-written note");
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  const edit = page.getByRole("button", { name: EDIT });
  await expect(edit).toBeFocused();
  const row = page.locator("[data-app]").filter({ hasText: "Acme Robotics" });
  await expect(row.getByText("unsaved")).toBeVisible();

  await edit.click();
  await expect(panel.getByRole("textbox", { name: "Notes" })).toHaveValue("half-written note");
  await panel.getByRole("button", { name: "Cancel" }).click();
  await expect(panel).toBeHidden();
  await expect(row.getByText("unsaved")).toHaveCount(0);
  await edit.click();
  await expect(panel.getByRole("textbox", { name: "Notes" })).toHaveValue("");
  expect((await saved(app.id)).notes).toBeNull();
});

test("Remove takes it off the list, and Undo brings it back", async ({ page }) => {
  const panel = await openEditor(page);
  await panel.getByRole("button", { name: "Remove application" }).click();
  await expect(page.getByText("Removed Acme Robotics.")).toBeVisible();
  await expect(page.locator("[data-app]").filter({ hasText: "Acme Robotics" })).toHaveCount(0);
  await expect.poll(async () => (await saved(app.id)).archived_at).not.toBeNull();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Acme Robotics is back.")).toBeVisible();
  await expect(page.locator("[data-app]").filter({ hasText: "Acme Robotics" })).toHaveCount(1);
  expect((await saved(app.id)).archived_at).toBeNull();
});

test("arriving from the board's View link opens that application's editor", async ({ page }) => {
  await page.goto(`/grind/applications?show=${app.id}&theme=modern-cyan`);
  await expect(page.getByRole("form", { name: "Edit Acme Robotics" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("form", { name: "Edit Globex" })).toHaveCount(0);
});
