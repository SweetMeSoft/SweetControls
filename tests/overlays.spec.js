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
