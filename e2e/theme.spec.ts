import { expect, test } from "@playwright/test";
import { watchErrors } from "./helpers";

// The saved choice is the only thing asking for dark here: the system setting stays light.
test.use({ colorScheme: "light" });
test.beforeEach(async ({ page }) => { await page.addInitScript(() => localStorage.setItem("theme", "dark")); });

test("saved dark mode survives repeated reloads under the live security policy", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  const first = await page.goto("/");
  expect(first?.headers()["content-security-policy"]).toContain("script-src"); // not a bare file server
  for (let i = 0; i < 40; i++) {
    await page.reload();
    await page.waitForTimeout(100);
    expect(errors).toEqual([]);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Who is doing what");
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  }
});

test("dark mode stays even when React has to re-render the page", async ({ page }) => {
  const errors = watchErrors(page);
  let changed = false;
  await page.route((url) => url.pathname === "/", async (route) => {
    const res = await route.fetch();
    const html = await res.text();
    const body = html.replace(">Open the demo workspace</a>", ">Open the demo workspace now</a>");
    changed = body !== html;
    await route.fulfill({ response: res, body });
  });
  await page.goto("/");
  await expect.poll(() => errors.length).toBeGreaterThan(0); // the forced mismatch really happened
  expect(changed).toBe(true);
  await expect(page.getByRole("link", { name: "Open the demo workspace", exact: true })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  expect(errors.filter((e) => !e.includes("#418"))).toEqual([]); // only the mismatch we forced
});
