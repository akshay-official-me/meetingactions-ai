// Browser checks for defects found in earlier products.
import { expect, test, type Page } from "@playwright/test";
import { card, item, openItem, signIn, tab, watchErrors } from "./helpers";

const emails = "/app/meeting/?id=m-ops&tab=emails";
const approve = async (page: Page) => {
  await page.goto(emails);
  await card(page, "Marcus Webb").getByRole("button", { name: "Approve this draft" }).click();
  await expect(card(page, "Marcus Webb").getByText("Approved", { exact: true })).toBeVisible();
};
const waiting = (page: Page) => expect(card(page, "Marcus Webb").getByText("Waiting for approval")).toBeVisible();

test("short fields refuse an over-long paste instead of cutting it", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/settings/");
  const signoff = page.getByRole("textbox", { name: /Email sign-off/ });
  const before = await signoff.inputValue();
  await signoff.fill("x".repeat(457));
  await expect(page.getByRole("alert").filter({ hasText: "the limit is 200" })).toBeVisible();
  await expect(signoff).toHaveValue(before);
  await page.goto("/app/meeting/?id=m-ops&tab=actions");
  await page.getByRole("button", { name: /Add from a/ }).click();
  const what = page.getByRole("dialog").getByRole("textbox", { name: /What has to happen/ });
  await what.fill("y".repeat(457));
  await expect(page.getByRole("dialog").getByRole("alert").filter({ hasText: "the limit is 300" })).toBeVisible();
  await expect(what).toHaveValue("");
});

test("hand-written text survives reload, fact changes and replacing needs a yes", async ({ page }) => {
  await signIn(page);
  await page.goto(emails);
  await card(page, "Marcus Webb").getByLabel("Message").fill("My own words for Marcus.");
  await page.reload();
  await expect(card(page, "Marcus Webb").getByLabel("Message")).toHaveValue("My own words for Marcus.");
  await tab(page, /^Actions \d/).click();
  await openItem(item(page, /Marcus Webb|rota/i));
  await item(page, /Marcus Webb|rota/i).getByRole("button", { name: "Edit wording" }).click();
  await page.getByLabel("Task wording").fill("Typed and left without pressing anything");
  await tab(page, /^Emails/).click();
  await expect(card(page, "Marcus Webb").getByLabel("Message")).toHaveValue("My own words for Marcus.");
  await tab(page, /^Actions \d/).click();
  await expect(page.getByText("Typed and left without pressing anything").first()).toBeVisible();

  await page.goto("/app/new/");
  await page.getByRole("textbox", { name: "Transcript", exact: true }).fill("Ana: my typed notes\nBo: more of them");
  await page.getByRole("button", { name: "Fill in the sample" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Transcript", exact: true })).toHaveValue("Ana: my typed notes\nBo: more of them");

  await page.goto("/app/meeting/?id=m-ops&tab=transcript");
  const box = page.getByRole("textbox", { name: "Transcript", exact: true });
  await box.fill((await box.inputValue()) + "\n[00:30:00] Priya Nair: One more line.");
  await page.reload();
  await expect(box).toHaveValue(/One more line/);
});

test("undo takes back only its own change", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/meeting/?id=m-ops");
  const a = page.locator("li[id^='it-']").nth(0), b = page.locator("li[id^='it-']").nth(1);
  await openItem(a);
  const before = await a.getByLabel("Owner").inputValue();
  await a.getByLabel("Owner").selectOption("Tom Okafor" === before ? "Dev Raman" : "Tom Okafor");
  await b.getByRole("checkbox", { name: "Done" }).check();
  await page.getByRole("button", { name: "Undo" }).first().click();
  await expect(a.getByLabel("Owner")).toHaveValue(before);
  await expect(b.getByRole("checkbox", { name: "Done" })).toBeChecked();
});

test("reset asks first", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/new/");
  await page.getByLabel("Meeting name").fill("Keep me");
  await page.goto("/app/settings/");
  await page.getByRole("button", { name: "Reset demo data" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await page.goto("/app/new/");
  await expect(page.getByLabel("Meeting name")).toHaveValue("Keep me");
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: /Search pages/ }).fill("reset");
  await page.keyboard.press("Enter");
  await page.getByRole("dialog").getByRole("button", { name: "Reset everything" }).click();
  await expect(page).toHaveURL(/signin/);
});

