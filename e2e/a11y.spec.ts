import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { signIn } from "./helpers";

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

const PAGES = ["/", "/signin/", "/app/", "/app/meetings/", "/app/new/", "/app/meeting/?id=m-ops", "/app/meeting/?id=m-ops&tab=emails", "/app/meeting/?id=m-ops&tab=transcript", "/app/meeting/?id=m-ops&tab=history",
  "/app/actions/", "/app/approvals/", "/app/analytics/", "/app/activity/", "/app/team/", "/app/integrations/", "/app/billing/", "/app/settings/"];

for (const scheme of ["light", "dark"] as const)
  for (const width of [360, 1280]) {
    test(`axe, 44px targets, no sideways scroll: ${scheme} ${width}px`, async ({ page, browserName }) => {
      test.setTimeout(240_000);
      test.skip(browserName !== "chromium", "axe-core crashes the Firefox page on this host; audited in Chromium");
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 900 });
      await signIn(page);
      const wide: string[] = [];
      for (const url of PAGES) {
        await page.goto(url);
        await expect(page.locator("h1")).toBeVisible();
        await audit(page, url);
        if (!(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))) wide.push(url);
      }
      await page.goto("/app/meeting/?id=m-ops");
      await page.getByRole("button", { name: "Share" }).click();
      await audit(page, "share dialog");
      await page.keyboard.press("Escape");
      await page.keyboard.press("Control+k");
      await audit(page, "palette");
      await page.getByRole("combobox", { name: /Search pages/ }).fill("share");
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "Share" }).click();
      await page.goto(await page.getByLabel("Share link").inputValue());
      await audit(page, "shared page");
      expect(wide).toEqual([]);
    });
  }
