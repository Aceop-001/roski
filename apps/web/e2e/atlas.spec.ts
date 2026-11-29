import { test, expect } from "@playwright/test";

test("Roski Atlas renders, finds a contract, opens its relationships, and filters", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/atlas");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The QIE contract map");
  const canvas = page.getByRole("img", { name: /Roski Atlas: \d+ nodes and \d+ links/ });
  await expect(canvas).toBeVisible();
  const before = Number((await canvas.getAttribute("aria-label"))!.match(/(\d+) nodes/)![1]);
  expect(before).toBeGreaterThan(0);

  await page.getByLabel("Find a contract or wallet").fill("buildpass");
  await page.getByRole("button", { name: /buildpassport/ }).click();
  const panel = page.getByRole("complementary", { name: "Selected node" });
  await expect(panel).toContainText("buildpassport");
  await expect(panel).toContainText(/Relationships \(\d+\)/);
  await expect(panel.getByRole("link", { name: "Contract page →" })).toHaveAttribute("href", "/p/0x3c70e3ae2fc985bd41d47249a4668c8bc612b8c7");

  await page.getByRole("button", { name: "Wallets", exact: true }).click();
  await expect(page.getByRole("button", { name: "Wallets", exact: true })).toHaveAttribute("aria-pressed", "false");
  const after = Number((await canvas.getAttribute("aria-label"))!.match(/(\d+) nodes/)![1]);
  expect(after).toBeLessThan(before);

  await expect(page.getByRole("button", { name: /Zoom|Fit/ })).toHaveCount(0);   // no on-map zoom buttons
  await page.keyboard.press("/");
  await expect(page.getByLabel("Find a contract or wallet")).toBeFocused();
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test("the home page carries the Atlas section and links to the full map", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Every wallet and contract on QIE, mapped." })).toBeVisible();
  await page.getByRole("link", { name: "Open the full map →" }).click();
  await expect(page).toHaveURL(/\/atlas$/);
});
