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
  const { makeDialogMovable } = await import("@sweetmesoft/sweetcontrols/dialog-move");
  const { confirmAction, confirmDialog, openDialog } = await import("@sweetmesoft/sweetcontrols/dialog");
  const { enhanceCombobox } = await import("@sweetmesoft/sweetcontrols/combobox");
  const { bindNumberPreview, bindPasswordToggle } = await import("@sweetmesoft/sweetcontrols/forms");
  const { enhanceDatePicker } = await import("@sweetmesoft/sweetcontrols/datepicker");
  const { bindMenu } = await import("@sweetmesoft/sweetcontrols/menu");
  const { bindFilePicker, uploadFiles } = await import("@sweetmesoft/sweetcontrols/files");
  const { bindPager, enhancePager } = await import("@sweetmesoft/sweetcontrols/pager");
  const { enhanceTabs } = await import("@sweetmesoft/sweetcontrols/tabs");
  const { createTableSource, enhanceTable } = await import("@sweetmesoft/sweetcontrols/table");
  const { showToast } = await import("@sweetmesoft/sweetcontrols/toast");
  const { bindTooltip } = await import("@sweetmesoft/sweetcontrols/tooltip");
  assert.equal(typeof confirmDialog, "function");
  assert.equal(typeof openDialog, "function");
  assert.equal(typeof makeDialogMovable, "function");
  assert.equal(typeof confirmAction, "function");
  assert.equal(typeof enhanceDatePicker, "function");
  assert.equal(typeof bindMenu, "function");
  assert.equal(typeof enhanceCombobox, "function");
  assert.equal(typeof bindNumberPreview, "function");
  assert.equal(typeof bindPasswordToggle, "function");
  assert.equal(typeof bindFilePicker, "function");
  assert.equal(typeof uploadFiles, "function");
  assert.equal(typeof bindPager, "function");
  assert.equal(typeof enhancePager, "function");
  assert.equal(typeof enhanceTabs, "function");
  assert.equal(typeof createTableSource, "function");
  assert.equal(typeof enhanceTable, "function");
  assert.equal(typeof showToast, "function");
  assert.equal(typeof bindTooltip, "function");
});

test("the single entry points cover every module and stylesheet", async () => {
  const paths = Object.values(manifest.exports).map((entry) => entry.default ?? entry);
  const [scripts, styles] = await Promise.all(["src/index.js", "src/all.css"]
    .map((path) => readFile(new URL(path, root), "utf8")));
  for (const path of paths) {
    const name = path.replace("src/", "");
    if (["./index.js", "./all.css"].includes(name)) continue;
    assert.ok((name.endsWith(".css") ? styles : scripts).includes(`"${name}"`), `${name} is missing`);
  }
});

function luminance(color) {
  return [1, 3, 5].map((index) => parseInt(color.slice(index, index + 2), 16) / 255)
    .map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
    .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
}

