import { test } from "@playwright/test";
import path from "node:path";

const OUT = path.resolve(__dirname, "../../docs/img");

for (const [name, url] of [
  ["overview", "/"],
  ["inspections", "/inspections"],
  ["incidents", "/incidents"],
  ["incident-detail", "/incidents/disk-full"],
] as const) {
  test(`screenshot ${name}`, async ({ page }) => {
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(OUT, `dashboard-${name}.png`), fullPage: true });
  });
}

// 모바일(375px) 대표 화면
test("screenshot mobile", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  for (const [name, url] of [["overview", "/"], ["incident-detail", "/incidents/disk-full"]] as const) {
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(OUT, `dashboard-mobile-${name}.png`), fullPage: true });
  }
  await ctx.close();
});