test("an AI key does not survive sign-out", async ({ page }) => {
  await signIn(page);
  await page.getByRole("link", { name: "New meeting" }).first().click();
  await page.getByRole("radio", { name: "My own AI key" }).click();
  await page.getByLabel("API key").fill("sk-test-not-real");
  await page.getByRole("button", { name: /Account menu/ }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("button", { name: /one-click demo account/ }).click(); // same page session, no reload
  await page.getByRole("link", { name: "New meeting" }).first().click();
  await expect(page.getByRole("radio", { name: "Rule-based demo" })).toHaveAttribute("aria-checked", "true");
  await page.getByRole("radio", { name: "My own AI key" }).click();
  await expect(page.getByLabel("API key")).toHaveValue("");
});

test("damaged saved data never shows an error screen", async ({ page }) => {
  const errors = watchErrors(page);
  await signIn(page);
  const good = await page.evaluate(() => localStorage.getItem("meetingactions:v2")!);
  const variants = ["{", "null", "[]", '{"v":2}', good.slice(0, good.length / 2)];
  const bend = (f: string) => page.evaluate(([raw, code]) => { const s = JSON.parse(raw); new Function("s", code)(s); return JSON.stringify(s); }, [good, f]);
  variants.push(
    ...(await Promise.all([
      "s.meetings['m-ops'].items = 5", "s.meetings['m-ops'].drafts = {x:null}", "s.members = [null, 3]", "s.audit = {}", "s.settings = null",
      "s.compose = 7", "s.meetings['m-ops'].items[0].ambiguities = [1]", "s.meetings['m-ops'].date = 'soon'", "s.order = 'x'", "s.notices = [{}]",
    ].map(bend))),
  );
  for (const [i, raw] of variants.entries()) {
    for (const url of ["/app/", "/app/meeting/?id=m-ops&tab=emails", "/app/analytics/"]) {
      await page.goto("/signin/");
      await page.evaluate((v) => localStorage.setItem("meetingactions:v2", v), raw);
      await page.goto(url);
      await expect(page.locator("h1").or(page.getByText("Meeting not found")).first(), `variant ${i} ${url}`).toBeVisible();
      await expect(page.getByText("Something went wrong")).toHaveCount(0);
    }
  }
  expect(errors.filter((e) => !e.includes("eval"))).toEqual([]);
});

test("approvals need a fresh check after any change, restore, reopen or undo", async ({ page }) => {
  await signIn(page);
  await approve(page);
  await card(page, "Marcus Webb").getByLabel("Subject").fill("Changed after approval");
  await waiting(page);

  await card(page, "Marcus Webb").getByRole("button", { name: "Approve this draft" }).click();
  await page.getByRole("button", { name: "Archive" }).click();
  await expect(card(page, "Marcus Webb").getByRole("button", { name: "Approve this draft" })).toBeDisabled();
  await page.getByRole("button", { name: "Restore" }).click();
  await waiting(page);

  await card(page, "Marcus Webb").getByRole("button", { name: "Approve this draft" }).click();
  await tab(page, /^Actions \d/).click();
  const it = item(page, /agency request/i);
  await it.getByRole("checkbox", { name: "Done" }).check();
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(it.getByRole("checkbox", { name: "Done" })).not.toBeChecked();
  await tab(page, /^Emails/).click();
  await waiting(page);

  await card(page, "Marcus Webb").getByRole("button", { name: "Reject" }).click();
  await card(page, "Marcus Webb").getByRole("button", { name: "Reopen" }).click();
  await waiting(page);
});

test("a coordinator cannot approve and a viewer cannot edit", async ({ page }) => {
  await signIn(page, "Coordinator");
  await page.goto(emails);
  await expect(card(page, "Marcus Webb").getByRole("button", { name: "Approve this draft" })).toBeDisabled();
  await page.evaluate(() => localStorage.clear());
  await signIn(page, "Viewer");
  await page.goto("/app/meeting/?id=m-ops");
  const row = page.locator("li[id^='it-']").first();
  await openItem(row);
  await expect(row.getByLabel("Owner")).toBeDisabled();
});

test("dialogs are fully visible at 360px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await signIn(page);
  const check = async () => {
    const d = page.locator("dialog[open]");
    await expect(d).toHaveCount(1);
    const b = (await d.boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0); expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(361); expect(b.y + b.height).toBeLessThanOrEqual(741);
    expect(b.height).toBeGreaterThan(100);
    await page.keyboard.press("Escape");
    await expect(d).toHaveCount(0);
  };
  await page.getByRole("button", { name: "Open navigation" }).click(); await check();
  await page.getByRole("button", { name: "Open command palette" }).click(); await check();
  await page.goto("/app/meeting/?id=m-ops");
  for (const name of ["Edit details", "Share", "Delete", "Add from a line"]) { await page.getByRole("button", { name }).first().click(); await check(); }
  await page.goto("/app/team/");
  await page.getByRole("button", { name: "Invite member" }).click(); await check();
  await page.goto("/app/settings/");
  await page.getByRole("button", { name: "Reset demo data" }).click(); await check();
});
