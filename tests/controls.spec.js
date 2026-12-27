import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("native form validation and serialization work with styled controls", async ({ page }) => {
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
  await expect(page.getByRole("status")).toHaveText(
    "Settings saved for Jamie Jones. Frequency set to monthly.",
  );
  await expect(page.getByText("Enter a display name.")).toBeHidden();
  const data = await page.locator("#settings").evaluate((form) => Object.fromEntries(new FormData(form)));
  expect(data).toMatchObject({ displayName: "Jamie Jones", frequency: "Monthly", channel: "web" });
  expect(data).not.toHaveProperty("summaries");
});

test("the dialog restores defaults, returns keyboard focus, and cancels when reopened", async ({ page }) => {
  const name = page.getByLabel("Display name");
  const restore = page.getByRole("button", { name: "Restore defaults" });
  const dialog = page.getByRole("dialog");
  await name.fill("Jamie Jones");
  await restore.press("Enter");
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await dialog.getByRole("button", { name: "Restore defaults" }).click();
  await expect(name).toHaveValue("Alex Morgan");
  await expect(restore).toBeFocused();

  await name.fill("Jamie Jones");
  await restore.press("Enter");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(name).toHaveValue("Jamie Jones");
  await expect(restore).toBeFocused();
});

test("an aborted dialog can reopen and rejects overlapping calls", async ({ page }) => {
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

test("native controls work with JavaScript disabled", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  try {
    await page.goto(baseURL);
    const name = page.getByLabel("Display name");
    await expect(name).toHaveValue("Alex Morgan");
    await name.clear();
    await page.getByRole("button", { name: "Save settings" }).click();
    await expect(name).toBeFocused();
    await page.getByText("What gets sent?").press("Enter");
    await expect(page.getByText("Updates follow your schedule", { exact: false })).toBeVisible();
  } finally {
    await page.close();
  }
});
