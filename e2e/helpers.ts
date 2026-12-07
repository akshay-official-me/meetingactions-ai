import { expect, type Locator, type Page } from "@playwright/test";

export async function signIn(page: Page, who?: string) {
  await page.goto("/signin/");
  await page.getByRole("button", { name: who ? new RegExp(who) : /one-click demo account/ }).click();
  await expect(page.getByRole("button", { name: /^Account menu for/ })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}
export const card = (page: Page, owner: string) => page.locator("main li").filter({ has: page.getByRole("heading", { name: owner, exact: true }) }).first();
export const item = (page: Page, text: RegExp) => page.locator("li[id^='it-']").filter({ hasText: text }).first();
/** Opens one row of the list, unless it is open already (only one is at a time). */
export async function openItem(row: Locator) {
  const toggle = row.locator("[data-toggle]");
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
}
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  return errors;
}
/** Chooses a due date in the calendar of one item, the way a person would. */
export async function pickDue(page: Page, row: Locator, day: string) {
  await row.getByRole("button", { name: /^Due date:/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: new RegExp("^\\w{3} " + day + "$") }).click();
}
/** Chooses a meeting date in the calendar that opens from the "Meeting date" button. */
export async function pickMeetingDate(page: Page, day: string) {
  await page.getByRole("button", { name: /^Meeting date:/ }).click();
  await page.getByRole("dialog", { name: "Meeting date" }).getByRole("button", { name: new RegExp("^\\w{3} " + day + "$") }).click();
}
export const tab = (page: Page, name: RegExp) => page.getByRole("navigation", { name: "Meeting sections" }).getByRole("link", { name });
