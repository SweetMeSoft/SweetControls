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

test("remote suggestions load on demand, keep the choice, and ignore late answers", async ({ page }) => {
  await page.goto("/#selects");
  const customer = page.getByRole("combobox", { name: "Customer" });
  await customer.click();
  await expect(page.getByRole("status").filter({ hasText: "Loading options…" })).toBeVisible();
  await expect(page.getByRole("option", { name: "Laura Peña 0001" })).toBeVisible();
  await customer.fill("gomez 0021");
  const match = page.getByRole("option", { name: "Laura Gómez 0021" });
  await expect(match).toBeVisible();
  await expect(page.getByRole("listbox").getByRole("option")).toHaveCount(1);
  await customer.press("ArrowDown");
  await customer.press("Enter");
  await expect(customer).toHaveValue("Laura Gómez 0021");
  await expect(page.locator("#customer")).toHaveValue("21");
  await customer.fill("nobody");
  await expect(page.getByText("No matching options.")).toBeVisible();
  await customer.press("Escape");
  await expect(customer).toHaveValue("Laura Gómez 0021");
  await expect(page.locator("#customer")).toHaveValue("21");

  const outcome = await page.evaluate(async () => {
    const { enhanceCombobox } = await import("/src/combobox.js");
    const field = document.createElement("div");
    field.innerHTML = '<label for="race">Race</label><select id="race"></select>';
    document.querySelector("#selects").append(field);
    const calls = [];
    const select = field.querySelector("select");
    const instance = enhanceCombobox(select, {
      delay: 0,
      load: (text, { signal }) => new Promise((resolve, reject) => calls.push({ text, signal, resolve, reject })),
    });
    const input = field.querySelector("input");
    const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
    for (const text of ["a", "ab"]) {
      input.value = text;
      input.dispatchEvent(new Event("input"));
      await settle();
    }
    calls[1].resolve([{ value: 2, label: "Newer" }]);
    calls[0].resolve([{ value: 1, label: "Older" }]);
    await settle();
    const shown = [...field.querySelectorAll("[role=option]")].map((option) => option.textContent);
    const untouched = select.value;
    input.value = "abc";
    input.dispatchEvent(new Event("input"));
    await settle();
    calls[2].reject(new Error("Offline"));
    await settle();
    const failure = field.querySelector("[role=status]").textContent;
    instance.destroy();
    return { shown, untouched, aborted: calls[0].signal.aborted, failure, options: select.options.length };
  });
  expect(outcome).toEqual({ shown: ["Newer"], untouched: "", aborted: true, failure: "Options could not be loaded.", options: 1 });
});

test("select all covers every match and long selections collapse into a count", async ({ page }) => {
  await page.goto("/#selects");
  const labels = page.getByRole("combobox", { name: "Project labels" });
  await labels.fill("product");
  await page.getByRole("button", { name: "Select all" }).click();
  const values = () => page.locator("#project-labels").evaluate((select) => [...select.selectedOptions].map((option) => option.value));
  expect(await values()).toEqual(["observability", "billing", "onboarding", "reporting"]);
  await page.getByRole("button", { name: "Clear all" }).click();
  expect(await values()).toEqual(["observability"]);
  await labels.press("Escape");

  const recipients = page.getByRole("combobox", { name: "Recipients" });
  await recipients.click();
  await expect(page.getByText("Type at least 2 characters.")).toBeVisible();
  await recipients.fill("laura");
  await expect(page.getByRole("listbox").getByRole("option")).toHaveCount(20);
  await page.getByRole("button", { name: "Select all" }).click();
  await expect(page.locator(".sc-combobox-more")).toHaveText("+17 more");
  await recipients.fill("mateo rojas");
  await expect(page.getByRole("listbox").getByRole("option").first()).toHaveText(/Mateo Rojas/);
  await expect(page.locator(".sc-combobox-more")).toHaveText("+17 more");
  expect((await new AxeBuilder({ page }).include("#selects").analyze()).violations).toEqual([]);
});