test("custom palettes keep readable contrast for any starting color", async () => {
  const { createPalette } = await import("@sweetmesoft/sweetcontrols/theme");
  const ratio = (a, b) => {
    const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (high + 0.05) / (low + 0.05);
  };
  const steps = ["00", "33", "66", "99", "cc", "ff"];
  for (const red of steps) for (const green of steps) for (const blue of steps) {
    const color = `#${red}${green}${blue}`;
    const palette = createPalette(color);
    const [light, dark] = palette["--sc-accent"].match(/#\w{6}/g);
    const [onLight, onDark] = palette["--sc-on-accent"].match(/#\w{6}/g);
    assert.ok(ratio(light, "#ffffff") >= 4.5 && ratio(light, onLight) >= 4.5, `${color} light`);
    assert.ok(ratio(dark, "#151a21") >= 4.5 && ratio(dark, onDark) >= 4.5, `${color} dark`);
  }
  assert.equal(createPalette("#244bce")["--sc-accent"].slice(11, 18), "#244bce");
  assert.deepEqual(Object.keys(createPalette({ danger: "#c00" })), ["--sc-danger", "--sc-on-danger"]);
  assert.throws(() => createPalette("tomato"), TypeError);
  assert.throws(() => createPalette({ primary: "#fff" }), TypeError);
});

test("shipped browser assets stay within transfer budgets", async () => {
  const assets = [
    [manifest.exports["./all.css"], 150, 200],
    [manifest.exports["."].default, 150, 200],
    [manifest.exports["./theme"].default, 1300, 1500],
    [manifest.exports["./styles.css"], 3600, 4200],
    [manifest.exports["./themes.css"], 400, 450],
    [manifest.exports["./motion.css"], 850, 1000],
    [manifest.exports["./combobox.css"], 1400, 1650],
    [manifest.exports["./combobox"].default, 4400, 5100],
    [manifest.exports["./display.css"], 1500, 1700],
    [manifest.exports["./forms.css"], 1900, 2200],
    [manifest.exports["./forms"].default, 375, 450],
    [manifest.exports["./files"].default, 900, 1100],
    [manifest.exports["./dialog.css"], 625, 750],
    [manifest.exports["./dialog-move"].default, 1200, 1400],
    [manifest.exports["./dialog"].default, 1300, 1500],
    [manifest.exports["./datepicker.css"], 1700, 1950],
    [manifest.exports["./datepicker"].default, 4250, 4850],
    [manifest.exports["./menu"].default, 850, 1000],
    [manifest.exports["./number"].default, 3350, 3850],
    [manifest.exports["./pager"].default, 1350, 1550],
    [manifest.exports["./tabs"].default, 1100, 1250],
    [manifest.exports["./table.css"], 1600, 1850],
    [manifest.exports["./table"].default, 4900, 5600],
    [manifest.exports["./table-filter"].default, 1550, 1800],
    [manifest.exports["./csv"].default, 800, 950],
    [manifest.exports["./overlays.css"], 1100, 1300],
    [manifest.exports["./toast"].default, 650, 775],
    [manifest.exports["./tooltip"].default, 575, 700],
  ];

  assert.deepEqual(
    assets.map(([path]) => path).sort(),
    Object.values(manifest.exports).map((entry) => typeof entry === "string" ? entry : entry.default).sort(),
  );

  for (const [path, brotliLimit, gzipLimit] of assets) {
    // Windows checkouts can have CRLF line endings, which the published files do not.
    const contents = (await readFile(new URL(path, root), "utf8")).replaceAll("\r\n", "\n");
    const brotli = brotliCompressSync(contents).length;
    const gzip = gzipSync(contents, { level: 9 }).length;
    assert.ok(brotli <= brotliLimit, `${path}: ${brotli} bytes Brotli exceeds ${brotliLimit}`);
    assert.ok(gzip <= gzipLimit, `${path}: ${gzip} bytes gzip exceeds ${gzipLimit}`);
    console.log(`${path}: ${brotli} bytes Brotli, ${gzip} bytes gzip`);
  }
});

test("CSV output quotes cells, follows the locale, and defuses formulas", async () => {
  const { toCSV } = await import("../src/csv.js");
  const rows = [{ name: 'Say "hi", all', amount: 1234.5, note: "=1+1" }, { name: "Línea\nnueva", amount: -3, note: null }];
  const columns = [{ key: "name", label: "Name" }, { key: "amount" }, { key: "note" }];
  assert.equal(toCSV(rows, columns), 'Name,amount,note\r\n"Say ""hi"", all",1234.5,\'=1+1\r\n"Línea\nnueva",-3,');
  assert.equal(toCSV(rows.slice(0, 1), columns, { locale: "es-CO" }).split("\r\n")[1], '"Say ""hi"", all";1234,5;\'=1+1');
});

test("table filters keep the whole last day and ignore missing values", async () => {
  const { createTableSource } = await import("../src/table.js");
  const source = createTableSource([{ at: "2026-12-24T18:00" }, { at: "2026-12-25T01:00" }, { at: null }], [{ key: "at" }]);
  assert.equal(source({ filters: { at: { max: "2026-12-24" } } }).total, 1);
  assert.equal(source({ filters: { at: { min: "2026-12-24" } } }).total, 2);
});
