// Compiles the Angular and React samples shown in the playground and uses them in a real browser.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { build } from "esbuild";
import { snippets } from "../../examples/snippets.js";

const root = new URL("./", import.meta.url);
const work = new URL(".build/", root);
const path = (name) => fileURLToPath(new URL(name, work));
await rm(work, { recursive: true, force: true });
await mkdir(work);

const samples = ["start-angular", "pager-angular", "dialog-angular", "start-react", "pager-react", "dialog-react"];
for (const sample of samples) {
  // A sample can hold several files, each after a comment with its name.
  const parts = snippets[sample].split(/^\/\/ ([\w-]+\.(?:ts|jsx))$/m);
  assert.ok(parts.length > 1, `${sample} has no file name`);
  for (let index = 1; index < parts.length; index += 2) await writeFile(path(parts[index]), parts[index + 1]);
}

await writeFile(path("angular.ts"), `
import "@angular/compiler";
import { Component, provideZonelessChangeDetection, signal } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { CountryField } from "./country-field.js";
import { Dialog } from "./dialog.js";
import { Pager } from "./pager.js";

@Component({
  selector: "app-root",
  imports: [CountryField, Dialog, Pager],
  template: \`
    <app-country-field />
    <button id="open" (click)="editing.set(true)">Open</button><button id="fewer" (click)="total.set(12)">Fewer</button>
    <app-dialog title="Address" [(visible)]="editing"><input id="street"></app-dialog>
    <app-pager [total]="total()" [pageSize]="8" [(page)]="page" />
    <output>{{ page() }} {{ editing() }}</output>
  \`,
})
class App {
  readonly editing = signal(false);
  readonly total = signal(40);
  readonly page = signal(0);
}
bootstrapApplication(App, { providers: [provideZonelessChangeDetection()] }).catch((error) => { console.error(error); });
`);
await writeFile(path("tsconfig.json"), JSON.stringify({
  compilerOptions: {
    strict: true, target: "es2022", module: "nodenext", lib: ["es2022", "dom", "dom.iterable"], outDir: "angular", rootDir: ".",
  },
  angularCompilerOptions: { strictTemplates: true },
  files: ["angular.ts"],
}));
execFileSync(process.execPath, [fileURLToPath(new URL("node_modules/@angular/compiler-cli/bundles/src/bin/ngc.js", root)),
  "-p", path("tsconfig.json")], { stdio: "inherit" });

await writeFile(path("react.jsx"), `
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { DateField } from "./date-field.jsx";
import { Dialog } from "./dialog.jsx";
import { Pager } from "./pager.jsx";

function App() {
  const [editing, setEditing] = useState(false);
  const [total, setTotal] = useState(40);
  const [page, setPage] = useState(0);
  return <>
    <DateField label="Due date" />
    <button id="open" onClick={() => setEditing(true)}>Open</button><button id="fewer" onClick={() => setTotal(12)}>Fewer</button>
    <Dialog title="Address" open={editing} onClose={() => setEditing(false)}><input id="street" /></Dialog>
    <Pager total={total} pageSize={8} page={page} onChange={setPage} />
    <output>{page} {String(editing)}</output>
  </>;
}
createRoot(document.querySelector("app-root")).render(<StrictMode><App /></StrictMode>);
`);
const bundle = async (entry) => (await build({
  entryPoints: [path(entry)], bundle: true, write: false, format: "esm", jsx: "automatic", logLevel: "warning",
  define: { "process.env.NODE_ENV": '"development"' },
})).outputFiles[0].text;

const css = await readFile(new URL("../../dist/sweetcontrols.min.css", root), "utf8");
const browser = await chromium.launch();
try {
  for (const [name, entry] of [["Angular", "angular/angular.js"], ["React", "react.jsx"]]) {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    await page.setContent(`<!doctype html><style>${css}</style><app-root></app-root>`);
    await page.addScriptTag({ type: "module", content: await bundle(entry) });

    await page.locator(name === "React" ? ".sc-date-button" : ".sc-combobox").waitFor();
    const state = page.locator("output");
    const shows = async (text) => {
      await state.getByText(text, { exact: true }).waitFor({ timeout: 5000 })
        .catch(async () => assert.fail(`${name}: expected "${text}", got "${await state.textContent()}"`));
    };
    await shows("0 false");
    await page.getByRole("button", { name: "Last page" }).click();
    await shows("4 false");
    await page.locator("#fewer").click();
    await shows("1 false");
    assert.equal(await page.locator(".sc-table-page").count(), 2);

    for (const close of ["Escape", "button", "Escape"]) {
      await page.locator("#open").click();
      await shows("1 true");
      assert.equal(await page.evaluate(() => document.activeElement.id), "street", `${name}: first field has focus`);
      if (close === "Escape") await page.keyboard.press("Escape");
      else await page.getByRole("button", { name: "Close" }).click();
      await shows("1 false");
      assert.equal(await page.locator("dialog").evaluate((dialog) => dialog.open), false);
    }
    assert.deepEqual(errors, [], name);
    console.log(`${name} samples compile and work.`);
    await page.close();
  }
} finally {
  await browser.close();
}
