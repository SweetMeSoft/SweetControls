import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("menus support arrow keys, typeahead, disabled items, and focus return", async ({ page }) => {
  await page.goto("/#all");
  const button = page.getByRole("button", { name: "Export options" });
  await button.press("ArrowDown");
  const menu = page.getByRole("menu", { name: "Export options" });
  const excel = menu.getByRole("menuitem", { name: "Excel workbook" });
  const history = menu.getByRole("menuitem", { name: "Clear export history" });
  await expect(excel).toBeFocused();
  expect((await new AxeBuilder({ page }).include("#export-menu").analyze()).violations).toEqual([]);
  await page.keyboard.press("ArrowUp");
  await expect(history).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(menu.getByRole("menuitem", { name: "CSV file" })).toBeFocused();
  await page.keyboard.press("e");
  await expect(excel).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(button).toBeFocused();

  await button.click();
  await menu.getByRole("menuitem", { name: "CSV file" }).click();
  await expect(menu).toBeHidden();
  await expect(page.locator("#overlay-result")).toHaveText("Selected: CSV file.");
});

test("generated confirmations focus the safe choice, report the result, and clean up", async ({ page }) => {
  await page.goto("/#all");
  const trigger = page.getByRole("button", { name: "Delete workspace" });
  const dialog = page.getByRole("alertdialog", { name: "Delete this workspace?" });
  await trigger.press("Enter");
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("#overlay-result")).toHaveText("Nothing was deleted.");
  await expect(dialog).toHaveCount(0);
  await trigger.press("Enter");
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.locator("#overlay-result")).toHaveText("Workspace deleted (simulated).");
});
