// Browser checks for the QA round of 2 Dec 2026.
import { expect, test, type Page } from "@playwright/test";
import { card, item, openItem, signIn, tab, watchErrors } from "./helpers";

const KEY = "meetingactions:v2";
const edit = async (page: Page, text: string) => {
  const it = page.locator("li[id^='it-']").first();
  await openItem(it);
  await it.getByRole("button", { name: "Edit wording" }).click();
  await page.getByLabel("Task wording").fill(text);
  await it.getByRole("button", { name: "Done editing" }).click();
  await expect(it).toContainText(text);
};

test("an older undo keeps newer wording and owner safe from Read again", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/meeting/?id=m-ops");
  const undo = page.getByRole("button", { name: "Undo" });
  const first = page.locator("li[id^='it-']").first();
  await edit(page, "First rewrite");
  await edit(page, "Second careful rewrite typed by hand");
  await undo.first().click(); // the older toast
  await expect(first).toContainText("Second careful rewrite typed by hand");

  await page.reload();
  const id = await item(page, /Publish the rota/).getAttribute("id");
  const row = page.locator(`#${id}`);
  await openItem(row);
  await row.getByLabel("Owner").selectOption("Priya Nair");
  await row.getByLabel("Owner").selectOption("Marcus Webb");
  await undo.first().click();
  await expect(row.getByLabel("Owner")).toHaveValue("Marcus Webb");

  await tab(page, /^Transcript/).click();
  await page.getByRole("button", { name: /Read again/ }).click();
  await expect(page.getByText("Read again. Your choices were kept.")).toBeVisible();
  await tab(page, /^Actions \d/).click();
  await expect(first).toContainText("Second careful rewrite typed by hand");
  await expect(row.getByLabel("Owner")).toHaveValue("Marcus Webb");
});

for (const [name, damage] of [
  ["clock origin", `j.clockOrigin = -1e18`],
  ["audit times", `for (const a of j.audit) a.at = "2026"`],
  ["key times", `j.apiKeys = [{ id: "k-1", name: "k", prefix: "p", createdAt: "March 1, 2026" }]`],
] as const) {
  test(`damaged ${name} shows working pages`, async ({ page }) => {
    await signIn(page);
    await page.evaluate(([k, code]) => { const j = JSON.parse(localStorage.getItem(k)!); new Function("j", code)(j); localStorage.setItem(k, JSON.stringify(j)); }, [KEY, damage]);
    const errors = watchErrors(page);
    for (const [url, h] of [["/app/", /./], ["/app/activity/", /Activity/], ["/app/integrations/", /Integrations/], ["/app/meeting/?id=m-ops&tab=history", /Weekly ops/]] as const) {
      await page.goto(url);
      await expect(page.getByRole("heading", { level: 1, name: h })).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
}

test("a too-long email paste is refused with a warning, nothing cut", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/meeting/?id=m-ops&tab=emails");
  const box = card(page, "Marcus Webb").getByLabel("Message");
  await box.fill("my words");
  await box.fill("A".repeat(11_990) + "\nIMPORTANT END OF MESSAGE");
  await expect(card(page, "Marcus Webb").getByRole("alert")).toContainText("12,000");
  await expect(box).toHaveValue("my words");
});

test("print shows the whole transcript and every email in light colours, from dark", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await signIn(page);
  await page.setViewportSize({ width: 800, height: 900 });
  await page.goto("/app/meeting/?id=m-ops");
  await page.emulateMedia({ media: "print", colorScheme: "dark" });
  const region = page.getByRole("region", { name: /Transcript with evidence/ });
  expect(await region.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1);
  const light = () => page.evaluate(() => { const [r, g, b] = getComputedStyle(document.querySelector("li[id^='it-'], main li .ticket, main .ticket")!).color.match(/[\d.]+/g)!.map(Number); return r + g + b; });
  expect(await light()).toBeLessThan(200);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--card").trim())).toBe("#fff");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.emulateMedia({ media: "screen" });
  await tab(page, /^Emails/).click();
  await page.emulateMedia({ media: "print" });
  const body = card(page, "Marcus Webb").getByTestId("print-body");
  await expect(body).toBeVisible();
  await expect(body).toContainText("If anything above is wrong");
  await expect(card(page, "Marcus Webb").getByLabel("Message")).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  await tab(page, /^Transcript/).click();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByTestId("print-transcript")).toBeVisible();
});

test("a typed AI key is forgotten when the provider changes", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/new/");
  await page.getByRole("radio", { name: "My own AI key" }).click();
  await page.getByLabel("API key").fill("sk-test-not-real");
  await page.getByLabel("Provider").selectOption("anthropic");
  await expect(page.getByLabel("API key")).toHaveValue("");
});
