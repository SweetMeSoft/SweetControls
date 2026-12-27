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
