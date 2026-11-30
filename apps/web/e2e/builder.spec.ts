import { test, expect } from "@playwright/test";

const ROSKI_DEPLOYER = "0x656dcd8563eea4add1a60939f666d5e3725b9178";   // deployed BuildPassport, ValidatorNames, RoskiGate, RoskiDirectory, roski-demo

test("builder page shows its own live Atlas, opened on the builder", async ({ page }) => {
  await page.goto(`/builder/${ROSKI_DEPLOYER}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("0x656d…9178");
  const map = page.getByRole("img", { name: /Roski Atlas: \d+ nodes and \d+ links/ });
  await expect(map).toBeVisible();
  expect(Number((await map.getAttribute("aria-label"))!.match(/(\d+) nodes/)![1])).toBeGreaterThan(1);
  const panel = page.getByRole("complementary", { name: "Selected node" });
  await expect(panel).toContainText("0x656d…9178");
  await expect(panel).toContainText(/Relationships \(\d+\)/);
  await expect(page.getByText(/six spokes/i)).toHaveCount(0);   // the lattice is gone
  await expect(page.getByText("Nothing here is a rating.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test("builder with no known deployments says so with a 200; a malformed address is a 404", async ({ page }) => {
  const ok = await page.goto("/builder/0x000000000000000000000000000000000000dead");
  expect(ok!.status()).toBe(200);
  await expect(page.getByText("No contracts deployed by this address that Roski has seen.")).toBeVisible();
  const bad = await page.goto("/builder/0x1234");
  expect(bad!.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("That isn't a valid address");
});

test("contract pages link to their builder when the deployer is known", async ({ page }) => {
  await page.goto("/p/0x3c70e3ae2fc985bd41d47249a4668c8bc612b8c7");
  await page.getByRole("link", { name: "View builder" }).click();
  await expect(page).toHaveURL(new RegExp(`/builder/${ROSKI_DEPLOYER}$`));
});

test("every address page answers a malformed address with a real 404 and says why", async ({ page }) => {
  for (const p of ["/p/0xzz", "/check/abc", "/claim/0x12"]) {
    const r = await page.goto(p);
    expect(r!.status(), p).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("That is not a contract address.");
  }
});
