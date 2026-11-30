// Captures the live roski.xyz screens the demo uses, at 2x for crisp pans and zooms. Run: node capture/capture.cjs
const { chromium } = require("playwright");
const OUT = process.argv[2];
const SITE = "https://roski.xyz";
const shots = [
  // name, path, theme, action
  ["home", "/", "dark", null],
  ["check", "/check/0x96466aff3fd5602cea0563bec105e049a56feae0", "dark", null],
  ["atlas", "/atlas", "dark", async (pg) => { await pg.evaluate(() => window.scrollTo(0, 430)); await pg.waitForTimeout(3500); }],
  ["directory", "/directory?filter=verified", "dark", null],
  ["profile", "/p/0x96466aff3fd5602cea0563bec105e049a56feae0", "dark", null],
  ["weigh", "/docs/architecture", "dark", async (pg) => {
    const s = pg.locator("section[aria-labelledby=endorse]"); await s.scrollIntoViewIfNeeded();
    await pg.evaluate(() => { const el = document.querySelector("section[aria-labelledby=endorse] figure:nth-of-type(2)"); if (el) window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 80); });
    await pg.waitForTimeout(800);
    await s.getByRole("button", { name: /^Fresh wallet/ }).click(); await pg.waitForTimeout(2200);
  }],
  ["learn", "/learn/fake-token-contracts", "dark", async (pg) => {
    const d = pg.locator("section[aria-labelledby=try-it]");
    await d.getByRole("button", { name: /Wrapped QIE/ }).first().click(); await pg.waitForTimeout(600);
    await pg.evaluate(() => { const el = document.querySelector("section[aria-labelledby=try-it]"); window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 120); });
    await pg.waitForTimeout(600);
  }],
  ["docs", "/docs", "dark", null],
];
(async () => {
  const b = await chromium.launch();
  for (const [name, path, theme, act] of shots) {
    const ctx = await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2, reducedMotion: "no-preference" });
    await ctx.addInitScript((t) => { try { localStorage.setItem("roski-theme", t); } catch {} }, theme);
    const pg = await ctx.newPage();
    await pg.goto(SITE + path, { waitUntil: "networkidle" });
    await pg.addStyleTag({ content: "html,body,*{cursor:none!important} [data-cursor] *{cursor:none!important}" });
    await pg.waitForTimeout(2500);
    if (act) await act(pg);
    await pg.mouse.move(-10, -10);
    await pg.screenshot({ path: `${OUT}/${name}.png` });
    console.log(name, "ok");
    await ctx.close();
  }
  await b.close();
})();
