import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("grouped search supports accents, keyboard selection, native validation, and reset", async ({ page }) => {
  await page.goto("/#all");
  const region = page.getByRole("combobox", { name: "Storage region" });
  await page.getByRole("button", { name: "Apply selection" }).click();
  await expect(region).toBeFocused();
  await expect(region).toHaveAttribute("aria-invalid", "true");

  await region.fill("sao");
  await expect(page.getByRole("group", { name: "Americas" })).toBeVisible();
  const saoPaulo = page.getByRole("option", { name: "São Paulo" });
  await region.press("ArrowDown");
  await expect(region).toHaveAttribute("aria-activedescendant", await saoPaulo.getAttribute("id"));
  await region.press("Enter");
  await expect(region).toHaveValue("São Paulo");
  await expect(region).not.toHaveAttribute("aria-invalid", "true");

  await page.getByRole("button", { name: "Apply selection" }).click();
  await expect(page.locator("#catalog-result")).toHaveText("Region: sa-east. Labels: observability.");
  await page.getByRole("button", { name: "Reset catalog" }).click();
  await expect(region).toHaveValue("");
});

test("multiple selection keeps native form values and can remove and clear selections", async ({ page }) => {
  await page.goto("/#all");
  const labels = page.getByRole("combobox", { name: "Project labels" });
  const catalog = page.locator("#catalog-form");

  await labels.fill("recovery");
  await page.getByRole("option", { name: "Backups" }).click();
  await expect(page.getByRole("option", { name: "Backups" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Remove Observability" }).click();

  const data = await catalog.evaluate((form) => new FormData(form).getAll("labels"));
  expect(data).toEqual(["backups"]);
  await labels.press("Escape");
  await expect(labels).toHaveAttribute("aria-expanded", "false");
  await page.getByRole("button", { name: "Clear selection" }).click();
  await expect(page.getByRole("button", { name: "Remove Backups" })).toHaveCount(0);
  await page.getByRole("button", { name: "Reset catalog" }).click();
  await expect(page.getByRole("button", { name: "Remove Observability" })).toBeVisible();
});

test("disabled options stay disabled and the open popup passes automated accessibility checks", async ({ page }) => {
  await page.goto("/#all");
  const region = page.getByRole("combobox", { name: "Storage region" });
  await region.fill("London");
  await expect(page.getByRole("option", { name: "London (maintenance)" })).toHaveAttribute("aria-disabled", "true");
  await region.press("ArrowDown");
  await expect(region).not.toHaveAttribute("aria-activedescendant", /.+/);
  await region.press("Enter");
  await expect(region).toHaveValue("London");
  expect((await new AxeBuilder({ page }).include("#catalog-form").analyze()).violations).toEqual([]);
  await region.press("Escape");
  await expect(region).toHaveValue("");
});

test("large option lists cap rendered matches and restore the native control on destroy", async ({ page }) => {
  await page.goto("/#all");
  await page.evaluate(async () => {
    const { enhanceCombobox } = await import("/src/combobox.js");
    const select = document.createElement("select");
    select.id = "large-options";
    select.setAttribute("aria-label", "Large catalog");
    select.add(new Option("Choose", ""));
    const fragment = document.createDocumentFragment();
    for (let index = 0; index < 5000; index++) {
      fragment.append(new Option(`Record ${index}`, String(index)));
    }
    select.append(fragment);
    document.querySelector("main").append(select);
    const instance = enhanceCombobox(select);
    const destroy = document.createElement("button");
    destroy.textContent = "Destroy large catalog";
    destroy.addEventListener("click", () => instance.destroy());
    select.after(destroy);
  });

  const catalog = page.getByRole("combobox", { name: "Large catalog" });
  await catalog.click();
  const list = page.getByRole("listbox", { name: "Suggestions" });
  await expect(list.getByRole("option")).toHaveCount(60);
  await expect(page.getByText("Showing 60 of 5000.", { exact: false })).toBeVisible();
  await catalog.fill("Record 4987");
  await expect(list.getByRole("option")).toHaveCount(1);
  await expect(list.getByRole("option", { name: "Record 4987" })).toBeVisible();
  await catalog.press("Escape");
  await page.getByRole("button", { name: "Destroy large catalog" }).click();
  await expect(page.locator("#large-options")).toBeVisible();
  await expect(page.locator("#large-options-search")).toHaveCount(0);
});

test("values, options, and disabled state changed from code appear without refresh", async ({ page }) => {
  await page.goto("/#all");
  const region = page.getByRole("combobox", { name: "Storage region" });
  const native = page.locator("#storage-region");
  await native.evaluate((select) => { select.value = "es-south"; });
  await expect(region).toHaveValue("Madrid");
  await native.evaluate((select) => { select.selectedIndex = 0; });
  await expect(region).toHaveValue("");
  await native.evaluate((select) => {
    select.add(new Option("Bogotá", "co-central"));
    select.options[select.options.length - 1].selected = true;
  });
  await expect(region).toHaveValue("Bogotá");
  await native.evaluate((select) => { select.selectedOptions[0].firstChild.data = "Bogotá D.C."; });
  await expect(region).toHaveValue("Bogotá D.C.");
  await native.evaluate((select) => { select.disabled = true; });
  await expect(region).toBeDisabled();

  await page.locator("#project-labels").evaluate((select) => {
    for (const option of select.options) option.selected = ["billing", "security"].includes(option.value);
  });
  await expect(page.locator("#catalog-form .sc-combobox-chip")).toHaveText(["Security ×", "Billing ×"]);

  const restored = await native.evaluate(async (select) => {
    const { enhanceCombobox } = await import("/src/combobox.js");
    enhanceCombobox(select).destroy();
    return Object.hasOwn(select, "value") || [...select.options].some((option) => Object.hasOwn(option, "selected"));
  });
  expect(restored).toBe(false);
});

test("the list opens above clipping ancestors and matches the control width", async ({ page }) => {
  await page.goto("/#all");
  await page.locator("#catalog-form").evaluate((form) => { form.style.overflow = "hidden"; });
  const region = page.getByRole("combobox", { name: "Storage region" });
  await region.click();
  const madrid = page.getByRole("option", { name: "Madrid" });
  await madrid.click();
  await expect(region).toHaveValue("Madrid");
  await region.click();
  const [control, popup] = await page.locator("#catalog-form .sc-combobox").first().evaluate((root) =>
    [".sc-combobox-control", ".sc-combobox-popup"].map((name) => root.querySelector(name).getBoundingClientRect().toJSON()));
  expect(Math.abs(control.width - popup.width)).toBeLessThan(2);
  expect(Math.abs(control.x - popup.x)).toBeLessThan(2);
});
