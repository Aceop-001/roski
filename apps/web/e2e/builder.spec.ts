import { test, expect } from "@playwright/test";

const ROSKI_DEPLOYER = "0x656dcd8563eea4add1a60939f666d5e3725b9178";   // deployed BuildPassport, ValidatorNames, RoskiGate, RoskiDirectory, roski-demo

test("builder page draws the lattice with plates only (no circles), keyboard-focusable and labelled", async ({ page }) => {
  await page.goto(`/builder/${ROSKI_DEPLOYER}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("0x656d…9178");
  const lattice = page.locator("svg[role=group]");
  await expect(lattice).toBeVisible();
  expect(await lattice.locator("circle, ellipse").count()).toBe(0);
  const plates = lattice.locator("a");
  expect(await plates.count()).toBeGreaterThan(0);
  await expect(plates.first()).toHaveAttribute("aria-label", /^.+, (owner-verified|self-declared|unnamed), \d+ transactions?$/);
  await plates.first().focus();
  await expect(page.getByRole("tooltip")).toBeVisible();
  await expect(page.getByText("Nothing here is a rating.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test("builder with no contracts shows a dashed core and a 200; a malformed address is a 404", async ({ page }) => {
  const ok = await page.goto("/builder/0x000000000000000000000000000000000000dead");
  expect(ok!.status()).toBe(200);
  await expect(page.locator("svg[role=group] polygon[stroke-dasharray]")).toHaveCount(1);
  await expect(page.locator("svg[role=group] a")).toHaveCount(0);
  const bad = await page.goto("/builder/0x1234");
  expect(bad!.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("That isn't a valid address");
});

test("contract pages link to their builder when the deployer is known", async ({ page }) => {
  await page.goto("/p/0x3c70e3ae2fc985bd41d47249a4668c8bc612b8c7");
  await page.getByRole("link", { name: "View builder" }).click();
  await expect(page).toHaveURL(new RegExp(`/builder/${ROSKI_DEPLOYER}$`));
});
