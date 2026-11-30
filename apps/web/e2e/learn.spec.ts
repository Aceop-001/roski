import { test, expect } from "@playwright/test";
import { LEARN } from "../lib/learn";

test("learn: six explainers, each ending with a real directory contract that opens in Roski, no verdicts", async ({ page }) => {
  await page.goto("/learn");
  await expect(page.getByRole("heading", { name: "Learn", level: 1 })).toBeVisible();
  await expect(page.locator('main a[href^="/learn/"]')).toHaveCount(6);
  for (const p of LEARN) {
    await page.goto(`/learn/${p.slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(p.title);
    const text = (await page.locator("main").innerText()).toLowerCase();
    expect(text).not.toMatch(/\b(safety score|risk score|is safe|is a scam|this contract is safe)\b/);
    const link = page.getByTestId("learn-example");
    await expect(link).toHaveAttribute("href", `/p/${p.example.address}`);
    await link.click();
    await expect(page).toHaveURL(`/p/${p.example.address}`);
    await expect(page.getByRole("heading", { name: "Activity" })).toBeVisible();   // in the registry, not the "Not in the registry" page
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  }
});
