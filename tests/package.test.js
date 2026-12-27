import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { brotliCompressSync, gzipSync } from "node:zlib";

const root = new URL("../", import.meta.url);
const manifest = JSON.parse(await readFile(new URL("package.json", root), "utf8"));

test("the published package has no runtime, optional, or peer dependencies", () => {
  for (const field of ["dependencies", "optionalDependencies", "peerDependencies"]) {
    assert.deepEqual(manifest[field] ?? {}, {});
  }
});

test("the optional modules can be imported without browser globals", async () => {
  const { confirmAction, confirmDialog } = await import("@sweetmesoft/sweetcontrols/dialog");
  const { enhanceCombobox } = await import("@sweetmesoft/sweetcontrols/combobox");
  const { bindNumberPreview, bindPasswordToggle } = await import("@sweetmesoft/sweetcontrols/forms");
  const { enhanceDatePicker } = await import("@sweetmesoft/sweetcontrols/datepicker");
  const { bindMenu } = await import("@sweetmesoft/sweetcontrols/menu");
  const { bindFilePicker, uploadFiles } = await import("@sweetmesoft/sweetcontrols/files");
  const { enhanceTabs } = await import("@sweetmesoft/sweetcontrols/tabs");
  const { createTableSource, enhanceTable } = await import("@sweetmesoft/sweetcontrols/table");
  const { showToast } = await import("@sweetmesoft/sweetcontrols/toast");
  const { bindTooltip } = await import("@sweetmesoft/sweetcontrols/tooltip");
  assert.equal(typeof confirmDialog, "function");
  assert.equal(typeof confirmAction, "function");
  assert.equal(typeof enhanceDatePicker, "function");
  assert.equal(typeof bindMenu, "function");
  assert.equal(typeof enhanceCombobox, "function");
  assert.equal(typeof bindNumberPreview, "function");
  assert.equal(typeof bindPasswordToggle, "function");
  assert.equal(typeof bindFilePicker, "function");
  assert.equal(typeof uploadFiles, "function");
  assert.equal(typeof enhanceTabs, "function");
  assert.equal(typeof createTableSource, "function");
  assert.equal(typeof enhanceTable, "function");
  assert.equal(typeof showToast, "function");
  assert.equal(typeof bindTooltip, "function");
});

test("shipped browser assets stay within transfer budgets", async () => {
  const assets = [
    [manifest.exports["./styles.css"], 3600, 4200],
    [manifest.exports["./themes.css"], 400, 450],
    [manifest.exports["./motion.css"], 850, 1000],
    [manifest.exports["./combobox.css"], 1200, 1400],
    [manifest.exports["./combobox"].default, 3300, 3800],
    [manifest.exports["./display.css"], 1500, 1700],
    [manifest.exports["./forms.css"], 1500, 1750],
    [manifest.exports["./forms"].default, 375, 450],
    [manifest.exports["./files"].default, 900, 1100],
    [manifest.exports["./dialog"].default, 800, 950],
    [manifest.exports["./datepicker.css"], 1350, 1550],
    [manifest.exports["./datepicker"].default, 2750, 3150],
    [manifest.exports["./menu"].default, 850, 1000],
    [manifest.exports["./tabs"].default, 1100, 1250],
    [manifest.exports["./table.css"], 900, 1050],
    [manifest.exports["./table"].default, 3700, 4300],
    [manifest.exports["./overlays.css"], 1100, 1300],
    [manifest.exports["./toast"].default, 650, 775],
    [manifest.exports["./tooltip"].default, 575, 700],
  ];

  assert.deepEqual(
    assets.map(([path]) => path).sort(),
    Object.values(manifest.exports).map((entry) => typeof entry === "string" ? entry : entry.default).sort(),
  );

  for (const [path, brotliLimit, gzipLimit] of assets) {
    const contents = await readFile(new URL(path, root));
    const brotli = brotliCompressSync(contents).length;
    const gzip = gzipSync(contents, { level: 9 }).length;
    assert.ok(brotli <= brotliLimit, `${path}: ${brotli} bytes Brotli exceeds ${brotliLimit}`);
    assert.ok(gzip <= gzipLimit, `${path}: ${gzip} bytes gzip exceeds ${gzipLimit}`);
    console.log(`${path}: ${brotli} bytes Brotli, ${gzip} bytes gzip`);
  }
});
