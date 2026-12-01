import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test("sample: extract, evidence link, resolve flags, approval gate, exports, audit, persistence", async ({ page }) => {
  await page.getByRole("button", { name: /30-second sample/ }).click();
  await expect(page.getByText("Rule-based reader, no AI model")).toBeVisible();
  await expect(page.getByText("Need your call").first()).toBeVisible();
  const stat = (label: string) => page.locator("p.kicker", { hasText: new RegExp(`^${label}$`, "i") }).locator("xpath=following-sibling::p");
  await expect(stat("Actions")).toHaveText("10");
  await expect(stat("Need your call")).toHaveText("5");
  await expect(stat("Decisions")).toHaveText("3");

  // Evidence click highlights the exact transcript line.
  await page.getByRole("button", { name: /Show line 11 in the transcript/ }).first().click();
  await expect(page.locator("#line-11")).toHaveClass(/line-sel/);
  await expect(page.locator("#line-12")).toHaveClass(/line-sel/);

  // Resolve the unnamed-owner item by hand: the count drops and the audit log records who decided.
  const night = page.locator("li.ticket", { hasText: "Ask the night shift" });
  await night.getByLabel("Owner").selectOption("Marcus Webb");
  await night.getByRole("button", { name: "No due date needed" }).click();
  await expect(stat("Need your call")).toHaveText("4");
  await expect(night.getByText("Set by you")).toBeVisible();

  // Emails: Tom's draft is blocked until the vague date is fixed.
  await page.getByRole("tab", { name: /Emails/ }).click();
  const tom = page.locator("li.ticket", { hasText: "Tom Okafor" }).first();
  await expect(tom.getByRole("button", { name: "Approve this draft" })).toBeDisabled();
  await expect(tom.getByText(/not a date/)).toBeVisible();
  await page.getByRole("tab", { name: /Actions/ }).click();
  const clause = page.locator("li.ticket", { hasText: "penalty clause wording" });
  await clause.getByLabel("Due").fill("2026-12-09");
  await page.getByRole("tab", { name: /Emails/ }).click();
  await expect(tom.getByRole("button", { name: "Approve this draft" })).toBeEnabled();

  // Nothing can be copied or saved before approval; approving unlocks them; editing withdraws the approval.
  await expect(tom.getByRole("button", { name: /Copy text/ })).toHaveCount(0);
  await tom.getByRole("button", { name: "Approve this draft" }).click();
  await expect(tom.getByText("Approved", { exact: true })).toBeVisible();
  await expect(tom.getByRole("button", { name: /Save as .eml/ })).toBeVisible();
  const eml = page.waitForEvent("download");
  await tom.getByRole("button", { name: /Save as .eml/ }).click();
  const file = await (await eml).path();
  const txt = readFileSync(file!, "utf8");
  expect(txt).toContain("X-Unsent: 1");
  expect(txt).toContain("To: tom.okafor@calderfinch.example");
  await tom.getByLabel("Message").fill("Hi Tom, changed text.");
  await tom.getByLabel("Subject").focus();
  await expect(tom.getByText("Waiting for approval")).toBeVisible();
  await expect(tom.getByRole("button", { name: /Save as .eml/ })).toHaveCount(0);

  // CSV export is formula-safe and carries evidence lines.
  await page.getByRole("tab", { name: /Actions/ }).click();
  const csvDl = page.waitForEvent("download");
  await page.getByRole("button", { name: "CSV" }).click();
  const csv = readFileSync((await (await csvDl).path())!, "utf8");
  expect(csv.split("\r\n")[0]).toBe("id,type,task,owner,due,status,evidence_lines,evidence_quote,meeting,meeting_date");
  expect(csv).toContain("Send the agency request to Tom,Marcus Webb,2026-12-03");
  for (const row of csv.trim().split("\r\n").slice(1)) expect(row).not.toMatch(/(^|,)[=+@]/);

  await page.getByRole("tab", { name: /Audit/ }).click();
  const log = page.getByRole("list", { name: "Audit log" });
  for (const t of ["approve", "edit", "export", "owner", "extract"]) await expect(log.getByText(t, { exact: true }).first()).toBeVisible();

  // Persistence across reload, then wipe.
  await page.reload();
  await expect(page.getByRole("heading", { name: /Weekly ops sync/ })).toBeVisible();
  await expect(stat("Need your call")).toHaveText("3");
  await page.getByRole("tab", { name: /Audit/ }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: /Delete all saved data/ }).click();
  await expect(page.locator("h1")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("meetingactions.workspace.v1"))).toBeNull();
});

test("pasted transcript works, hostile text is rendered inert", async ({ page }) => {
  await page.getByLabel("Meeting name").fill("=HYPERLINK(\"http://evil.test\")");
  await page.locator("#tx").fill("Ann Lee: I'll send <img src=x onerror=window.__x=1> the =cmd deck by Friday.\nBob Ray: Sure.");
  await page.getByRole("button", { name: "Find the actions" }).click();
  await expect(page.getByText("Send <img src=x onerror=window.__x=1> the =cmd deck").first()).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __x?: number }).__x)).toBeUndefined();
  expect(await page.locator("img[src='x']").count()).toBe(0);
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "CSV" }).click();
  const csv = readFileSync((await (await dl).path())!, "utf8");
  expect(csv).toContain("'=HYPERLINK");
});

test("BYOK: key is never written to storage and a failing provider falls back honestly", async ({ page }) => {
  await page.route("https://api.openai.com/**", (r) => r.fulfill({ status: 401, body: '{"error":{"message":"bad key"}}' }));
  await page.getByRole("radio", { name: /own AI key/i }).click();
  await page.getByLabel("API key").fill("sk-test-secret-123");
  await page.locator("#tx").fill("Ann Lee: I'll send the deck on Friday.\nBob Ray: Great.");
  await page.getByRole("button", { name: "Find the actions" }).click();
  await expect(page.getByText(/Reason: /)).toBeVisible();
  await expect(page.getByText("Rule-based reader (the AI request failed)")).toBeVisible();
  const dump = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
  expect(dump).not.toContain("sk-test-secret-123");
});

test("BYOK success: model items are verified against the transcript", async ({ page }) => {
  await page.route("https://api.openai.com/**", (r) =>
    r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ choices: [{ message: { content: JSON.stringify({ items: [
      { kind: "action", text: "Send the deck", owner: "Ann Lee", due_phrase: "on Friday", evidence: [{ line: 1, quote: "send the deck" }] },
      { kind: "action", text: "Invented", owner: "Bob Ray", evidence: [{ line: 2, quote: "wire a million dollars" }] },
    ] }) } }] }) }));
  await page.getByRole("radio", { name: /own AI key/i }).click();
  await page.getByLabel("API key").fill("sk-test");
  await page.locator("#tx").fill("Ann Lee: I'll send the deck on Friday.\nBob Ray: Great.");
  await page.getByRole("button", { name: "Find the actions" }).click();
  await expect(page.getByText(/1 suggested item was dropped/)).toBeVisible();
  await expect(page.getByText("Send the deck").first()).toBeVisible();
});
