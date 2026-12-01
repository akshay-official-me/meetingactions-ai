import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

const axeSrc = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

async function audit(page: Page, label: string) {
  await page.waitForTimeout(1500); // entrance animations (opacity) must finish, or axe reads mid-fade colours
  await page.evaluate(axeSrc);
  const res = await page.evaluate(async () => {
    // @ts-expect-error axe injected
    const r = await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] });
    return r.violations.map((v: { id: string; nodes: { target: unknown[] }[] }) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`);
  });
  expect(res, `axe ${label}`).toEqual([]);
  const small = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("button,select,input:not([type=hidden]),a[href],summary,textarea")]
    .filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && cs.visibility !== "hidden" && !e.closest(".sr-only") && !e.classList.contains("sr-only") && (r.height < 43.5 || (r.width < 43.5 && !(e as HTMLInputElement).type?.match(/checkbox|radio/))) && !(e as HTMLInputElement).type?.match(/checkbox|radio/); })
    .map((e) => `${e.tagName}${e.id ? "#" + e.id : ""} "${(e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 30)}" ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));
  expect(small, `touch targets ${label}`).toEqual([]);
}

for (const scheme of ["light", "dark"] as const)
  for (const width of [360, 1280]) {
    test(`axe + 44px targets: ${scheme} ${width}px`, async ({ page, browserName }) => {
      test.setTimeout(180_000);
      test.skip(browserName !== "chromium", "axe-core crashes the Firefox page on this host; audited in Chromium");
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await audit(page, "empty");
      await page.getByRole("button", { name: /30-second sample/ }).click();
      await page.getByRole("button", { name: /Show line 11/ }).first().click();
      await audit(page, "actions + transcript");
      await page.getByRole("tab", { name: /Emails/ }).click();
      await audit(page, "emails");
      await page.getByRole("tab", { name: /Audit/ }).click();
      await audit(page, "audit");
    });
  }

test("no horizontal scroll at 360px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: /30-second sample/ }).click();
  for (const tab of ["Actions", "Decisions", "Emails", "Audit"]) {
    await page.getByRole("tab", { name: new RegExp(tab) }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});
