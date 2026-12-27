import { expect, test } from "@playwright/test";

test("file selection enforces type and size constraints and keeps accepted native values", async ({ page }) => {
  await page.goto("/#all");
  await page.getByLabel("Sample files").setInputFiles([
    { name: "digest.txt", mimeType: "text/plain", buffer: Buffer.from("sample") },
    { name: "large.csv", mimeType: "text/csv", buffer: Buffer.alloc(2 * 1024 ** 2 + 1) },
    { name: "image.png", mimeType: "image/png", buffer: Buffer.from("sample") },
  ]);
  await expect(page.locator("#file-selection")).toHaveText(
    "1 selected. Skipped large.csv (too large). Skipped image.png (unsupported type).",
  );
  const files = await page.locator("#file-demo").evaluate((form) =>
    new FormData(form).getAll("files").map((file) => file.name));
  expect(files).toEqual(["digest.txt"]);
});

test("dropping files dispatches a single change and preserves count-limited form data", async ({ page }) => {
  await page.goto("/#all");
  const result = await page.locator("#file-dropzone").evaluate((dropzone) => {
    const input = dropzone.querySelector("input");
    let changes = 0;
    input.addEventListener("change", () => changes++);
    const transfer = new DataTransfer();
    for (const name of ["one.TXT", "two.csv", "three.txt", "four.txt"]) {
      transfer.items.add(new File(["sample"], name, { type: "text/plain" }));
    }
    const event = new DragEvent("drop", { dataTransfer: transfer, bubbles: true, cancelable: true });
    dropzone.dispatchEvent(event);
    return {
      names: new FormData(input.form).getAll("files").map((file) => file.name),
      changes,
      canceled: event.defaultPrevented,
    };
  });

  expect(result).toEqual({ names: ["one.TXT", "two.csv", "three.txt"], changes: 1, canceled: true });
  await expect(page.locator("#file-selection")).toHaveText("3 selected. Skipped four.txt (file limit reached).");
});

test("the transport reports progress, cancels, and can be retried", async ({ page }) => {
  await page.goto("/#all");
  // An installed clock keeps ticking on its own, so pause it to control each transport step.
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(60_000);
  await page.getByLabel("Sample files").setInputFiles([
    { name: "first.txt", mimeType: "text/plain", buffer: Buffer.from("one") },
    { name: "second.txt", mimeType: "text/plain", buffer: Buffer.from("two") },
  ]);

  const start = page.getByRole("button", { name: "Simulate upload" });
  const cancel = page.getByRole("button", { name: "Cancel upload" });
  const progress = page.getByRole("progressbar", { name: "Upload progress" });
  const status = page.locator("#file-status");
  await start.click();
  await page.clock.runFor(250);
  await expect(progress).toHaveJSProperty("value", 50);
  await cancel.click();
  await page.clock.runFor(250);
  await expect(status).toHaveText("Upload canceled.");

  await start.click();
  await page.clock.runFor(500);
  await expect(progress).toHaveJSProperty("value", 100);
  await expect(status).toHaveText("Simulation complete.");
  await expect(cancel).toBeDisabled();
});
