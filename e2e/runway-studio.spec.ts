import { expect, test } from "@playwright/test";

test.describe("Runway Studio workspace E2E", () => {
  test("loads hydrated workspace, validates number inputs, edits ledger with undo/redo, and opens share board", async ({
    page,
  }) => {
    await page.goto("/");

    // Initial SSR-hydrated state renders scenarios, KPI cards, and ledger rows immediately
    await expect(
      page.getByRole("link", { name: /runway studio/i })
    ).toBeVisible();
    await expect(page.getByTestId("kpi-runway")).toBeVisible();
    await expect(page.getByTestId("kpi-ending-cash")).toBeVisible();
    await expect(page.getByTestId("cell-1-revenue")).toBeVisible();

    // Verify How It Works modal opens and closes on Escape
    await page.getByTestId("how-it-works-btn").click();
    await expect(page.getByTestId("how-it-works-modal")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("how-it-works-modal")).not.toBeVisible();

    // Verify KPI formula tooltip
    await page.getByTestId("kpi-info-runway").click();
    await expect(
      page.getByText(/linearly interpolated within the cash-out month/i)
    ).toBeVisible();

    // Verify Insights Panel + 1-click stress-test + Undo
    await expect(page.getByTestId("insights-panel")).toBeVisible();
    await page.getByTestId("stress-opex-btn").click();
    await expect(page.getByTestId("workspace-toast")).toContainText(
      "Simulated OpEx"
    );
    await page.getByTestId("undo-btn").click();

    // Open Compare All board summary table
    await page.getByTestId("view-tab-compare").click();
    await expect(page.getByTestId("scenario-comparison-table")).toBeVisible();
    await page.getByTestId("view-tab-overview").click();

    // Switch currency to GEL and back to USD
    await page.getByTestId("currency-GEL").click();
    await expect(page.getByTestId("kpi-ending-cash")).toContainText("₾");
    await page.getByTestId("currency-USD").click();
    await expect(page.getByTestId("kpi-ending-cash")).toContainText("$");

    // Switch horizon to 60 months to verify virtualized ledger
    await page.getByTestId("horizon-60").click();
    await expect(page.getByTestId("kpi-ending-cash")).toContainText("(60m)");
    await page.getByTestId("horizon-24").click();

    // Create a temporary custom scenario so seeded scenarios stay pristine
    await page.getByTestId("new-scenario-btn").click();
    await page.getByTestId("new-scenario-input").fill("E2E Test Scenario");
    await page.getByTestId("new-scenario-submit").click();
    await expect(
      page.getByRole("heading", { name: "E2E Test Scenario" })
    ).toBeVisible();

    // Verify direct numeric assumption input can be cleared & typed cleanly without leading-zero trap
    const mrrInput = page.getByTestId("slider-starting-mrr-input");
    await mrrInput.click();
    await mrrInput.fill("");
    await expect(mrrInput).toHaveValue("");
    await mrrInput.fill("45000");
    await mrrInput.press("Enter");
    await expect(mrrInput).toHaveValue("45,000");
    await expect(page.getByTestId("cell-1-revenue")).toContainText("$45,000");

    // Verify Planned Event form number inputs clear cleanly without snapping to "0"
    await page.getByTestId("add-event-toggle").click();
    await page.getByTestId("event-label-input").fill("QA Automation Lead");
    const monthInput = page.getByTestId("event-month-input");
    await monthInput.fill("");
    await expect(monthInput).toHaveValue("");
    await monthInput.fill("5");
    const amtInput = page.getByTestId("event-amount-input");
    await amtInput.fill("");
    await expect(amtInput).toHaveValue("");
    await amtInput.fill("8500");
    await page.getByTestId("event-submit-btn").click();
    await expect(
      page.getByText("QA Automation Lead").first()
    ).toBeVisible();

    // Verify Escape cancels inline ledger cell edit without committing
    const cellBtn = page.getByTestId("cell-2-revenue");
    const originalText = await cellBtn.textContent();
    await cellBtn.click();
    const cellInput = page.getByTestId("cell-input-2-revenue");
    await cellInput.fill("123456");
    await cellInput.press("Escape");
    await expect(page.getByTestId("cell-2-revenue")).toHaveText(
      originalText ?? ""
    );

    // Inline edit Month 2 revenue cell and verify Undo / Redo
    await cellBtn.click();
    await page.getByTestId("cell-input-2-revenue").fill("95000");
    await page.getByTestId("cell-input-2-revenue").press("Enter");
    await expect(page.getByTestId("cell-2-revenue")).toContainText("$95,000");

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
      .fill("Verified number inputs and sensitivity matrix in E2E.");
    await page.getByTestId("comment-submit-btn").click();
    await expect(
      page.getByText("Verified number inputs and sensitivity matrix in E2E.")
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

    // Clean up temporary scenario via 2-step delete confirmation
    await page.getByTestId("delete-scenario-btn").click();
    await page.getByTestId("confirm-delete-scenario-btn").click();
    await expect(
      page.getByRole("heading", { name: "E2E Test Scenario" })
    ).not.toBeVisible();
  });
});
