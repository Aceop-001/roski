import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { CLAIM_URL } from "./env";

/** §15: axe, zero critical on all 17 pages in both themes. Serious findings are reported too (and expected to be zero). */
test("axe: zero critical (and zero serious) on all 15 pages, light and dark", async ({ page }) => {
  test.setTimeout(400_000);
  await page.goto("/explore");
  const first = (await page.locator('a[href^="/p/0x"]').first().getAttribute("href"))!.slice(3);
  const pages = ["/", "/explore", `/p/${first}`, `/check/${first}`, `${CLAIM_URL}/claim/${first}`, "/atlas", "/directory", "/directory?filter=all", "/directory?filter=endorsed", "/learn", "/learn/proxy-upgrades", "/launch", "/builder/0x656dcd8563eea4add1a60939f666d5e3725b9178", "/docs", "/docs/architecture", "/docs/security", "/docs/legal", "/status"];
  const report: Record<string, { critical: string[]; serious: string[] }> = {};
  for (const scheme of ["light", "dark"] as const) for (const url of pages) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(url);
    await page.waitForLoadState("load");
    // the home hero fades in (GSAP, ~0.8 s); audit the settled page, not a mid-animation frame
    // audit the settled page: wait until every running animation (hero CSS stagger, transitions) has finished
    // finite animations only: the redesign has deliberate endless loops (live pulse, beam lights, shimmer) that never finish,
    // and scroll-driven ones (animation-timeline: view()) that follow the scroll position rather than a clock
    // scroll-reveal entrances fade in when scrolled to; axe scrolls while it audits, which would catch them mid-fade.
    // Show every entrance up front so the audit sees what a reader sees once each one has arrived.
    await page.evaluate(() => document.querySelectorAll(".reveal").forEach((el) => el.setAttribute("data-in", "")));
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState === "finished" || a.effect?.getTiming().iterations === Infinity || !(a.timeline instanceof DocumentTimeline)), undefined, { timeout: 10_000 });
    const res = await new AxeBuilder({ page: page as never }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    report[`${scheme} ${url.replace(CLAIM_URL, "[claim]").replace(first, "<addr>")}`] = {
      critical: res.violations.filter((v) => v.impact === "critical").map((v) => `${v.id} ×${v.nodes.length}`),
      serious: res.violations.filter((v) => v.impact === "serious").map((v) => `${v.id} ×${v.nodes.length}`),
    };
    for (const v of res.violations.filter((x) => x.impact === "serious" || x.impact === "critical"))
      for (const n of v.nodes.slice(0, 6)) console.log(`  ${scheme} ${url.replace(CLAIM_URL, "[claim]")} ${v.id}: ${n.target.join(" ")} | ${(n.any[0]?.message ?? "").slice(0, 150)}`);
  }
  console.log(JSON.stringify(report, null, 1));
  expect(Object.values(report).flatMap((r) => r.critical)).toEqual([]);
  expect(Object.values(report).flatMap((r) => r.serious)).toEqual([]);
});
