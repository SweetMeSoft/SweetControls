import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("native popovers dismiss with Escape and drawers restore focus", async ({ page }) => {
  await page.goto("/#all");
  const popover = page.locator("#sample-popover");
  const popoverButton = page.getByRole("button", { name: "Open popover" });
  await popoverButton.press("Enter");
  await expect(popover).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(popover).toBeHidden();

  const openDrawer = page.getByRole("button", { name: "Open drawer" });
  await openDrawer.press("Enter");
  const drawer = page.getByRole("dialog", { name: "Delivery details" });
  await expect(drawer.getByRole("button", { name: "Close drawer" })).toBeFocused();
  await drawer.getByRole("button", { name: "Close drawer" }).press("Enter");
  await expect(drawer).toBeHidden();
  await expect(openDrawer).toBeFocused();
});

test("tooltips are keyboard dismissible and stay open when hovered", async ({ page }) => {
  await page.goto("/#overlays");
  const trigger = page.getByRole("button", { name: "Delivery help" });
  const tooltip = page.locator("#sample-tooltip");
  const other = page.getByRole("button", { name: "Show notification" });

  await trigger.focus();
  await expect(tooltip).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tooltip).toBeHidden();
  await expect(trigger).toBeFocused();
  await other.focus();

  await trigger.hover();
  await expect(tooltip).toBeVisible();
  await tooltip.hover();
  await expect(tooltip).toBeVisible();
  await other.hover();
  await expect(tooltip).toBeHidden();
});

test("toasts dismiss by keyboard and timed delivery pauses while focused", async ({ page }) => {
  await page.goto("/#all");
  const trigger = page.getByRole("button", { name: "Show notification" });
  const region = page.getByRole("region", { name: "Notifications", exact: true });
  await trigger.press("Enter");
  await expect(region).toContainText("Notification settings saved.");
  await region.getByRole("button", { name: "Dismiss" }).press("Enter");
  await expect(region).toBeEmpty();
  await expect(trigger).toBeFocused();

  await page.clock.install();
  await region.evaluate(async (container) => {
    const { showToast } = await import("/src/toast.js");
    showToast(container, "Temporary message", { duration: 1000 });
    container.querySelector("button").focus();
  });
  await page.clock.fastForward(1500);
  await expect(region).toContainText("Temporary message");
  await trigger.focus();
  await page.clock.fastForward(1500);
  await expect(region).toBeEmpty();
});

test("dialogs stay centered and drawers stay at the edge after a global reset", async ({ page }) => {
  await page.goto("/");
  await page.setContent(`<!doctype html>
    <style>@layer base { *, ::backdrop { margin: 0; padding: 0; border: 0 solid; } }</style>
    <link rel="stylesheet" href="/src/all.css">
    <dialog class="sc-dialog" data-sc-motion="off">Dialog</dialog>
    <dialog class="sc-dialog sc-drawer" data-sc-motion="off">Drawer</dialog>`);

  async function gaps(selector) {
    return page.locator(selector).evaluate((dialog) => {
      dialog.showModal();
      const { left, top, right, bottom } = dialog.getBoundingClientRect();
      const { clientWidth, clientHeight } = document.documentElement;
      dialog.close();
      return { left, top, right: clientWidth - right, bottom: clientHeight - bottom };
    });
  }

  const dialog = await gaps(".sc-dialog:not(.sc-drawer)");
  expect(dialog.left).toBeGreaterThan(16);
  expect(Math.abs(dialog.left - dialog.right)).toBeLessThan(2);
  expect(Math.abs(dialog.top - dialog.bottom)).toBeLessThan(2);
  const drawer = await gaps(".sc-drawer");
  expect(drawer).toMatchObject({ top: 0, right: 0, bottom: 0 });
  expect(drawer.left).toBeGreaterThan(16);
});

test("dialog bodies scroll between a fixed header and actions", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 420 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#overlays");
  const open = page.getByRole("button", { name: "Edit address" });
  const dialog = page.getByRole("dialog", { name: "Delivery address" });
  const close = dialog.getByRole("button", { name: "Close address" });
  const save = dialog.getByRole("button", { name: "Save address" });
  await expect(page.locator("#address-dialog")).toBeHidden();
  await open.press("Enter");
  await expect(dialog.getByLabel("Recipient")).toBeFocused();
  expect((await new AxeBuilder({ page }).include("#address-dialog").analyze()).violations).toEqual([]);

  const before = await close.boundingBox();
  const directions = dialog.getByLabel("Directions");
  await directions.focus();
  await expect(directions).toBeInViewport();
  expect(await dialog.locator(".sc-dialog-body").evaluate((body) => body.scrollTop)).toBeGreaterThan(0);
  expect(await dialog.evaluate((element) => element.scrollTop)).toBe(0);
  expect(await close.boundingBox()).toEqual(before);
  await expect(save).toBeInViewport({ ratio: 1 });

  await close.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
  await expect(page.locator("#overlay-result")).toHaveText("Address unchanged.");
  await open.press("Enter");
  await save.press("Enter");
  await expect(page.locator("#overlay-result")).toHaveText("Address saved (simulated).");
});

