import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const caret = (input) => input.evaluate((element) => element.value.slice(0, element.selectionStart).replace(/\s/g, " "));
const text = (value) => new RegExp(`^${value.replace(/[$.]/g, "\\$&").replace(/ /g, "\\s")}$`);

test.beforeEach(async ({ page }) => { await page.goto("/#forms"); });

test("currency groups while typing, keeps the caret, and submits a plain number", async ({ page }) => {
  const total = page.getByRole("spinbutton", { name: "Invoice total" });
  const native = page.locator("#invoice-total");
  await expect(total).toHaveValue(text("$ 1.250.000"));
  await page.evaluate(() => {
    window.log = [];
    for (const type of ["input", "change", "blur"]) {
      document.querySelector("#invoice-total").addEventListener(type, (event) => window.log.push(`${type}:${event.target.value}`));
    }
  });

  await total.fill("");
  await total.pressSequentially("98765");
  await expect(total).toHaveValue(text("$ 98.765"));
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Backspace");
  await expect(total).toHaveValue(text("$ 9.765"));
  expect(await caret(total)).toBe("$ 9");
  await page.keyboard.type("12");
  await expect(total).toHaveValue(text("$ 912.765"));
  expect(await caret(total)).toBe("$ 912");
  await page.keyboard.type(".,x");
  await expect(total).toHaveValue(text("$ 912.765"));
  await page.keyboard.press("Delete");
  await expect(total).toHaveValue(text("$ 91.265"));
  await page.keyboard.type("7");
  await page.keyboard.press("Tab");
  await expect(native).toHaveValue("912765");
  const log = await page.evaluate(() => window.log);
  expect(log.slice(-2)).toEqual(["change:912765", "blur:912765"]);
  expect(await page.locator("#form-examples").evaluate((form) => new FormData(form).getAll("total"))).toEqual(["912765"]);

  await page.getByRole("button", { name: "Reset samples" }).click();
  await expect(total).toHaveValue(text("$ 1.250.000"));
  expect((await new AxeBuilder({ page }).include("#form-examples").analyze()).violations).toEqual([]);
});

test("decimals, negatives, steps, and pasted text follow the locale", async ({ page }) => {
  const amount = page.getByRole("spinbutton", { name: "Adjustment in dollars" });
  const native = page.locator("#exchange-rate");
  await expect(amount).toHaveValue("-$45.50");
  await amount.fill("");
  await amount.pressSequentially("-1234.567");
  await expect(amount).toHaveValue("-$1,234.56");
  await expect(native).toHaveValue("-1234.56");
  await amount.press("ArrowUp");
  await expect(amount).toHaveValue("-$1,234.55");
  await amount.fill("USD 12,000.5");
  await amount.blur();
  await expect(amount).toHaveValue("$12,000.50");
  await amount.fill("");
  await amount.pressSequentially(".5");
  await expect(native).toHaveValue("0.5");
  await amount.fill("");
  await amount.pressSequentially("0099");
  await expect(amount).toHaveValue("$99");
});

test("constraints, code changes, and frameworks that track the value stay in sync", async ({ page }) => {
  const total = page.getByRole("spinbutton", { name: "Invoice total" });
  const native = page.locator("#invoice-total");
  await native.evaluate((input) => { input.value = "42000"; });
  await expect(total).toHaveValue(text("$ 42.000"));
  await native.evaluate((input) => { input.max = "50000"; });
  await total.fill("60000");
  expect(await total.evaluate((input) => input.validity.customError)).toBe(true);
  await total.fill("50000");
  expect(await total.evaluate((input) => input.checkValidity())).toBe(true);
  await native.evaluate((input) => { input.disabled = true; });
  await expect(total).toBeDisabled();

  // React keeps the last seen value in an own property and ignores events that do not differ from it.
  const seen = await page.evaluate(async () => {
    const { enhanceNumberInput } = await import("/src/number.js");
    const input = Object.assign(document.createElement("input"), { type: "number", id: "tracked" });
    document.querySelector("#forms").append(input);
    const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
    let tracked = "";
    Object.defineProperty(input, "value", {
      configurable: true,
      get() { return proto.get.call(this); },
      set(value) { tracked = String(value); proto.set.call(this, value); },
    });
    const instance = enhanceNumberInput(input);
    const display = document.querySelector("#tracked-display");
    display.value = "7";
    display.dispatchEvent(new Event("input"));
    const differs = tracked !== input.value;
    input.value = "8000";
    await Promise.resolve();
    const shown = display.value;
    instance.destroy();
    input.value = "9";
    return { differs, shown, tracked, hidden: input.hidden, left: document.querySelector("#tracked-display") };
  });
  expect(seen).toMatchObject({ differs: true, tracked: "9", hidden: false, left: null });
  expect(seen.shown.replace(/\D/g, "")).toBe("8000");
});
