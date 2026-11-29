import { test, expect } from "@playwright/test";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:4000/api/v1";

test("home shows known · named · owner-verified exactly as /summary reports them", async ({ page, request }) => {
  const sum = (await (await request.get(`${API}/summary`)).json()).data;
  await page.goto("/");
  for (const [id, v] of [["known", sum.known], ["named", sum.named], ["owner-verified", sum.owner_verified]] as const)
    await expect(page.getByTestId(`summary-${id}`)).toHaveText(Number(v).toLocaleString("en-US"));
});

test("directory defaults to named rows and the filter switches to all contracts", async ({ page }) => {
  await page.goto("/directory");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Directory");
  await expect(page.getByRole("link", { name: "Named", exact: true })).toHaveAttribute("aria-current", "true");
  const named = page.locator("[data-testid=directory-rows] > li[data-tier]");
  await expect(named.first()).toBeVisible();
  expect(await page.locator("[data-testid=directory-rows] > li[data-tier=none]").count()).toBe(0);   // named only
  await page.getByRole("link", { name: "All contracts" }).click();
  await expect(page).toHaveURL(/filter=all/);
  await expect(page.locator("[data-testid=directory-rows] > li[data-tier=none]").first()).toBeVisible();
});

test("tier chips map to their labels; derived names carry ~ and never a verified chip", async ({ page }) => {
  await page.goto("/directory?filter=all&limit=100");
  const labels: Record<string, RegExp> = { "3": /attested/i, "2": /owner-verified/i, "1": /self-declared/i, "0": /proposed/i, none: /derived|unnamed/i };
  const rows = page.locator("[data-testid=directory-rows] > li[data-tier]");
  const n = await rows.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    const row = rows.nth(i), tier = (await row.getAttribute("data-tier"))!;
    await expect(row.locator("span[data-tier]")).toHaveText(labels[tier]);
    if (tier === "none" && (await row.locator("span[data-tier]").innerText()).toLowerCase() === "derived")
      await expect(row.getByRole("link").first()).toContainText("~");
  }
});

test("claim CTA appears only on unnamed, derived and proposed rows, and on their contract page", async ({ page }) => {
  await page.goto("/directory?filter=all");
  const rows = page.locator("[data-testid=directory-rows] > li[data-tier]");
  const n = await rows.count();
  for (let i = 0; i < n; i++) {
    const tier = await rows.nth(i).getAttribute("data-tier");
    await expect(rows.nth(i).getByTestId("claim-cta")).toHaveCount(tier === "none" || tier === "0" ? 1 : 0);
  }
  const href = await page.locator("[data-testid=directory-rows] > li[data-tier=none] a").first().getAttribute("href");
  await page.goto(href!);
  await expect(page.getByTestId("claim-cta")).toHaveText(/Claim the name/);
});
