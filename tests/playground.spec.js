import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: "reduce" }));

test("views open one at a time from the menu, the address, and nested links", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".view:visible")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Getting started");
  await page.getByRole("tab", { name: "Angular" }).click();
  await expect(page.locator("#start-angular")).toContainText("afterNextRender");

  await page.getByRole("link", { name: "Data table" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Data table");
  await expect(page.getByRole("link", { name: "Data table" })).toHaveAttribute("aria-current", "page");
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Getting started");

  await page.goto("/#delivery-panel");
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Example form");
  await expect(page.locator("#delivery-panel")).toBeVisible();
});

test("floating labels rest and rise for every control in each variant", async ({ page }) => {
  await page.goto("/#float");
  const offset = (id) => page.locator(`#float-demo .sc-float:has(#${id}) > .sc-label`).evaluate((label) =>
    label.getBoundingClientRect().top - label.parentElement.getBoundingClientRect().top);

  for (const variant of ["On the border", "Over the field", "Inside the field"]) {
    await page.locator("#float-variant").getByText(variant).click();
    for (const id of ["float-company", "float-city", "float-warehouse", "float-cities", "float-email", "float-notes"]) {
      const contact = await offset("float-contact");
      expect(await offset(id), `${id} rests: ${variant}`).toBeGreaterThan(contact + 5);
      await page.locator(`#${id}-search`).or(page.locator(`#${id}:visible`)).first().focus();
      expect(Math.abs(await offset(id) - contact), `${id} rises: ${variant}`).toBeLessThan(3);
    }
    await page.keyboard.press("Escape");
  }

  await page.locator("#float-city").selectOption("Cali");
  await page.locator("#float-warehouse-search").fill("med");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await page.locator("#float-cities-search").click();
  await page.getByRole("listbox").getByRole("option", { name: "Bogotá" }).click();
  await page.locator("#float-notes").focus();
  const raised = await offset("float-contact");
  for (const id of ["float-city", "float-warehouse", "float-cities"]) {
    expect(Math.abs(await offset(id) - raised), `${id} stays raised with a value`).toBeLessThan(3);
  }
  expect((await new AxeBuilder({ page }).include("#float").analyze()).violations).toEqual([]);
});

test("custom colors recolor controls, export CSS, and persist", async ({ page }) => {
  await page.goto("/#theming");
  const primary = page.getByRole("button", { name: "Brand button" });
  await page.locator("#color-accent").fill("#7c3aed");
  await expect(page.locator("#palette")).toHaveValue("custom");
  await page.locator("#theme").selectOption("light");
  await expect(primary).toHaveCSS("background-color", "rgb(124, 58, 237)");
  await expect(page.locator("#palette-css")).toContainText("--sc-accent: light-dark(#7c3aed,");
  for (const mode of ["light", "dark"]) {
    await page.locator("#theme").selectOption(mode);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }

  await page.locator("#theme").selectOption("light");
  await page.reload();
  await expect(primary).toHaveCSS("background-color", "rgb(124, 58, 237)");
  await page.locator("#palette").selectOption("teal");
  await expect(primary).toHaveCSS("background-color", "rgb(15, 118, 110)");
});
