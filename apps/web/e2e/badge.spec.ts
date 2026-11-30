import { test, expect } from "@playwright/test";

const DEMO = "0x96466aff3fd5602cea0563bec105e049a56feae0";   // roski-demo, owner-verified on mainnet

test("site /badge/<address>.svg answers SVG for claimed and unclaimed; /p shows it with a copyable embed", async ({ page, request }) => {
  for (const [addr, text] of [[DEMO, "roski-demo · owner-verified"], ["0x" + "7".repeat(40), "unnamed"]] as const) {
    const r = await request.get(`/badge/${addr}.svg`);
    expect(r.status()).toBe(200);
    expect(r.headers()["content-type"]).toMatch(/^image\/svg\+xml/);
    expect(r.headers()["cache-control"]).toBe("public, max-age=60, s-maxage=300");
    expect(await r.text()).toContain(`>${text}</text>`);
  }
  expect((await request.get("/badge/not-an-address.svg")).status()).toBe(400);
  await page.goto(`/p/${DEMO}`);
  const img = page.getByTestId("badge-preview");
  await img.scrollIntoViewIfNeeded();
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByText(`/badge/${DEMO}.svg)](`)).toBeVisible();
});
