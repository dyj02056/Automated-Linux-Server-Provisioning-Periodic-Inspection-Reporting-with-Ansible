import { expect, test, type Page } from "@playwright/test";

function trackConsole(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  return errors;
}

test("Overview renders hero, architecture diagram, alerts", async ({ page }) => {
  const errors = trackConsole(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("서버 3대");
  await expect(page.getByRole("img", { name: /3대 서버 아키텍처/ })).toBeVisible();
  await expect(page.getByRole("img", { name: /하드닝·헬스 점수/ })).toBeVisible();
  await expect(page.getByTestId("alerts").locator("li").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("Inspections: run selector, gauges, filter", async ({ page }) => {
  const errors = trackConsole(page);
  await page.goto("/inspections");
  await expect(page.getByTestId("server-cards").locator("article")).toHaveCount(3);
  await expect(page.getByRole("img", { name: /점검 점수 추이|추이/ }).first()).toBeVisible();
  const rows = page.locator("table.checks tbody tr");
  await expect(rows).toHaveCount(27);
  await page.getByTestId("filter-CRIT").click();
  await expect(rows).toHaveCount(2);
  await page.getByTestId("filter-ALL").click();
  await page.getByTestId("run-select").selectOption({ index: 0 });
  await page.getByTestId("filter-CRIT").click();
  await expect(page.getByText("해당 상태의 항목이 없습니다.")).toBeVisible();
  expect(errors).toEqual([]);
});

test("Incidents list shows 10 cards and links to detail with 4-step stepper", async ({ page }) => {
  const errors = trackConsole(page);
  await page.goto("/incidents");
  await expect(page.getByTestId("incident-card")).toHaveCount(10);
  await page.getByTestId("incident-card").first().click();
  await expect(page).toHaveURL(/\/incidents\/disk-full$/);
  await expect(page.getByTestId("step")).toHaveCount(4);
  await expect(page.getByRole("heading", { name: "원인 분석" })).toBeVisible();
  await expect(page.getByText("bash faults/01-disk-full/inject.sh")).toBeVisible();
  await expect(page.getByRole("link", { name: /런북 열기/ })).toHaveAttribute("href", /runbooks\/RCA-01-disk-full\.md$/);
  expect(errors).toEqual([]);
});

test("every incident detail route renders", async ({ page }) => {
  const errors = trackConsole(page);
  await page.goto("/incidents");
  const hrefs = await page.getByTestId("incident-card").evaluateAll((els) => els.map((e) => e.getAttribute("href")!));
  expect(hrefs).toHaveLength(10);
  for (const h of hrefs) {
    await page.goto(h);
    await expect(page.getByTestId("step")).toHaveCount(4);
  }
  expect(errors).toEqual([]);
});
