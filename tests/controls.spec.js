import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("native form validation and serialization work with styled controls", async ({ page }) => {
  await page.goto("/#all");
  const name = page.getByLabel("Display name");
  const save = page.getByRole("button", { name: "Save settings" });
  await name.clear();
  await save.click();
  await expect(name).toBeFocused();
  await expect(page.getByText("Enter a display name.")).toBeVisible();
  await expect(name).toHaveAttribute("aria-invalid", "true");

  await name.fill("Jamie Jones");
  await page.getByLabel("Frequency").selectOption("Monthly");
  await page.getByRole("radio", { name: "Web" }).check();
  await page.getByLabel("Include a summary").uncheck();
  await save.click();
  await expect(page.locator("#form-status")).toHaveText(
    "Settings saved for Jamie Jones. Frequency set to monthly.",
  );
  await expect(page.getByText("Enter a display name.")).toBeHidden();
  const data = await page.locator("#settings").evaluate((form) => Object.fromEntries(new FormData(form)));
  expect(data).toMatchObject({ displayName: "Jamie Jones", frequency: "Monthly", channel: "web" });
  expect(data).not.toHaveProperty("summaries");
});

test("the dialog restores defaults, returns keyboard focus, and cancels when reopened", async ({ page }) => {
  await page.goto("/#all");
  const name = page.getByLabel("Display name");
  const restore = page.locator("#settings").getByRole("button", { name: "Restore defaults" });
  const dialog = page.getByRole("dialog");
  await name.fill("Jamie Jones");
  await restore.press("Enter");
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await dialog.getByRole("button", { name: "Restore defaults" }).click();
  await expect(name).toHaveValue("Alex Morgan");
  await expect(restore).toBeFocused();
  await expect(dialog).toHaveCount(0);

  await name.fill("Jamie Jones");
  await restore.press("Enter");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(name).toHaveValue("Jamie Jones");
  await expect(restore).toBeFocused();
});

test("an aborted dialog can reopen and rejects overlapping calls", async ({ page }) => {
  await page.goto("/#all");
  const result = await page.locator("#restore-dialog").evaluate(async (dialog) => {
    const { confirmDialog } = await import("/src/dialog.js");
    const controller = new AbortController();
    const first = confirmDialog(dialog, { signal: controller.signal });
    const overlapping = await confirmDialog(dialog).catch((error) => error.name);
    controller.abort();
    const canceled = await first;
    const next = confirmDialog(dialog);
    dialog.close("confirm");
    return { overlapping, canceled, confirmed: await next };
  });
  expect(result).toEqual({ overlapping: "InvalidStateError", canceled: false, confirmed: true });
});

test("theme selection isolates scoped colors and the demo fits narrow screens", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/#all");
  const theme = page.getByRole("combobox", { name: "Theme", exact: true });
  const primary = page.getByRole("button", { name: "Save settings" });
  const scoped = page.getByRole("link", { name: "View source" });
  await expect(primary).toHaveCSS("background-color", "rgb(94, 234, 212)");

  await theme.selectOption("light");
  await expect(primary).toHaveCSS("background-color", "rgb(15, 118, 110)");
  await expect(scoped).toHaveCSS("background-color", "rgb(165, 180, 252)");
  expect(await page.locator("html").evaluate((root) => root.scrollWidth)).toBe(320);

  await theme.selectOption("dark");
  await expect(primary).toHaveCSS("background-color", "rgb(94, 234, 212)");
});

test("the form and dialog have no automated WCAG violations in either theme", async ({ page }) => {
  await page.goto("/#all");
  const theme = page.getByRole("combobox", { name: "Theme", exact: true });
  for (const mode of ["light", "dark"]) {
    await theme.selectOption(mode);
    const result = await new AxeBuilder({ page }).analyze();
    expect(result.violations).toEqual([]);
  }

  await page.getByRole("button", { name: "Restore defaults" }).press("Enter");
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations).toEqual([]);
});

test("number formatting, password reveal, and switches preserve native form state", async ({ page }) => {
  await page.goto("/#all");
  const price = page.getByRole("spinbutton", { name: "Sample price" });
  const preview = page.getByLabel("Formatted sample price");
  await expect(preview).toHaveText("$1,234.50");
  await price.fill("23.99");
  await expect(preview).toHaveText("$23.99");
  await expect(price).toHaveValue("23.99");

  const toggle = page.getByRole("button", { name: "Show password" });
  const password = page.getByLabel("Sample password");
  await toggle.press("Enter");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(password).toHaveAttribute("type", "text");
  await toggle.press("Enter");
  await expect(password).toHaveAttribute("type", "password");

  const reminders = page.getByRole("switch", { name: "Enable reminders" });
  await reminders.press("Space");
  await expect(reminders).not.toBeChecked();
  await page.getByRole("button", { name: "Reset samples" }).click();
  await expect(preview).toHaveText("$1,234.50");
  await expect(reminders).toBeChecked();
});

