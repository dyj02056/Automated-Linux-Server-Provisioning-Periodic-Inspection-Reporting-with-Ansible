import { test } from "@playwright/test";
import path from "node:path";

const OUT = path.resolve(__dirname, "../../docs/img");

for (const [name, url] of [
  ["overview", "/"],
  ["inspections", "/inspections"],
  ["incidents", "/incidents"],
] as const) {
  test(`screenshot ${name}`, async ({ page }) => {
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(OUT, `dashboard-${name}.png`), fullPage: true });
  });
}
