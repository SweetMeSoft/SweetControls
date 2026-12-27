import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("the calendar follows min, disabled days, and keyboard navigation and returns focus", async ({ page }) => {
  await page.goto("/#all");
  const input = page.getByLabel("Due date");
  const button = page.locator("#due-date + .sc-date-button");
  await page.evaluate(() => {
    window.changes = [];
    document.querySelector("#due-date").addEventListener("change", (event) => window.changes.push(event.target.value));
  });

  await button.press("Enter");
  const calendar = page.getByRole("dialog", { name: "Choose date" });
  await expect(calendar.getByRole("button", { name: "Wednesday, March 18, 2026" })).toBeFocused();
  await expect(calendar.locator("[aria-selected='true']")).toHaveText("18");
  expect((await new AxeBuilder({ page }).include(".sc-calendar").analyze()).violations).toEqual([]);

  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("PageUp");
  await expect(calendar.getByRole("button", { name: "Thursday, February 26, 2026" })).toBeFocused();
  await page.keyboard.press("End");
  await expect(calendar.getByRole("button", { name: "Saturday, February 28, 2026" })).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Enter");
  await expect(calendar).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(calendar).toBeHidden();
  await expect(input).toHaveValue("2026-02-27");
  await expect(button).toBeFocused();
  expect(await page.evaluate(() => window.changes)).toEqual(["2026-02-27"]);

  await button.press("Enter");
  await expect(calendar.getByRole("button", { name: "Friday, February 27, 2026" })).toBeFocused();
  await page.keyboard.press("Shift+PageUp");
  await expect(calendar.getByRole("button", { name: "Saturday, January 10, 2026" })).toBeFocused();
  await expect(calendar.getByRole("button", { name: "Previous month" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(calendar).toBeHidden();
  await expect(input).toHaveValue("2026-02-27");
});

test("the calendar localizes, clears, follows the disabled state, and is removable", async ({ page }) => {
  await page.goto("/#all");
  const input = page.locator("#start-date");
  const button = page.locator("#start-date + .sc-date-button");
  await input.fill("2024-02-29");
  await button.click();
  const calendar = page.getByRole("dialog", { name: "Elegir fecha" });
  await expect(calendar.getByText("febrero de 2024")).toBeVisible();
  await calendar.getByRole("button", { name: "Año siguiente" }).click();
  await expect(calendar.locator("[tabindex='0']")).toHaveText("28");
  await calendar.getByRole("button", { name: "Borrar" }).click();
  await expect(input).toHaveValue("");

  await input.evaluate((element) => { element.disabled = true; });
  await expect(button).toBeDisabled();
  await input.evaluate(async (element) => {
    const { enhanceDatePicker } = await import("/src/datepicker.js");
    enhanceDatePicker(element).destroy();
  });
  await expect(button).toHaveCount(0);
  await expect(input).toBeVisible();
});
