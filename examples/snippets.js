// Code samples shown in the playground, keyed by the data-code attribute that receives them.
export const snippets = {
  "install-npm": `npm install github:SweetMeSoft/SweetControls`,

  "start-html": `<!doctype html>
<html lang="en" data-sc-theme="system">
<head>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/SweetMeSoft/SweetControls@main/src/all.css">
</head>
<body>
  <div class="sc-float">
    <input class="sc-input" id="name" placeholder="As shown on your ID">
    <label class="sc-label" for="name">Full name</label>
  </div>
  <button class="sc-button" type="button" id="save">Save</button>
  <div class="sc-toasts" id="toasts" role="region" aria-label="Notifications" aria-live="polite"></div>

  <script type="module">
    import { showToast } from "https://cdn.jsdelivr.net/gh/SweetMeSoft/SweetControls@main/src/index.js";

    document.querySelector("#save").addEventListener("click", () => {
      showToast(document.querySelector("#toasts"), "Saved.", { tone: "success" });
    });
  </script>
</body>
</html>`,

  "start-bundler": `// main.js
import "@sweetmesoft/sweetcontrols/all.css";
import { enhanceCombobox, showToast } from "@sweetmesoft/sweetcontrols";

enhanceCombobox(document.querySelector("#country"));`,

  "start-angular": `/* styles.css */
@import "@sweetmesoft/sweetcontrols/all.css";

// country-field.ts
import { afterNextRender, Component, DestroyRef, ElementRef, inject, viewChild } from "@angular/core";
import { FormControl, ReactiveFormsModule } from "@angular/forms";
import { enhanceCombobox } from "@sweetmesoft/sweetcontrols/combobox";

@Component({
  selector: "app-country-field",
  imports: [ReactiveFormsModule],
  template: \`
    <div class="sc-float">
      <select #country class="sc-select" id="country" [formControl]="control">
        <option value=""></option>
        <option value="CO">Colombia</option>
        <option value="MX">Mexico</option>
      </select>
      <label class="sc-label" for="country">Country</label>
    </div>
  \`,
})
export class CountryField {
  control = new FormControl("");
  private country = viewChild.required<ElementRef<HTMLSelectElement>>("country");

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const combobox = enhanceCombobox(this.country().nativeElement);
      destroyRef.onDestroy(() => combobox.destroy());
    });
  }
}`,

  "start-react": `// app/layout.jsx in Next.js, or main.jsx with Vite
import "@sweetmesoft/sweetcontrols/all.css";

// date-field.jsx
"use client";
import { useEffect, useId, useRef } from "react";
import { enhanceDatePicker } from "@sweetmesoft/sweetcontrols/datepicker";

export function DateField({ label, ...props }) {
  const id = useId();
  const input = useRef(null);

  useEffect(() => {
    const picker = enhanceDatePicker(input.current);
    return () => picker.destroy();
  }, []);

  return (
    <div className="sc-float">
      <div className="sc-date">
        <input ref={input} className="sc-input" id={id} type="date" {...props} />
      </div>
      <label className="sc-label" htmlFor={id}>{label}</label>
    </div>
  );
}`,

  "start-pick": `/* Only what the page uses, instead of all.css */
@import "@sweetmesoft/sweetcontrols/styles.css"; /* always first */
@import "@sweetmesoft/sweetcontrols/forms.css";
@import "@sweetmesoft/sweetcontrols/table.css";`,

  "start-tailwind": `/* Tailwind resets every element, so its base layer goes first and its utilities last. */
@layer theme, base, sweetcontrols, components, utilities;
@import "tailwindcss";
@import "@sweetmesoft/sweetcontrols/all.css";`,

  theming: `import { applyPalette } from "@sweetmesoft/sweetcontrols/theme";

// One brand color is enough. Any tone can be replaced.
applyPalette(document.documentElement, "#7c3aed");
applyPalette(document.documentElement, { accent: "#7c3aed", danger: "#be123c" });`,

  buttons: `<button class="sc-button">Primary</button>
<button class="sc-button" data-variant="secondary">Secondary</button>
<button class="sc-button" data-variant="soft" data-tone="success">Approve</button>
<button class="sc-button" data-size="small">Small</button>
<button class="sc-button" aria-busy="true">Publishing</button>
<button class="sc-button" data-variant="secondary" data-icon aria-label="More actions"><svg>…</svg></button>`,

  float: `<!-- data-variant: "on" (default), "over", or "in" -->
<div class="sc-float" data-variant="on">
  <input class="sc-input" id="company" placeholder="Registered name">
  <label class="sc-label" for="company">Company</label>
</div>

<!-- An empty first option lets the label rest inside a select -->
<div class="sc-float">
  <select class="sc-select" id="country">
    <option value=""></option>
    <option value="CO">Colombia</option>
  </select>
  <label class="sc-label" for="country">Country</label>
</div>`,

  forms: `<label class="sc-label" for="total">Invoice total</label>
<input class="sc-input" id="total" name="total" type="number" min="0" step="1" value="1250000">
<script type="module">
  import { enhanceNumberInput } from "@sweetmesoft/sweetcontrols/number";
  // Shows $ 1.250.000 and still submits 1250000.
  enhanceNumberInput(document.querySelector("#total"), {
    locale: "es-CO",
    format: { style: "currency", currency: "COP" },
  });
</script>

<div class="sc-field">
  <label class="sc-label" for="customer">Find a customer</label>
  <div class="sc-icon-field">
    <svg>…</svg>
    <input class="sc-input" id="customer" placeholder="Name or tax ID">
  </div>
</div>

<label class="sc-check sc-switch">
  <input type="checkbox" role="switch" name="reminders">
  <span class="sc-switch-track" aria-hidden="true"></span>
  Enable reminders
</label>

<div class="sc-segmented">
  <label><input type="radio" name="period" value="month" checked>Month</label>
  <label><input type="radio" name="period" value="year">Year</label>
</div>`,

  selects: `<label class="sc-label" for="region">Storage region</label>
<select class="sc-select" id="region" name="region" required>
  <option value="">Choose a region</option>
  <optgroup label="Americas">
    <option value="us-east" data-search="Virginia">Ashburn</option>
  </optgroup>
</select>

<script type="module">
  import { enhanceCombobox } from "@sweetmesoft/sweetcontrols/combobox";
  // Add "multiple" to the select for removable chips.
  enhanceCombobox(document.querySelector("#region"));

  // Suggestions from a server. The select only needs its empty option.
  enhanceCombobox(document.querySelector("#customer"), {
    minLength: 2,
    load: async (text, { signal }) => {
      const response = await fetch("/api/customers?q=" + encodeURIComponent(text), { signal });
      return response.json(); // [{ value: 7, label: "Laura Peña" }]
    },
  });
</script>`,

  dates: `<label class="sc-label" for="due">Due date</label>
<div class="sc-date">
  <input class="sc-input" id="due" name="due" type="date" min="2026-01-10">
</div>

<script type="module">
  import { enhanceDatePicker } from "@sweetmesoft/sweetcontrols/datepicker";
  enhanceDatePicker(document.querySelector("#due"), {
    locale: "es-CO",
    isDisabled: (date) => [0, 6].includes(new Date(date).getUTCDay()),
  });
</script>

<!-- type="datetime-local" and type="month" work the same way. A range uses two inputs: -->
<div class="sc-date-range" role="group" aria-label="Stay">
  <div class="sc-date"><input class="sc-input" id="from" name="from" type="date" aria-label="From"></div>
  <div class="sc-date"><input class="sc-input" id="to" name="to" type="date" aria-label="To"></div>
</div>

<script type="module">
  import { enhanceDateRange } from "@sweetmesoft/sweetcontrols/datepicker";
  enhanceDateRange(document.querySelector("#from"), document.querySelector("#to"));
</script>`,

  table: `import { downloadCSV, enhanceTable, enhanceTableFilter, toCSV } from "@sweetmesoft/sweetcontrols";

const columns = [{ key: "id", label: "Order" }, { key: "task" }, { key: "hours", numeric: true }];
const table = enhanceTable(document.querySelector("#orders"), {
  columns,
  rows,
  // Or page on the server: load: ({ page, pageSize, sort, search, signal }) => fetch(…)
  controls: {
    search: document.querySelector("#search"),
    pageSize: document.querySelector("#size"),
    pages: document.querySelector("#pages"),
    status: document.querySelector("#summary"),
    // <button class="sc-table-filter" aria-label="Filter hours"></button> inside the column header
    filters: { hours: enhanceTableFilter(document.querySelector("#filter-hours"), { type: "number" }) },
  },
  // Optional detail row. Add an empty <td> at the start of the header row.
  expand: (row) => row.notes,
});

// Every row that matches the filters. The locale picks Excel's separator.
downloadCSV("orders.csv", toCSV(table.getRows(), columns, { locale: "es-CO" }));

// Thousands of local rows without pages, inside an sc-table-scroll element
enhanceTable(document.querySelector("#movements"), { columns, rows, virtual: true });`,

  pager: `// <nav class="sc-pager" aria-label="Payment pages"></nav>
import { enhancePager } from "@sweetmesoft/sweetcontrols/pager";

const pager = enhancePager(document.querySelector(".sc-pager"), {
  total: rows.length,
  pageSize: 8,
  onChange: (page) => showRows(rows.slice(page * 8, page * 8 + 8)), // page starts at 0
});

// After filtering. onChange runs if the current page no longer exists.
pager.update({ total: filtered.length });`,

  "pager-angular": `// pager.ts
import { afterRenderEffect, Component, ElementRef, input, model, viewChild } from "@angular/core";
import { enhancePager } from "@sweetmesoft/sweetcontrols/pager";

// <app-pager [total]="rows().length" [pageSize]="8" [(page)]="page" />
@Component({
  selector: "app-pager",
  template: \`<nav #nav class="sc-pager" aria-label="Table pages"></nav>\`,
})
export class Pager {
  readonly total = input.required<number>();
  readonly pageSize = input(10);
  readonly page = model(0);
  private readonly nav = viewChild.required<ElementRef<HTMLElement>>("nav");

  constructor() {
    let pager: ReturnType<typeof enhancePager> | undefined;
    afterRenderEffect(() => {
      const state = { total: this.total(), pageSize: this.pageSize(), page: this.page() };
      pager ??= enhancePager(this.nav().nativeElement, { ...state, onChange: (page) => this.page.set(page) });
      pager.update(state);
    });
  }
}`,

  "pager-react": `// pager.jsx
"use client";
import { useEffect, useRef } from "react";
import { enhancePager } from "@sweetmesoft/sweetcontrols/pager";

// <Pager total={rows.length} pageSize={8} page={page} onChange={setPage} />
export function Pager({ total, pageSize = 10, page, onChange }) {
  const nav = useRef(null);
  const pager = useRef(null);
  const change = useRef(onChange);

  useEffect(() => { change.current = onChange; });
  useEffect(() => {
    pager.current = enhancePager(nav.current, { onChange: (next) => change.current(next) });
    return () => pager.current.destroy();
  }, []);
  useEffect(() => pager.current.update({ total, pageSize, page }), [total, pageSize, page]);

  return <nav ref={nav} className="sc-pager" aria-label="Table pages" />;
}`,

  "dialog-angular": `// dialog.ts
import { afterRenderEffect, Component, ElementRef, input, model, viewChild } from "@angular/core";
import { openDialog } from "@sweetmesoft/sweetcontrols/dialog";

let nextId = 0;

// <app-dialog title="Delivery address" [(visible)]="editing">…</app-dialog>
@Component({
  selector: "app-dialog",
  template: \`
    <dialog #dialog class="sc-dialog" [attr.aria-labelledby]="titleId">
      <header class="sc-dialog-header">
        <h2 [id]="titleId">{{ title() }}</h2>
        <button class="sc-button" type="button" data-variant="ghost" data-size="small" data-icon
          aria-label="Close" (click)="visible.set(false)">✕</button>
      </header>
      <div class="sc-dialog-body"><ng-content /></div>
    </dialog>
  \`,
})
export class Dialog {
  readonly title = input.required<string>();
  readonly visible = model(false);
  protected readonly titleId = "dialog-title-" + nextId++;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");

  constructor() {
    afterRenderEffect(() => {
      const dialog = this.dialog().nativeElement;
      if (!this.visible()) dialog.close();
      else if (!dialog.open) {
        openDialog(dialog).then(() => { if (!dialog.open) this.visible.set(false); });
      }
    });
  }
}`,

  "dialog-react": `// dialog.jsx
"use client";
import { useEffect, useId, useRef } from "react";
import { openDialog } from "@sweetmesoft/sweetcontrols/dialog";

// <Dialog title="Delivery address" open={editing} onClose={() => setEditing(false)}>…</Dialog>
export function Dialog({ title, open, onClose, children }) {
  const titleId = useId();
  const dialog = useRef(null);
  const close = useRef(onClose);

  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    if (!open) return;
    const lifetime = new AbortController();
    openDialog(dialog.current, { signal: lifetime.signal }).then(() => {
      if (!lifetime.signal.aborted) close.current();
    });
    return () => lifetime.abort();
  }, [open]);

  return (
    <dialog ref={dialog} className="sc-dialog" aria-labelledby={titleId}>
      <header className="sc-dialog-header">
        <h2 id={titleId}>{title}</h2>
        <button className="sc-button" type="button" data-variant="ghost" data-size="small" data-icon=""
          aria-label="Close" onClick={onClose}>✕</button>
      </header>
      <div className="sc-dialog-body">{children}</div>
    </dialog>
  );
}`,

  display: `<span class="sc-badge" data-tone="success">Verified</span>
<span class="sc-avatar" role="img" aria-label="Laura Peña">LP</span>
<span class="sc-chip">Colombia</span>
<span class="sc-spinner" role="status" aria-label="Loading"></span>

<ol class="sc-steps" role="list">
  <li>Cart</li>
  <li aria-current="step">Payment</li>
  <li>Review</li>
</ol>`,

  dialog: `<dialog class="sc-dialog" id="address" aria-labelledby="address-title">
  <form class="sc-dialog-header" method="dialog">
    <h2 id="address-title">Delivery address</h2>
    <button class="sc-button" data-variant="ghost" data-size="small" data-icon aria-label="Close"><svg>…</svg></button>
  </form>
  <!-- Only this part scrolls -->
  <form class="sc-dialog-body" id="address-form" method="dialog">
    <label class="sc-label" for="street">Street address</label>
    <input class="sc-input" id="street" name="street">
  </form>
  <!-- Optional. The form attribute submits the form above. -->
  <div class="sc-dialog-actions">
    <button class="sc-button" type="submit" form="address-form" value="save">Save address</button>
  </div>
</dialog>

<script type="module">
  import { makeDialogMovable, openDialog } from "@sweetmesoft/sweetcontrols";

  const dialog = document.querySelector("#address");
  makeDialogMovable(dialog, { resizable: true }); // optional

  // Focuses the first field. The result is the value of the button that closed it.
  if (await openDialog(dialog, { dismissible: true }) === "save") save();
</script>`,

  overlays: `import { confirmAction, bindMenu, showToast } from "@sweetmesoft/sweetcontrols";

const confirmed = await confirmAction({
  title: "Delete this workspace?",
  message: "Its projects and files are removed for every member.",
  confirmLabel: "Delete",
  tone: "danger",
});

bindMenu(menuButton, menuElement);
showToast(toastRegion, "Saved.", { tone: "success", duration: 4000 });`,

  files: `import { bindFilePicker, uploadFiles } from "@sweetmesoft/sweetcontrols/files";

bindFilePicker(input, {
  dropTarget: dropzone,
  maxFiles: 3,
  maxFileBytes: 2 * 1024 ** 2,
  onSelection: ({ files, rejected }) => render(files, rejected),
});

await uploadFiles(input, sendToServer, { signal, onProgress });`,
};
