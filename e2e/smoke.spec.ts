import { test, expect } from "@playwright/test";

test("home loads, theme toggles, BYOK panel shows privacy note", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("the line that said it");
  await page.getByRole("button", { name: /switch to dark mode/i }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("radio", { name: /own AI key/i }).click();
  await expect(page.getByText(/never saved, logged or sent anywhere except directly to the provider/i)).toBeVisible();
});
