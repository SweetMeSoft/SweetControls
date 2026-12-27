import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Panel buttons are pressed with the keyboard: Chromium can scroll the page when automation clicks inside
// a panel that has just opened, although it is already in view. The panel takes the focus shortly after
// opening, so tests wait for that before pressing keys.
test("sorts semantic headers, filters by multiple columns, and recovers from empty results", async ({ page }) => {
  await page.goto("/#all");
  const table = page.getByRole("table", { name: "Work orders" });
  const rows = table.locator("tbody tr");
  const hours = table.getByRole("button", { name: "Hours", exact: true });
  const hoursHeader = table.getByRole("columnheader", { name: /^Hours/ });
  await expect(rows).toHaveCount(8);
  await hours.press("Enter");
  await expect(hoursHeader).toHaveAttribute("aria-sort", "ascending");
  await expect(rows.first().locator("td").nth(6)).toHaveText("2");
  await hours.press("Enter");
  await expect(hoursHeader).toHaveAttribute("aria-sort", "descending");
  await expect(rows.first().locator("td").nth(6)).toHaveText("80");

  const search = page.getByRole("searchbox", { name: "Search work orders" });
  await page.locator("#records-team").selectOption("Finance");
  await table.getByRole("button", { name: "Filter status" }).click();
  await expect(page.getByRole("checkbox", { name: "Open" })).toBeFocused();
  await page.getByRole("checkbox", { name: "Blocked" }).press("Space");
  await page.getByRole("button", { name: "Apply", exact: true }).press("Enter");
  await search.fill("sao");
  expect(await rows.count()).toBeGreaterThan(0);
  await expect(rows.first()).toContainText("São Paulo");
  for (const row of await rows.all()) {
    await expect(row).toContainText("Finance");
    await expect(row).toContainText("Blocked");
  }

  await search.fill("Missing workspace");
  await expect(table).toContainText("No matching records.");
  await expect(page.getByRole("group", { name: "Work order pages" }).getByRole("button", { name: "Next page" })).toBeDisabled();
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
  await page.getByRole("group", { name: "Work order pages" }).getByRole("button", { name: "Next page" }).click();
  await expect(page.locator("#records-summary")).toHaveText("9–16 of 192 records");
  await all.check();
  await expect(page.locator("#records-selected")).toHaveText("9 selected");
  await page.getByRole("group", { name: "Work order pages" }).getByRole("button", { name: "Previous page" }).click();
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

test("header filters match sets, ranges, dates, and text, and can be cleared", async ({ page }) => {
  await page.goto("/#table");
  const table = page.getByRole("table", { name: "Work orders" });
  const rows = table.locator("tbody tr");
  const summary = page.locator("#records-summary");
  const status = table.getByRole("button", { name: "Filter status" });
  await status.click();
  await expect(page.getByRole("checkbox", { name: "Open" })).toBeFocused();
  await page.getByRole("checkbox", { name: "Open" }).press("Space");
  await page.getByRole("checkbox", { name: "Blocked" }).press("Space");
  expect((await new AxeBuilder({ page }).include(".records-panel").analyze()).violations).toEqual([]);
  await page.getByRole("button", { name: "Apply", exact: true }).press("Enter");
  await expect(status).toHaveAttribute("data-active", "");
  for (const text of await rows.locator("td:nth-child(6)").allTextContents()) expect(["Open", "Blocked"]).toContain(text);

  const hours = table.getByRole("button", { name: "Filter hours" });
  await hours.click();
  await expect(page.getByLabel("At least")).toBeFocused();
  await page.getByLabel("At least").fill("10");
  await page.getByLabel("At most").fill("20");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("At most")).toBeHidden();
  for (const text of await rows.locator("td:nth-child(7)").allTextContents()) {
    expect(Number(text)).toBeGreaterThanOrEqual(10);
    expect(Number(text)).toBeLessThanOrEqual(20);
  }

  await hours.click();
  await expect(page.getByLabel("At least")).toHaveValue("10");
  await expect(page.getByLabel("At least")).toBeFocused();
  await page.getByRole("dialog", { name: "Filter hours" }).getByRole("button", { name: "Clear", exact: true }).press("Enter");
  await status.click();
  await expect(page.getByRole("checkbox", { name: "Open" })).toBeFocused();
  await page.getByRole("dialog", { name: "Filter status" }).getByRole("button", { name: "Clear", exact: true }).press("Enter");
  await expect(status).not.toHaveAttribute("data-active");
  await expect(summary).toHaveText("1–8 of 192 records");

  await table.getByRole("button", { name: "Filter updated" }).click();
  await page.getByLabel("From", { exact: true }).fill("2026-12-20");
  await page.getByLabel("To", { exact: true }).fill("2026-12-22");
  await page.keyboard.press("Enter");
  await expect(rows).toHaveCount(3);
  await table.getByRole("button", { name: "Filter task" }).click();
  await page.getByLabel("Contains").fill("CARRIER");
  await page.keyboard.press("Enter");
  await expect(rows).toHaveCount(1);
});

test("expanded rows show details and stay open across pages", async ({ page }) => {
  await page.goto("/#table");
  const table = page.getByRole("table", { name: "Work orders" });
  const toggle = table.getByRole("button", { name: "Details for WO-1042" });
  await toggle.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(toggle).toBeFocused();
  await expect(table.locator(".sc-table-detail")).toContainText("Ashburn");
  expect((await new AxeBuilder({ page }).include(".records-panel").analyze()).violations).toEqual([]);
  await page.getByRole("group", { name: "Work order pages" }).getByRole("button", { name: "Next page" }).click();
  await expect(table.locator(".sc-table-detail")).toHaveCount(0);
  await page.getByRole("group", { name: "Work order pages" }).getByRole("button", { name: "Previous page" }).click();
  await expect(table.locator(".sc-table-detail")).toHaveCount(1);
  await toggle.click();
  await expect(table.locator(".sc-table-detail")).toHaveCount(0);
});

test("the export holds every matching row in order", async ({ page }) => {
  await page.goto("/#table");
  await page.locator("#records-team").selectOption("Finance");
  await page.getByRole("table", { name: "Work orders" }).getByRole("button", { name: "Hours", exact: true }).click();
  const waiting = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  const download = await waiting;
  expect(download.suggestedFilename()).toBe("work-orders.csv");
  const chunks = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk);
  const lines = Buffer.concat(chunks).toString("utf8").split("\r\n");
  expect(lines[0]).toBe("\ufeffOrder,Task,Team,Status,Hours,Updated");
  expect(lines).toHaveLength(65);
  const hours = lines.slice(1).map((line) => Number(line.split(",")[4]));
  expect(hours).toEqual([...hours].sort((a, b) => a - b));
});

