import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("sorts semantic headers, filters by multiple columns, and recovers from empty results", async ({ page }) => {
  await page.goto("/#all");
  const table = page.getByRole("table", { name: "Work orders" });
  const rows = table.locator("tbody tr");
  const hours = table.getByRole("button", { name: "Hours", exact: true });
  const hoursHeader = table.getByRole("columnheader", { name: "Hours", exact: true });
  await expect(rows).toHaveCount(8);
  await hours.press("Enter");
  await expect(hoursHeader).toHaveAttribute("aria-sort", "ascending");
  await expect(rows.first().locator("td").nth(5)).toHaveText("2");
  await hours.press("Enter");
  await expect(hoursHeader).toHaveAttribute("aria-sort", "descending");
  await expect(rows.first().locator("td").nth(5)).toHaveText("80");

  const search = page.getByRole("searchbox", { name: "Search work orders" });
  await page.locator("#records-team").selectOption("Finance");
  await page.locator("#records-status").selectOption("Blocked");
  await search.fill("sao");
  expect(await rows.count()).toBeGreaterThan(0);
  await expect(rows.first()).toContainText("São Paulo");
  for (const row of await rows.all()) {
    await expect(row).toContainText("Finance");
    await expect(row).toContainText("Blocked");
  }

  await search.fill("Missing workspace");
  await expect(table).toContainText("No matching records.");
  await expect(page.getByRole("button", { name: "Next page" })).toBeDisabled();
  await search.clear();
  await expect(table).not.toContainText("No matching records.");
});

test("row selection persists across pages and the table limits rendered rows", async ({ page }) => {
  await page.goto("/#all");
  const table = page.getByRole("table", { name: "Work orders" });
  const first = table.getByRole("checkbox", { name: "Select WO-1042" });
  const all = table.getByRole("checkbox", { name: "Select this page" });
  await first.check();
  await expect(all).toHaveJSProperty("indeterminate", true);
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.locator("#records-summary")).toHaveText("9–16 of 192 records");
  await all.check();
  await expect(page.locator("#records-selected")).toHaveText("9 selected");
  await page.getByRole("button", { name: "Previous page" }).click();
  await expect(first).toBeChecked();
  await expect(all).toHaveJSProperty("indeterminate", true);
  await page.getByRole("button", { name: "Clear row selection" }).click();
  await expect(first).not.toBeChecked();
  await page.getByLabel("Rows per page").selectOption("16");
  await expect(table.locator("tbody tr")).toHaveCount(16);
  await expect(page.locator("#records-summary")).toHaveText("1–16 of 192 records");
});

test("the remote playground shows loading and filters on the requested page", async ({ page }) => {
  await page.goto("/#all");
  const table = page.getByRole("table", { name: "Work orders" });
  await page.getByRole("switch", { name: "Simulate remote data" }).press("Space");
  await expect(table).toHaveAttribute("aria-busy", "true");
  await expect(table).toContainText("Loading records…");
  await page.getByRole("searchbox", { name: "Search work orders" }).fill("WO-1047");
  await expect(table.locator("tbody tr")).toHaveCount(1);
  await expect(table).toContainText("WO-1047");
  await expect(table).not.toHaveAttribute("aria-busy", "true");
  await expect(page.locator("#records-summary")).toHaveText("1–1 of 1 records");
  expect((await new AxeBuilder({ page }).include(".records-panel").analyze()).violations).toEqual([]);
});

test("late remote responses cannot overwrite a newer page and failures can be retried", async ({ page }) => {
  await page.goto("/#all");
  await page.evaluate(async () => {
    const { enhanceTable } = await import("/src/table.js");
    const fixture = document.createElement("section");
    fixture.innerHTML = '<input aria-label="Remote race search"><table aria-label="Remote race results"><thead><tr><th>Result</th></tr></thead><tbody></tbody></table><button type="button" hidden>Retry remote load</button>';
    document.querySelector("main").append(fixture);
    const requests = [];
    window.sweetTableRequests = requests;
    enhanceTable(fixture.querySelector("table"), {
      columns: [{ key: "name" }],
      searchDelay: 0,
      controls: { search: fixture.querySelector("input"), retry: fixture.querySelector("button") },
      load: (query) => new Promise((resolve, reject) => requests.push({ query, resolve, reject })),
    });
  });
  const table = page.getByRole("table", { name: "Remote race results" });
  await page.getByRole("textbox", { name: "Remote race search" }).fill("new");
  const state = await page.evaluate(() => {
    const requests = window.sweetTableRequests;
    const latest = requests.at(-1);
    const older = requests.slice(0, -1);
    latest.resolve({ rows: [{ name: "Latest result" }], total: 1 });
    for (const stale of older) stale.resolve({ rows: [{ name: "Stale result" }], total: 1 });
    return { search: latest.query.search, older: older.length, aborted: older.every(({ query }) => query.signal.aborted) };
  });
  expect(state.search).toBe("new");
  expect(state.older).toBeGreaterThan(0);
  expect(state.aborted).toBe(true);
  await expect(table).toContainText("Latest result");
  await expect(table).not.toContainText("Stale result");

  await page.getByRole("textbox", { name: "Remote race search" }).fill("retry");
  await page.evaluate(() => window.sweetTableRequests.at(-1).reject(new Error("Offline")));
  await expect(table).toContainText("Records could not be loaded.");
  await page.getByRole("button", { name: "Retry remote load" }).click();
  await page.evaluate(() => window.sweetTableRequests.at(-1).resolve({ rows: [{ name: "Recovered" }], total: 1 }));
  await expect(table).toContainText("Recovered");
});

test("numbered pages follow the current page and keep keyboard focus", async ({ page }) => {
  await page.goto("/#all");
  const pages = page.getByRole("group", { name: "Page numbers" });
  await expect(pages.getByRole("button")).toHaveText(["1", "2", "3", "4", "5"]);
  await pages.getByRole("button", { name: "Page 5" }).press("Enter");
  await expect(pages.getByRole("button")).toHaveText(["3", "4", "5", "6", "7"]);
  await expect(pages.getByRole("button", { name: "Page 5" })).toBeFocused();
  await expect(pages.getByRole("button", { name: "Page 5" })).toHaveAttribute("aria-current", "page");
  await expect(page.locator("#records-summary")).toHaveText("33–40 of 192 records");
  await page.getByRole("searchbox", { name: "Search work orders" }).fill("WO-1047");
  await expect(pages.getByRole("button")).toHaveText(["1"]);
});
