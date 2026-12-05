import { expect, test } from "@playwright/test";
import { signIn, watchErrors } from "./helpers";

const PAGES: [string, RegExp][] = [
  ["/app/", /Weekly ops sync/], ["/app/meetings/", /^Meetings$/], ["/app/new/", /New meeting/], ["/app/meeting/?id=m-ops", /Weekly ops sync/], ["/app/actions/", /^Actions$/],
  ["/app/approvals/", /Approvals/], ["/app/analytics/", /Analytics/], ["/app/activity/", /Activity/], ["/app/team/", /Team/], ["/app/integrations/", /Integrations/],
  ["/app/billing/", /Usage/], ["/app/settings/", /Settings/],
];

test("landing, sign-in and every page load without errors", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("line that said it");
  await page.getByRole("link", { name: "Open the demo workspace" }).click();
  await expect(page).toHaveURL(/signin/);
  await signIn(page);
  for (const [url, h] of PAGES) {
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(h);
  }
  expect(errors).toEqual([]);
});

test("signed-out visitors are sent to sign-in, and a new profile can sign up", async ({ page }) => {
  await page.goto("/app/team/");
  await expect(page).toHaveURL(/signin/);
  await page.getByLabel("Your name").fill("Sam Lee");
  await page.getByLabel(/^Email/).fill("sam@example.com");
  await page.getByRole("button", { name: "Sign up and start" }).click();
  await expect(page.getByRole("button", { name: /^Account menu for Sam/ })).toBeVisible();
});