test("dialogs move by their header, stay in the window, and resize from the corner", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 700 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#overlays");
  const open = page.getByRole("button", { name: "Edit address" });
  const dialog = page.locator("#address-dialog");
  await open.press("Enter");
  const box = () => dialog.boundingBox();
  const drag = async (from, to) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 4 });
    await page.mouse.up();
  };

  const start = await box();
  const corner = (rect) => ({ x: rect.x + rect.width - 5, y: rect.y + rect.height - 5 });
  await drag(corner(start), { x: corner(start).x + 60, y: corner(start).y - 80 });
  const resized = await box();
  expect(Math.abs(resized.x - start.x)).toBeLessThan(2);
  expect(Math.abs(resized.width - start.width - 60)).toBeLessThan(3);
  expect(Math.abs(resized.height - start.height + 80)).toBeLessThan(3);

  const title = { x: resized.x + 60, y: resized.y + 25 };
  await drag(title, { x: title.x - 100, y: title.y + 40 });
  const moved = await box();
  expect(Math.abs(moved.x - resized.x + 100)).toBeLessThan(2);
  expect(Math.abs(moved.y - resized.y - 40)).toBeLessThan(2);
  await drag({ x: moved.x + 60, y: moved.y + 25 }, { x: 990, y: 690 });
  const edge = await box();
  expect(edge.x + edge.width).toBeLessThanOrEqual(1000.5);
  expect(edge.y + edge.height).toBeLessThanOrEqual(700.5);
  await page.setViewportSize({ width: 800, height: 650 });
  const shrunk = await box();
  expect(shrunk.x + shrunk.width).toBeLessThanOrEqual(800.5);
  expect(shrunk.y + shrunk.height).toBeLessThanOrEqual(650.5);

  await page.setViewportSize({ width: 1000, height: 700 });
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await open.press("Enter");
  expect(await box()).toEqual(start);
});

test("dragging follows the pointer in right-to-left pages and buttons keep working", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 700 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#overlays");
  await page.locator("html").evaluate((html) => { html.dir = "rtl"; });
  await page.getByRole("button", { name: "Edit address" }).press("Enter");
  const dialog = page.locator("#address-dialog");
  const before = await dialog.boundingBox();
  await page.mouse.move(before.x + 200, before.y + 25);
  await page.mouse.down();
  await page.mouse.move(before.x + 270, before.y + 35, { steps: 3 });
  await page.mouse.up();
  const after = await dialog.boundingBox();
  expect(Math.abs(after.x - before.x - 70)).toBeLessThan(2);
  expect(Math.abs(after.y - before.y - 10)).toBeLessThan(2);
  await dialog.getByRole("button", { name: "Close address" }).click();
  await expect(dialog).toBeHidden();
});

for (const native of [true, false]) {
  test(`dismissible dialogs close on the backdrop ${native ? "natively" : "without closedby"}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    if (!native) await page.addInitScript(() => { delete HTMLDialogElement.prototype.closedBy; });
    await page.goto("/#overlays");
    const dialog = page.locator("#address-dialog");
    await page.getByRole("button", { name: "Edit address" }).press("Enter");
    await expect(dialog.getByLabel("Recipient")).toBeFocused();

    // Selecting text can end outside the dialog. Without a selection yet, WebKit does not drag the text itself.
    await page.keyboard.press("End");
    const field = await dialog.getByLabel("Recipient").boundingBox();
    await page.mouse.move(field.x + 40, field.y + 15);
    await page.mouse.down();
    await page.mouse.move(5, 5, { steps: 3 });
    await page.mouse.up();
    await expect(dialog).toBeVisible();

    await page.mouse.click(5, 5);
    await expect(dialog).toBeHidden();
    await expect(page.locator("#overlay-result")).toHaveText("Address unchanged.");
  });
}

test("a dialog can open again before its close event arrives", async ({ page }) => {
  await page.goto("/#overlays");
  const results = await page.evaluate(async () => {
    const { openDialog } = await import("/src/dialog.js");
    const dialog = document.querySelector("#address-dialog");
    const first = openDialog(dialog);
    dialog.close("one");
    const second = openDialog(dialog);
    const settled = await Promise.race([second, new Promise((resolve) => setTimeout(resolve, 100, "open"))]);
    dialog.close("two");
    return [await first, settled, await second];
  });
  expect(results).toEqual(["one", "open", "two"]);
});
