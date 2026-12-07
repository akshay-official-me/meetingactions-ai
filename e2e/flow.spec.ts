import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { card, item, openItem, signIn, tab, pickDue, pickMeetingDate } from "./helpers";

test("read a meeting, make the calls, approve, export and share", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/new/");
  await page.getByRole("button", { name: "Fill in the sample" }).click();
  await page.getByLabel("Meeting name").fill("Dock review");
  await page.getByRole("button", { name: "Find the actions" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Dock review" })).toBeVisible();
  await page.getByRole("button", { name: /Show line/ }).first().click();
  await expect(page.locator(".line-sel")).toHaveCount(1);

  const vague = item(page, /penalty clause/);
  await openItem(vague);
  await pickDue(page, vague, "9 Dec 2026");
  await expect(vague.getByText("set by a person")).toBeVisible();

  await tab(page, /^Emails/).click();
  const marcus = card(page, "Marcus Webb");
  await expect(marcus.getByRole("button", { name: "Save as .eml" })).toHaveCount(0);
  await marcus.getByRole("button", { name: "Approve this draft" }).click();
  const [dl] = await Promise.all([page.waitForEvent("download"), marcus.getByRole("button", { name: "Save as .eml" }).click()]);
  expect(readFileSync((await dl.path())!, "utf8")).toContain("X-Unsent: 1");

  await tab(page, /^Actions \d/).click();
  const [csv] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "CSV", exact: true }).click()]);
  expect(readFileSync((await csv.path())!, "utf8")).toContain("penalty clause");

  await page.getByRole("button", { name: "Share" }).click();
  const link = await page.getByLabel("Share link").inputValue();
  await page.goto(link);
  await expect(page.getByRole("heading", { level: 1, name: "Dock review" })).toBeVisible();
  await expect(page.getByText("Marcus Webb").first()).toBeVisible();
  await page.goto("/share/#d=nonsense");
  await page.reload();
  await expect(page.getByText("This link cannot be read")).toBeVisible();
});

test("library search, bulk archive with undo, tracker bulk done, palette and shortcuts", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/meetings/");
  await page.getByLabel("Search").fill("zzzz");
  await expect(page.getByText("No meetings match")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.getByLabel("Select all shown").check();
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(page.getByText("No meetings match")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("link", { name: /Weekly ops sync/ }).first()).toBeVisible();

  await page.goto("/app/actions/");
  await page.getByLabel("Owner").selectOption("Marcus Webb");
  await page.getByLabel("Select all shown").check();
  await page.getByRole("button", { name: "Mark done", exact: true }).click();
  await expect(page.getByText("No actions match")).toBeVisible();

  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: /Search pages/ }).fill("analytics");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/analytics/);
  await page.keyboard.press("g"); await page.keyboard.press("m");
  await expect(page).toHaveURL(/meetings/);
  await page.keyboard.press("/");
  await expect(page.getByLabel("Search")).toBeFocused();
});

test("an AI reading streams, cites checked quotes, and a failure can be retried", async ({ page }) => {
  let calls = 0;
  await page.route("https://api.openai.com/**", async (route) => {
    calls++;
    if (calls === 1) return route.fulfill({ status: 500, body: "boom" });
    const content = JSON.stringify({ items: [{ kind: "action", text: "Send the revised rota", owner: "Marcus Webb", due: "Thursday", evidence: [{ line: 1, quote: "Marcus, can you send the revised rota by Thursday?" }] }] });
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ choices: [{ message: { content } }] }) });
  });
  await signIn(page);
  await page.goto("/app/new/");
  await pickMeetingDate(page, "1 Dec 2026");
  await expect(page.getByRole("button", { name: "Meeting date: Tue 1 Dec 2026" })).toBeVisible();
  await page.getByRole("textbox", { name: "Transcript", exact: true }).fill("Priya Nair: Marcus, can you send the revised rota by Thursday?\nMarcus Webb: Sure, I'll do that.");
  await page.getByRole("radio", { name: "My own AI key" }).click();
  await page.getByLabel("API key").fill("sk-test-not-real");
  await page.getByRole("button", { name: "Find the actions" }).click();
  await expect(page.getByText("The AI request failed")).toBeVisible();
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByText("Read by: AI model")).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("sk-test");
});
