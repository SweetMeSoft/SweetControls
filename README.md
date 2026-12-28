# SweetControls

SweetControls is a lightweight library of native web controls by SweetMeSoft. It ships plain CSS and optional JavaScript modules with zero runtime dependencies. Use the same files from a static page or a framework application.

Try the [interactive controls playground](https://sweetmesoft.github.io/SweetControls/).

Available controls include buttons, form fields, native and searchable selects, a date picker, switches, segmented controls, data tables, menus, dialogs, drawers, popovers, toasts, tabs, steps, cards, avatars, and file selection. See the [project plan](PROJECT_PLAN.md) for the wider catalog.

## Getting started

The library is plain CSS and JavaScript, so it needs no framework, build step, or runtime dependency. In an HTML page, load the files from a CDN or copy the `src` folder into your site:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/SweetMeSoft/SweetControls@main/src/all.css">
<script type="module">
  import { enhanceDatePicker } from "https://cdn.jsdelivr.net/gh/SweetMeSoft/SweetControls@main/src/index.js";
</script>
```

In a project with a bundler, install it from GitHub. It is not on the npm registry yet.

```sh
npm install github:SweetMeSoft/SweetControls
```

```js
import "@sweetmesoft/sweetcontrols/all.css";
import { enhanceDatePicker } from "@sweetmesoft/sweetcontrols";
```

Both entry points cover the whole library. Pin a commit in production, because `main` changes. Each control also has its own stylesheet and module, described below, for pages that need less. The playground has complete examples for Angular, React, and Next.js.

### Load only what you use

`all.css` is 8.7 kB with Brotli once minified. Importing single stylesheets sends less. A form application with dialogs and tables needs `styles.css`, `forms.css`, `dialog.css`, and `table.css`, which add up to 5.6 kB. Always import `styles.css` first.

| Stylesheet | Contents | Brotli |
| --- | --- | --- |
| `styles.css` | Tokens, buttons, inputs, selects, choices, badges, messages, tabs, disclosures, basic dialogs | 3.3 kB |
| `forms.css` | Floating labels, switches, icon fields, segmented controls, breadcrumbs, pagination | 1.7 kB |
| `table.css` | Data tables and the pager | 1.3 kB |
| `datepicker.css` | Calendar. Needs `overlays.css` | 1.3 kB |
| `display.css` | Cards, avatars, chips, steps, skeletons, toolbars | 1.2 kB |
| `combobox.css` | Searchable selects | 1.1 kB |
| `overlays.css` | Popovers, menus, drawers, tooltips, toasts | 0.9 kB |
| `motion.css` | Animation | 0.7 kB |
| `dialog.css` | Fixed header, scrolling body, moving and resizing | 0.5 kB |
| `themes.css` | Built-in palettes | 0.2 kB |

Header filters in tables also need `overlays.css`. Moving from PrimeNG? Read the [migration guide](https://github.com/SweetMeSoft/SweetControls/blob/main/docs/MIGRATING_FROM_PRIMENG.md).

## Use the stylesheet

Import `@sweetmesoft/sweetcontrols/styles.css` from an installed package, or serve `src/sweetcontrols.css` as a static stylesheet. Apply classes to the original HTML elements, preserving their form attributes and events.

```html
<link rel="stylesheet" href="/src/sweetcontrols.css">

<form data-sc-theme="system">
  <div class="sc-field">
    <label class="sc-label" for="name">Display name</label>
    <input class="sc-input" id="name" name="name" required aria-describedby="name-hint">
    <p class="sc-hint" id="name-hint">Shown on notifications you send.</p>
  </div>
  <button class="sc-button" type="submit">Save settings</button>
</form>
```

Use `data-variant="secondary"`, `"soft"`, `"ghost"`, or `"danger"` to style a button, and `data-tone="success"`, `"warning"`, `"info"`, or `"danger"` to recolor any variant. `data-size="small"` and `"large"` change the size, `data-icon` makes a square icon button that needs an `aria-label`, and `aria-busy="true"` shows a spinner. Join adjacent buttons with an `sc-button-group` wrapper. Use `aria-invalid="true"` and link an error message with `aria-describedby` when showing an application-supplied error. The browser still handles native validation. For a select, use `class="sc-select"`. Browsers with [customizable selects](https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms/Customizable_select) also style its option list, and others open their native list. A selected option longer than the field ends in an ellipsis. For a checkbox or radio, apply `class="sc-choice"` to the input and `class="sc-check"` to the surrounding label.

## Form enhancements and navigation

Load `@sweetmesoft/sweetcontrols/forms.css` for switches, password groups, breadcrumbs, and pagination. A switch uses a native checkbox with `role="switch"` inside a `sc-check sc-switch` label, followed by a `sc-switch-track` span with `aria-hidden="true"` and the visible label. Style navigation lists with `sc-breadcrumbs` or `sc-pagination` and mark the current link with `aria-current`.

The optional `@sweetmesoft/sweetcontrols/forms` module exports `bindNumberPreview(input, output, { locale, format, signal })` and `bindPasswordToggle(input, button, { signal })`. The preview applies `Intl.NumberFormat` to a separate output, preserving the number input and the value submitted by the form. The password helper uses a regular button with `type="button"` and updates `aria-pressed`. Use native input types and attributes for colors, dates, and one-time codes. The playground shows the complete markup.

For a floating label, wrap a control in `sc-float` and put its `sc-label` last. It works with inputs, textareas, native selects, searchable selects, icon fields, and date inputs. Text controls need a `placeholder`, and selects need an empty first `<option value=""></option>`, so the label can rest inside while the field is empty. Set `data-variant="over"` to move the label above the field or `"in"` to keep it inside a taller field. The default sits on the border. Native date inputs always show their own format, so their label stays raised.

`sc-icon-field` positions an SVG before or after an input. `sc-segmented` turns a radio group, or buttons with `aria-pressed`, into a segmented control.

## Format numbers and currency

Call `enhanceNumberInput(input, { locale, format })` from `@sweetmesoft/sweetcontrols/number` on a labelled `input[type="number"]` with an ID. `format` takes `Intl.NumberFormat` options, such as `{ style: "currency", currency: "COP" }`. Grouping and symbols appear while typing, and the native input keeps the plain value for form submission, validation, reset, and framework bindings. Decimals follow the native `step`, so use `step="0.01"` for cents. For percentages use `{ style: "unit", unit: "percent" }`, which keeps 25 as 25%. Values set from code are formatted on their own.

## Display patterns

Load `@sweetmesoft/sweetcontrols/display.css` for CSS-only patterns: `sc-card`, `sc-avatar` and `sc-avatar-group`, `sc-chip`, `sc-count` (place it in `sc-overlay` to pin it to a control), `sc-divider`, `sc-toolbar`, `sc-spinner`, `sc-skeleton`, and `sc-steps`. Mark the active step with `aria-current="step"`; later steps render as pending. An `sc-accordion` wrapper joins several `sc-disclosure` elements, and a shared `name` on the native `<details>` keeps one open at a time.

## Searchable selection

Load `@sweetmesoft/sweetcontrols/combobox.css` and call `enhanceCombobox(select, options)` from `@sweetmesoft/sweetcontrols/combobox`. Start with a labelled native select with an ID. Use `optgroup` for section headings, `multiple` for removable selections, and `data-search` on options for aliases such as product codes. Empty values are placeholders. Disabled options stay visible and cannot be chosen.

The native select owns the form name, values, required validation, and reset behavior. The enhanced search uses arrow keys and Enter and closes with Escape. Matching ignores accents and renders at most 60 options by default. Override `limit`, `locale`, or `messages` when needed. Values, options, and the disabled state changed from code or by a framework appear on their own. Pass `selectAll: true` on a multiple select for a button that selects every match, and `maxChips` to change how many selections appear before a count.

For remote suggestions, pass `load(query, { signal })` and return `[{ value, label, disabled }]`. `delay` waits after typing and `minLength` sets how many characters start a search. Selected options stay in the native select while results change, and superseded requests are aborted. To show an initial or code-assigned value, render its `<option>` first.

`destroy()` restores the original native control. [ARIA combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/)

## Data tables

Load `@sweetmesoft/sweetcontrols/table.css` and call `enhanceTable(table, options)` from `@sweetmesoft/sweetcontrols/table`. Use a semantic table with column headers and an accessible name. A button with `data-sc-sort="columnKey"` inside a header toggles its sort direction. Supply `columns` in display order and either `rows` for local data or an asynchronous `load(query)` for remote data. The returned page has `{ rows, total }`, where `total` is the count after filtering. Query pages are zero-based.

Pass an empty element as `controls.pages` to show up to five numbered page buttons. Connect ordinary inputs and buttons through `controls` for search, exact-value column filters, page size, navigation, and optional checkbox selection. Selection uses stable keys and remains intact when changing pages or filters. `getSelectedKeys()` returns copies of the selected keys as strings. `setRows()` replaces local data, and `refresh()` retries the current query. The remote query includes an `AbortSignal`, and older responses are ignored. The playground demonstrates both local and simulated remote modes. [ARIA sortable table example](https://www.w3.org/WAI/ARIA/apg/patterns/table/examples/sortable-table/)

For a filter in a column header, add `<button class="sc-table-filter" type="button" aria-label="Filter hours"></button>` next to the sort button, call `enhanceTableFilter(button, { type })` from `@sweetmesoft/sweetcontrols/table-filter`, and pass the result in `controls.filters`. The types are `text`, `number`, `date`, and `set`, which lists its `options` as checkboxes. A remote query receives `{ contains }`, `{ min, max }`, or an array of values. Dates are compared as ISO strings.

Pass `expand(row)` to show its returned text or node below a row, and add an empty `<td>` at the start of the header row for the button column. Set `virtual: true` to scroll thousands of local rows without pages. It needs an `sc-table-scroll` wrapper, keeps every row the same height, and cannot be combined with `expand` or `load`.

`getRows()` returns every local row that matches the filters. `toCSV(rows, columns, { locale })` and `downloadCSV(name, text)` from `@sweetmesoft/sweetcontrols/csv` export them. The locale chooses the decimal mark and the separator that Excel expects there, a column's `label` names its header, and its `csv(value, row)` changes the exported value. Text that a spreadsheet would run as a formula gets a leading apostrophe.

When a framework or your own code renders the rows, call `enhancePager(nav, { total, pageSize, onChange })` from `@sweetmesoft/sweetcontrols/pager` on an empty `<nav class="sc-pager" aria-label="…">`. It adds the first, previous, numbered, next, and last buttons, and calls `onChange(page)` with a zero-based page. Call `update({ total })` after filtering. If the current page no longer exists, the pager moves to the last one and calls `onChange`. `messages` translates the labels. `enhanceTable` uses the same module through `bindPager(controls, options)`, which connects buttons you already have.

Only the current page has DOM rows. Local data caches its search index and reuses filtered and sorted results when changing pages. Call `destroy()` to remove listeners and cancel work when unmounting a bound table.

## Customize a theme

Set `data-sc-theme` to `"system"`, `"light"`, or `"dark"` on the document or a section. System mode follows the operating system. Scoped themes and custom properties inherit through the DOM. SweetControls applies packaged styles in the `sweetcontrols` cascade layer.

### Combine with Tailwind or another reset

A reset such as Tailwind's sets margins, borders, and backgrounds on every element, so it must come before SweetControls. Declare the layer order before any import. Utilities placed last still override the controls.

```css
@layer theme, base, sweetcontrols, components, utilities;
@import "tailwindcss";
@import "@sweetmesoft/sweetcontrols/all.css";
```

A reset outside any layer always wins over layered styles. Import it into one with `@import "reset.css" layer(base);`.

### Built-in palettes

Load `@sweetmesoft/sweetcontrols/themes.css` to use the built-in `teal`, `cobalt`, `plum`, and `copper` palettes. Set `data-sc-palette` independently of the light or dark mode. Apply it on `<html>` for the whole page or on a container to recolor just one section. The playground has a Palette selector and a separate Theme selector.

```html
<section data-sc-theme="dark" data-sc-palette="cobalt">
  <button class="sc-button" type="button">Preview</button>
</section>
```

```css
.account-area {
  --sc-accent: light-dark(#4338ca, #a5b4fc);
  --sc-on-accent: light-dark(#fff, #1e1b4b);
  --sc-radius: 0.75rem;
}
```

Override semantic tokens such as `--sc-surface`, `--sc-text`, and `--sc-focus`, or use per-control overrides such as `--sc-button-bg`, `--sc-input-border`, and `--sc-dialog-width`. Check contrast in both modes when overriding the default colors. The shipped paired palettes use the broadly supported [CSS light-dark() function](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/color_value/light-dark).

### Use your own colors

`applyPalette(element, colors)` from `@sweetmesoft/sweetcontrols/theme` accepts a hex color, or an object with `accent`, `success`, `warning`, `danger`, and `info`. It generates light and dark values, and shifts lightness only when text on or in that color would fall below the WCAG AA contrast ratio. It returns a function that removes the palette. `createPalette(colors)` returns the same custom properties as an object for server rendering or a static stylesheet. The playground can export that CSS from a color picker.

## Enable motion

Load `@sweetmesoft/sweetcontrols/motion.css` after the control styles to enable press feedback, switch transitions, and animated dialogs, drawers, popovers, search lists, tooltips, and toasts. Dialogs and popovers animate out on browsers that can make the closing panel inert. Set `--sc-motion-fast`, `--sc-motion-panel`, or `--sc-motion-ease` to adjust timing. The stylesheet respects the system reduced-motion preference, and `data-sc-motion="off"` disables motion for a container. [CSS transitions](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Transitions/Using)

## Open a confirmation dialog

Style a native `<dialog>` with `sc-dialog`. Give it an accessible name and keep any dialog form outside other forms. Use `<form method="dialog">` with submit buttons whose values are `cancel` and `confirm`. Put `autofocus` on the cancel button for destructive actions.

The optional `confirmDialog(dialog, { signal })` helper is exported from `@sweetmesoft/sweetcontrols/dialog`. It resolves to `true` only for the `confirm` result. Escape, other return values, and an abort signal resolve to `false`. The dialog must be connected and closed, and rejects overlapping calls. Abort the signal when a view that owns an open dialog is unmounted.

When there is no markup to reuse, `confirmAction({ title, message, confirmLabel, cancelLabel, tone })` from the same module builds the dialog, resolves to the same boolean, and removes it. The text is inserted as plain text. With `tone: "danger"` the cancel button receives focus first.

## Dialogs with a fixed header

Load `@sweetmesoft/sweetcontrols/dialog.css`, included in `all.css`, for dialogs taller than the screen. Put an `sc-dialog-header`, an `sc-dialog-body`, and optionally an `sc-dialog-actions` directly inside an `sc-dialog`. The body scrolls between the other two. It also works in a drawer.

```html
<dialog class="sc-dialog" aria-labelledby="address-title">
  <form class="sc-dialog-header" method="dialog">
    <h2 id="address-title">Delivery address</h2>
    <button class="sc-button" data-variant="ghost" data-size="small" data-icon aria-label="Close"><svg>…</svg></button>
  </form>
  <form class="sc-dialog-body" id="address-form" method="dialog">…</form>
  <div class="sc-dialog-actions">
    <button class="sc-button" type="submit" form="address-form" value="save">Save address</button>
  </div>
</dialog>
```

The header form closes the dialog without JavaScript. Give the body `tabindex="0"` when it holds only text, so it can be scrolled with the keyboard.

`openDialog(dialog, { dismissible, signal })` from `@sweetmesoft/sweetcontrols/dialog` opens it and resolves to the `value` of the button that closed it, or to an empty string after Escape or an abort. Focus goes to the first field of the body instead of the close button, unless another element has `autofocus`. `dismissible: true` also closes on a click outside. With `showModal()`, add `autofocus` and `closedby="any"` yourself.

`makeDialogMovable(dialog, { movable, resizable, signal })` from `@sweetmesoft/sweetcontrols/dialog-move` lets people drag the dialog by its header, and resize it from the corner with `resizable: true`. The dialog stays inside the window and keeps its place until `reset()`. Neither works from the keyboard, so the content must also be usable at the original place and size.

## Pick a date

Wrap a native `input[type="date"]` in an `sc-date` element, load `@sweetmesoft/sweetcontrols/datepicker.css`, and call `enhanceDatePicker(input, options)` from `@sweetmesoft/sweetcontrols/datepicker`. It adds a calendar button and popover. The native input keeps typing, `min`, `max`, validation, reset, and a `YYYY-MM-DD` value with no time zone shift. Touch devices keep their system picker.

The same function accepts `type="datetime-local"`, which adds a time field and keeps the panel open until Done, and `type="month"`, which shows months instead of days. `defaultTime` sets the time used when a day is chosen first.

For a range, put two date inputs in their own `sc-date` elements inside an `sc-date-range` group and call `enhanceDateRange(start, end, options)`. Both buttons open one calendar. Values are written when both ends are chosen, and a typed end date before the start fails native validation.

Set `locale`, `firstDay` (1 for Monday to 7 for Sunday), `isDisabled(date)`, or `messages` as needed. `isDisabled` guides the calendar only, so validate typed dates separately. Arrow keys move by day and week, Page Up and Page Down by month, and Shift adds a year. `destroy()` or an aborted `signal` leaves the native input in place.

## Action menus

Give a `sc-popover sc-menu` element the `popover` attribute, fill it with `sc-menu-item` buttons or links that have `role="menuitem"`, and call `bindMenu(button, menu, { signal })` from `@sweetmesoft/sweetcontrols/menu`. It adds arrow keys, Home, End, typeahead, and closing on selection. Listen for ordinary click events on the items. Put a primary button and the menu button in an `sc-button-group` to build a split button.

## Popovers, drawers, tooltips, and toasts

Load `@sweetmesoft/sweetcontrols/overlays.css` for these patterns. Pair a button with `popovertarget` and a matching `sc-popover` element with the `popover` attribute. The browser handles Escape and outside clicks. Use `sc-dialog sc-drawer` on a native dialog to place it at the inline end. [Popover API](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API)

Import `bindTooltip(trigger, tooltip, { signal })` from `@sweetmesoft/sweetcontrols/tooltip`. Place the trigger and a hidden `sc-tooltip` sibling inside `sc-tooltip-anchor`. Give the tooltip `role="tooltip"` and an ID, and reference it from the trigger with `aria-describedby`. Keep the text supplemental and pass an abort signal if the tooltip can unmount while open. [ARIA tooltip pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/)

Import `showToast(region, message, options)` from `@sweetmesoft/sweetcontrols/toast`. Pass an existing `sc-toasts` region with `aria-live="polite"`. Toasts stay visible until dismissed by default. Set `duration` in milliseconds for automatic dismissal, which pauses on hover and keyboard focus. The function returns a dismissal callback. Specify `tone` and `dismissLabel` to set the visual severity and translate the button.

## Pick and upload files

Use a native `input[type="file"]` with `sc-input`, a label, and the appropriate `accept` and `multiple` attributes. Import `bindFilePicker(input, options)` from `@sweetmesoft/sweetcontrols/files` to add a `dropTarget`, file count and byte limits, and an `onSelection` callback with accepted files and rejection reasons. Dropped files replace the current selection and are present in native form submissions. A `signal` can remove the picker listeners when the view unmounts. File metadata checks improve picker feedback. Validate file contents and limits on the server for real uploads. [HTML accept attribute](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/accept)

Call `uploadFiles(input, transport, { signal, onProgress })` to pass a snapshot of the selected files to your transport. The transport receives `(files, { signal, onProgress })`, reports byte counts by calling `onProgress(loaded, total)`, and handles cancellation. The playground demonstrates the contract with a local simulation.

## Enhance linked panels into tabs

Mark up a list of links and place the linked panels directly under the same container. Give each link and panel a unique ID. Keep the panels visible in HTML so links and content are usable before the module runs. Use `tabindex="0"` on panels that start with non-focusable content.

```html
<div id="views">
  <nav class="sc-tab-list" aria-label="Project views">
    <a class="sc-tab" id="overview-tab" href="#overview">Overview</a>
    <a class="sc-tab" id="activity-tab" href="#activity">Activity</a>
  </nav>
  <div class="sc-tab-panel" id="overview" tabindex="0">Project overview</div>
  <div class="sc-tab-panel" id="activity" tabindex="0">Recent activity</div>
</div>
```

Import `enhanceTabs` from `@sweetmesoft/sweetcontrols/tabs` and call `enhanceTabs(document.querySelector('#views'))` for that group. The module adds the ARIA tab semantics, selects the panel matching the initial URL fragment when available, and supports Left, Right, Home, and End. Arrow keys immediately select the focused tab. Render a new group when changing the list of tabs. [WAI-ARIA Tabs Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/)

## Run locally

```sh
npm ci
npm run demo
```

The demo runs at [http://127.0.0.1:4173](http://127.0.0.1:4173).

```sh
npm test
npx playwright install --only-shell chromium firefox webkit
npm run test:browser
```

The package test checks runtime dependencies, server-safe imports, and per-file Brotli and gzip budgets. The browser suite covers form behavior, themes, dialog interactions, a narrow layout, and automated accessibility checks. Playwright, axe, and esbuild are development dependencies.

The Angular and React samples of the playground are compiled and used in a browser too:

```sh
npm run build
npm ci --prefix tests/frameworks
npm test --prefix tests/frameworks
```

`npm run build` writes minified single files to `dist`. To publish a version, run `npm version <version>`, push the commit and its tag, and publish a GitHub release for that tag.

## License

[MIT](LICENSE). Copyright SweetMeSoft.
