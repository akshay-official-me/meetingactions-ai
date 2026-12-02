import { expect, type Page } from "@playwright/test";

export async function signIn(page: Page, who?: string) {
  await page.goto("/signin/");
  await page.getByRole("button", { name: who ? new RegExp(who) : /one-click demo account/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Hello/ })).toBeVisible();
}
export const card = (page: Page, owner: string) => page.locator("main li").filter({ has: page.getByRole("heading", { name: owner, exact: true }) }).first();
export const item = (page: Page, text: RegExp) => page.locator("li[id^='it-']").filter({ hasText: text }).first();
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  return errors;
}
export const tab = (page: Page, name: RegExp) => page.getByRole("navigation", { name: "Meeting sections" }).getByRole("link", { name });