test("tabs support deep links, keyboard selection, focus, and pointer input", async ({ page }) => {
  await page.goto("/#delivery-panel");
  const setup = page.getByRole("tab", { name: "Setup" });
  const delivery = page.getByRole("tab", { name: "Delivery" });
  await expect(delivery).toHaveAttribute("aria-selected", "true");
  await expect(setup).toHaveAttribute("tabindex", "-1");
  await expect(page.getByRole("tabpanel", { name: "Delivery" })).toBeVisible();

  await delivery.press("Home");
  await expect(setup).toBeFocused();
  await expect(setup).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#delivery-panel")).toBeHidden();
  await setup.press("ArrowLeft");
  await expect(delivery).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("tabpanel", { name: "Delivery" })).toBeFocused();

  await setup.click();
  await expect(page.getByRole("tabpanel", { name: "Setup" })).toBeVisible();
});

test("native controls work with JavaScript disabled", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  try {
    await page.goto(baseURL);
    const name = page.getByLabel("Display name");
    await expect(name).toHaveValue("Alex Morgan");
    await name.clear();
    await page.getByRole("button", { name: "Save settings" }).click();
    await expect(name).toBeFocused();
    const link = page.getByRole("link", { name: "Delivery", exact: true });
    await link.click();
    await expect(page).toHaveURL(/#delivery-panel$/);
    await expect(page.getByLabel("Setup progress")).toBeVisible();
    await page.getByText("What gets sent?").press("Enter");
    await expect(page.getByText("Updates follow your schedule", { exact: false })).toBeVisible();
  } finally {
    await page.close();
  }
});

test("the hidden attribute wins over control display styles", async ({ page }) => {
  await page.goto("/#all");
  await expect(page.locator("#records-retry")).toBeHidden();
});

test("floating labels rest in empty fields and segmented radios work by keyboard", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#all");
  const company = page.getByLabel("Company");
  const top = () => page.locator("label[for='float-company']").evaluate((label) => label.getBoundingClientRect().top);
  const resting = await top();
  await company.focus();
  expect(await top()).toBeLessThan(resting - 10);
  await company.fill("SweetMeSoft");
  await company.blur();
  expect(await top()).toBeLessThan(resting - 10);

  const month = page.getByRole("radio", { name: "Month" });
  await month.focus();
  await month.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Quarter" })).toBeChecked();
});

test("long selected options stay on one line", async ({ page }) => {
  await page.goto("/");
  await page.setContent(`<!doctype html><link rel="stylesheet" href="/src/all.css">
    <select class="sc-select" style="width: 8rem"><option>Corta</option></select>
    <select class="sc-select" style="width: 8rem"><option>Cuenta de Ahorros</option></select>
    <select class="sc-select" style="width: 8rem"><option>Otorrinolaringología especializada</option></select>`);
  for (const forcedColors of ["none", "active"]) {
    await page.emulateMedia({ forcedColors });
    const heights = await page.locator("select").evaluateAll((selects) => selects.map((select) => select.offsetHeight));
    expect(new Set(heights).size, `${heights} with forced colors ${forcedColors}`).toBe(1);
  }
  await expect(page.locator("option").first()).toHaveCSS("word-break", "normal");
});

test("floating labels use the width of narrow fields without covering their icons", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const long = "Etiqueta demasiado larga para este campo";
  const controls = {
    input: (value) => `<input class="sc-input" value="${value}" placeholder="0">`,
    select: (value) => `<select class="sc-select"><option value=""></option><option ${value && "selected"}>${value}</option></select>`,
    leading: (value) => `<div class="sc-icon-field"><svg></svg><input class="sc-input" value="${value}" placeholder="0"></div>`,
    trailing: (value) => `<div class="sc-icon-field"><input class="sc-input" value="${value}" placeholder="0"><svg></svg></div>`,
  };
  const field = (variant, control, label, value) => `<div class="sc-float" style="width: 130px"
    data-variant="${variant}" data-control="${control}" data-value="${value}">
    ${controls[control](value)}<label class="sc-label">${label}</label></div>`;
  await page.setContent(`<!doctype html><link rel="stylesheet" href="/src/all.css">
    <body style="font: 16px sans-serif">${["on", "over", "in"].map((variant) => field(variant, "input", "Monto Límite", "5")
      + Object.keys(controls).map((control) => ["", "5"].map((value) => field(variant, control, long, value)).join("")).join("")).join("")}`);

  const labels = await page.locator(".sc-float").evaluateAll((fields) => fields.map((element) => {
    const label = element.querySelector(".sc-label");
    const box = element.getBoundingClientRect();
    const { left, right } = label.getBoundingClientRect();
    return {
      ...element.dataset, name: label.textContent, cut: label.scrollWidth > label.clientWidth,
      start: left - box.left, end: box.right - right,
    };
  }));
  expect(labels).toHaveLength(27);
  for (const { name, cut, start, end, ...details } of labels) {
    const context = JSON.stringify({ name, start, end, ...details });
    expect(cut, context).toBe(name === long);
    if (!cut) continue;
    const covers = details.value === "" || details.variant === "in";
    const reserved = covers && ["select", "trailing"].includes(details.control);
    expect(end, context).toBeGreaterThan(reserved ? 26 : -0.5);
    expect(end, context).toBeLessThan(reserved ? 34 : 9);
    if (details.control === "leading" && details.value === "") expect(start, context).toBeGreaterThan(30);
  }
});
