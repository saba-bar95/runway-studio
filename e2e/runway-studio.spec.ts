import { expect, test } from "@playwright/test";

test.describe("Runway Studio workspace E2E", () => {
  test("loads hydrated workspace, edits ledger with undo/redo, switches views, and opens share board", async ({
    page,
  }) => {
    await page.goto("/");

    // Initial SSR-hydrated state renders scenarios and KPI cards
    await expect(
      page.getByRole("link", { name: /runway.*studio/i })
    ).toBeVisible();
    await expect(page.getByTestId("kpi-runway")).toBeVisible();
    await expect(page.getByTestId("kpi-ending-cash")).toBeVisible();

    // Switch currency to GEL and back to USD
    await page.getByTestId("currency-GEL").click();
    await expect(page.getByTestId("kpi-ending-cash")).toContainText("₾");
    await page.getByTestId("currency-USD").click();
    await expect(page.getByTestId("kpi-ending-cash")).toContainText("$");

    // Switch horizon to 60 months to verify virtualized ledger
    await page.getByTestId("horizon-60").click();
    await expect(page.getByTestId("kpi-ending-cash")).toContainText("(60m)");
    await page.getByTestId("horizon-24").click();

    // Create a temporary custom scenario so we leave seeded scenarios pristine
    await page.getByTestId("new-scenario-btn").click();
    await page.getByTestId("new-scenario-input").fill("E2E Test Scenario");
    await page.getByTestId("new-scenario-submit").click();
    await expect(
      page.getByRole("heading", { name: "E2E Test Scenario" })
    ).toBeVisible();

    // Inline edit Month 2 revenue cell in TanStack Table ledger
    const cellBtn = page.getByTestId("cell-2-revenue");
    const originalText = await cellBtn.textContent();
    await cellBtn.click();

    const cellInput = page.getByTestId("cell-input-2-revenue");
    await cellInput.fill("95000");
    await cellInput.press("Enter");

    await expect(page.getByTestId("cell-2-revenue")).toContainText("$95,000");

    // Undo restores previous value; Redo brings back $95,000
    await page.getByTestId("undo-btn").click();
    await expect(page.getByTestId("cell-2-revenue")).toHaveText(
      originalText ?? ""
    );

    await page.getByTestId("redo-btn").click();
    await expect(page.getByTestId("cell-2-revenue")).toContainText("$95,000");

    // Open Sensitivity Matrix view
    await page.getByTestId("view-tab-sensitivity").click();
    await expect(
      page.getByText("Growth × Churn Runway Sensitivity")
    ).toBeVisible();

    // Open Notes drawer and post a note
    await page.getByTestId("open-comments-btn").click();
    await expect(page.getByTestId("comments-drawer")).toBeVisible();
    await page
      .getByTestId("comment-body-input")
      .fill("Verified runway sensitivity in Playwright E2E.");
    await page.getByTestId("comment-submit-btn").click();
    await expect(
      page.getByText("Verified runway sensitivity in Playwright E2E.")
    ).toBeVisible();
    await page.getByRole("button", { name: "Close comments" }).click();

    // Open read-only shareable board link in a second tab and verify SSR content
    const shareHref = await page
      .getByTestId("open-share-link")
      .getAttribute("href");
    expect(shareHref).toMatch(/^\/share\//);

    const sharePage = await page.context().newPage();
    await sharePage.goto(shareHref!);
    await expect(sharePage.getByText("Live Read-Only Board")).toBeVisible();
    await expect(
      sharePage.getByRole("heading", { name: "E2E Test Scenario" })
    ).toBeVisible();
    await sharePage.close();

    // Clean up temporary scenario
    await page.getByTestId("delete-scenario-btn").click();
    await expect(
      page.getByRole("heading", { name: "E2E Test Scenario" })
    ).not.toBeVisible();
  });
});
