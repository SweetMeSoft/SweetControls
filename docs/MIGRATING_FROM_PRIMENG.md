# Migrate from PrimeNG

This guide comes from a production Angular application that replaced PrimeNG in 14 files. Its initial transfer went from 124 kB to 98 kB, and all files together from 328 kB to 181 kB. Migrate one screen at a time: both libraries can run in the same application.

## 1. Set up the styles

PrimeNG injects unlayered styles that win over cascade layers. SweetControls uses the `sweetcontrols` layer. With Tailwind 4, declare the order first so its reset stays below the controls and its utilities above them:

```css
@layer theme, base, sweetcontrols, components, utilities;
@import "tailwindcss";
@import "@sweetmesoft/sweetcontrols/all.css";

:root {
  --sc-accent: #3b7e82;
  --sc-font: var(--font-sans);
}
```

Set `data-sc-theme` to `light`, `dark`, or `system` on `<html>`. Check the contrast of a custom accent, or let `applyPalette` adjust it.

Tailwind classes that PrimeNG used to override start to apply. Review the classes left on each control you replace.

## 2. Replace the controls

| PrimeNG | SweetControls |
| --- | --- |
| `pButton` | `class="sc-button"` with `data-variant`, `data-tone`, and `data-size` |
| `pInputText`, `pTextarea` | `class="sc-input"` on the same element |
| `p-inputNumber` | `input[type="number"]` and `enhanceNumberInput` |
| `p-floatLabel` | `<div class="sc-float">` with the label last. `variant="in"` is `data-variant="in"` |
| `p-select` | Native `<select class="sc-select">` with `[ngValue]`. Add `enhanceCombobox` when it needs search |
| `p-multiSelect`, `p-autoComplete` | `enhanceCombobox` on a `multiple` select, or with `load` for remote options |
| `p-datePicker` | Native date input and `enhanceDatePicker` or `enhanceDateRange` |
| `p-dialog` | `<dialog class="sc-dialog">` and `openDialog`. Add `makeDialogMovable` for `draggable` and `resizable` |
| `p-dialog [dismissableMask]` | `openDialog(dialog, { dismissible: true })` |
| `p-confirmDialog` | `confirmAction`, or `confirmDialog` with your own markup |
| `DialogService` | `openDialog` on a dialog that a component renders. It resolves to the return value |
| `p-table` with your own rows | `<table class="sc-table">` and `enhancePager` |
| `p-table` with sorting, filters, or lazy loading | `enhanceTable` |
| `p-toast`, `p-message` | `showToast`, `sc-message` |
| `pTooltip` | `bindTooltip` |
| `p-tabs`, `p-accordion`, `p-menu`, `p-popover`, `p-drawer` | `enhanceTabs`, `sc-accordion`, `bindMenu`, `sc-popover`, `sc-drawer` |
| `p-tag`, `p-chip`, `p-avatar`, `p-skeleton` | `sc-badge`, `sc-chip`, `sc-avatar`, `sc-skeleton` |

The [playground](https://sweetmesoft.github.io/SweetControls/) has Angular and React wrappers for the dialog and the pager. Copy them into your project.

## 3. Watch for these differences

- `[ngValue]` keeps numbers and `null`. A plain `value` turns them into strings.
- A floating label rests inside a text field only when the field has a `placeholder`, and inside a select only with an empty first option.
- `enhancePager` pages start at zero. After filtering, call `update({ total })`. If the current page no longer exists, it moves to the last one and calls `onChange`.
- A native dialog keeps its content between openings. Create the content on each opening when a form must start clean.
- Firefox opens its own option list for selects, since it does not support customizable selects.
- There is no table editing, row grouping, or chart.

## 4. Remove PrimeNG

Uninstall `primeng`, `@primeng/themes` or `@primeuix/themes`, and `primeicons` if no `pi` class remains. Remove `providePrimeNG`. Remove `@angular/animations` too if nothing else imports it. Then import only the stylesheets you use, listed in the [README](../README.md#load-only-what-you-use).

For each screen, check the first focus, Escape, the close button, and the focus return of every dialog. Compare the requests each form sends before and after.