test("virtual scrolling keeps few rows, reaches the end, and preserves focus", async ({ page }) => {
  await page.goto("/#table");
  const table = page.getByRole("table", { name: "Stock movements" });
  const scroller = page.locator(".movements-scroll");
  const rows = table.locator("tbody tr:not(.sc-table-spacer)");
  await expect(table).toHaveAttribute("aria-rowcount", "10001");
  await expect(rows.first()).toContainText("MV-00001");
  expect(await rows.count()).toBeLessThan(40);

  await scroller.scrollIntoViewIfNeeded();
  await scroller.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  await expect(rows.last()).toContainText("MV-10000");
  await expect(rows.last()).toBeInViewport();
  await expect(rows.last()).toHaveAttribute("aria-rowindex", "10001");
  expect(await rows.count()).toBeLessThan(40);

  await scroller.evaluate((element) => { element.scrollTop = 5000 * 41; });
  const kept = await scroller.evaluate(async (element) => {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const body = element.querySelector("tbody");
    const row = body.rows[12];
    element.scrollTop += 41 * 3;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const order = [...body.querySelectorAll("[aria-rowindex]")].map((item) => Number(item.getAttribute("aria-rowindex")));
    return { same: row.isConnected, ordered: order.every((value, index) => !index || value === order[index - 1] + 1) };
  });
  expect(kept).toEqual({ same: true, ordered: true });

  await page.getByRole("searchbox", { name: "Search movements" }).fill("MV-0999");
  await expect(rows).toHaveCount(10);
  await expect(page.locator("#movements-summary")).toHaveText("10 records");
  expect((await new AxeBuilder({ page }).include("#table").analyze()).violations).toEqual([]);
});

test("a standalone pager drives rows rendered elsewhere", async ({ page }) => {
  await page.goto("/#table");
  const pager = page.getByRole("navigation", { name: "Payment plan pages" });
  const rows = page.locator("#payments tr");
  const button = (name) => pager.getByRole("button", { name, exact: true });
  await expect(rows).toHaveCount(6);
  await expect(button("First page")).toBeDisabled();
  await expect(button("Previous page")).toBeDisabled();

  await button("Next page").press("Enter");
  await expect(rows.first()).toContainText("7");
  await expect(button("Next page")).toBeFocused();
  await button("Page 5").press("Enter");
  await expect(button("Page 5")).toBeFocused();
  await expect(button("Page 5")).toHaveAttribute("aria-current", "page");
  await expect(pager.locator(".sc-table-page")).toHaveText(["3", "4", "5", "6", "7"]);
  await button("Last page").press("Enter");
  await expect(rows.first()).toContainText("43");
  await expect(button("Last page")).toBeDisabled();
  await expect(button("Page 8")).toBeFocused();
  expect((await new AxeBuilder({ page }).include("#payments-pager").analyze()).violations).toEqual([]);

  await page.locator("#payments-year").selectOption("2027");
  await expect(pager.locator(".sc-table-page")).toHaveText(["1", "2"]);
  await expect(button("Page 2")).toHaveAttribute("aria-current", "page");
  await expect(rows.first()).toContainText("19");
});

test("a pager reports a corrected page, translates labels, and removes its buttons", async ({ page }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { enhancePager } = await import("/src/pager.js");
    const nav = document.createElement("nav");
    const calls = [];
    const pager = enhancePager(nav, {
      page: 3, pageSize: 8, total: 30, onChange: (value) => calls.push(value),
      messages: { next: "Página siguiente", page: (number) => `Página ${number}` },
    });
    const labels = [...nav.querySelectorAll("button")].map((button) => button.getAttribute("aria-label"));
    pager.update({ total: 40 });
    pager.update({ total: 10 });
    pager.update({ total: 0 });
    const disabled = nav.querySelectorAll(":disabled").length;
    const pages = nav.querySelectorAll(".sc-table-page").length;
    pager.destroy();
    return { calls, labels, disabled, pages, page: pager.page, left: nav.childElementCount };
  });
  expect(result).toEqual({
    calls: [1, 0], disabled: 4, pages: 1, page: 0, left: 0,
    labels: ["First page", "Previous page", "Página 1", "Página 2", "Página 3", "Página 4", "Página siguiente", "Last page"],
  });
});
