# SweetControls project plan

SweetControls is a public, MIT-licensed library of framework-independent web controls by SweetMeSoft. It will ship standard HTML patterns, CSS, and JavaScript modules that work in a plain browser page and can also be used from Angular, React, Astro, or other frameworks. The default theme will look complete on its own and support light, dark, and system modes.

## Scope and reference

The [PrimeNG 22.1.6 public catalog](https://primeng.dev/components) is the reference inventory for the behaviors SweetControls should cover. The 93 catalog entries below are a coverage checklist. Several entries share a browser primitive or belong to the same SweetControls API. Parity will be measured by user-visible behavior, such as filtering a grouped list, restoring focus after a dialog closes, or selecting and editing table rows. SweetControls will use original implementation code, APIs, styles, assets, examples, and documentation, with its own visual identity. [PrimeNG release notes](https://primeng.dev/changelog) · [PrimeUI licensing announcement](https://primeui.dev/nextchapter)

SweetMeSoft is the author and copyright holder for the initial work. The [MIT license](LICENSE) permits personal and commercial use, modification, and redistribution and requires retaining the copyright and permission notices in copies or substantial portions. Any optional third-party assets will need a compatible license and their own required notices. Accept icons as caller-provided SVG by default so the core can stay dependency-free.

## Browser-first architecture

- **Native controls first.** Style real buttons, links, inputs, textareas, selects, checkboxes, radios, ranges, fieldsets, and tables. Preserve native semantics, labels, autofill, validation, form submission, and reset. Provide CSS classes and documented HTML patterns for these controls.
- **JavaScript for added behavior.** Enhance native markup through ES modules. Use `<dialog>` with `showModal()` for modal dialogs and the Popover API where it meets the browser policy and interaction requirements. Use JavaScript placement as a fallback where needed. Keep listeners and observers tied to the instance lifecycle.
- **Custom elements for composite widgets.** Use autonomous `sc-*` elements when an explicit lifecycle and public interface make the control easier to consume. Prefer light DOM where native semantics and application styling benefit. Use Shadow DOM selectively with documented CSS custom properties, slots, and parts. For custom controls that participate directly in forms, verify `ElementInternals` behavior for value, validity, reset, disabled state, and state restoration. [Custom elements](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements) · [ElementInternals](https://developer.mozilla.org/en-US/docs/Web/API/ElementInternals)
- **A small public API.** Use scoped CSS classes, native attributes and events where they fit, and explicit properties for structured data. Document custom event payloads and whether events bubble, cross shadow boundaries, or are cancelable. Keep native input/change semantics for form controls. Make module imports safe in build and server contexts by deferring browser registration until a browser entry point runs. Provide per-control imports and optional registration modules.
- **Use and packaging.** Ship standards-based CSS and ES modules with zero framework or runtime package dependencies. Provide a plain HTML quickstart using a stylesheet and module script, and a versioned npm package with public exports and type declarations. Framework examples or optional adapters consume that same package. For example, an Angular form adapter may expose a custom value without changing the standalone control. [Angular value accessor](https://angular.dev/api/forms/DefaultValueAccessor)
- **Application-owned data and text.** Expose callbacks for application data, file upload transports, and formatting. Support overrideable strings, locale-aware number and date formatting, and right-to-left layout. Treat consumer text as text by default. Use DOM nodes or documented render callbacks for richer content.

## Default theme and customization

Define a scoped CSS cascade layer and public `--sc-*` tokens. Start with semantic tokens for page and raised surfaces, text, muted text, borders, focus, accent, text on accent, success, warning, danger, and info. Add typography, spacing, radius, elevation, motion, and control height tokens. Allow component-level overrides such as `--sc-button-bg` where semantic tokens alone are insufficient. Consumers can override tokens at the page, section, or control level. Keep resets scoped to the controls.

Use a light baseline, follow `prefers-color-scheme` in system mode, and support explicit `data-sc-theme="light"` and `data-sc-theme="dark"` overrides. Apply `color-scheme` to keep native controls in sync. The consuming app can set a saved preference before first paint. Dialogs and popovers must resolve the theme of the control that opens them. Document one brand recoloring example and one page with differently themed regions. [CSS color-scheme](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/color-scheme) · [System color preference](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40media/prefers-color-scheme)

| Token | Light starting value | Dark starting value |
| --- | --- | --- |
| `--sc-surface` | `#FFFFFF` | `#111827` |
| `--sc-surface-raised` | `#F1F5F9` | `#1F2937` |
| `--sc-text` | `#172033` | `#F8FAFC` |
| `--sc-text-muted` | `#475569` | `#CBD5E1` |
| `--sc-border` | `#64748B` | `#94A3B8` |
| `--sc-accent` | `#0F766E` | `#5EEAD4` |
| `--sc-on-accent` | `#FFFFFF` | `#042F2E` |
| `--sc-focus` | `#1D4ED8` | `#93C5FD` |

Extend these proposed defaults with state tokens for hover, active, disabled, invalid, selected, and busy. Verify contrast against the surface where each state actually appears, including keyboard focus next to accent colors. Support forced colors and reduced motion.

## Core component inventory

| PrimeNG category | Catalog entries | SweetControls implementation direction |
| --- | --- | --- |
| Form (28) | `AutoComplete`, `CascadeSelect`, `Checkbox`, `DatePicker`, `FloatLabel`, `IconField`, `IftaLabel`, `InputColor`, `InputGroup`, `InputMask`, `InputNumber`, `InputOtp`, `InputPassword`, `InputTags`, `InputText`, `KeyFilter`, `Knob`, `Label`, `Listbox`, `RadioButton`, `Rating`, `Select`, `SelectButton`, `Slider`, `Textarea`, `ToggleButton`, `ToggleSwitch`, `TreeSelect` | Native inputs, shared field structure, and opt-in visual label variants. Add accessible combobox, listbox, tree picker, formatted inputs, and calendar controls as interaction patterns are validated. |
| Button (3) | `Button`, `SpeedDial`, `SplitButton` | Style native buttons and add menu-backed action groups with an accessible primary action. |
| Data (10) | `DataView`, `OrderList`, `OrgChart`, `Paginator`, `PickList`, `Table`, `Timeline`, `Tree`, `TreeTable`, `VirtualScroller` | Start with semantic lists, tables, and pagination. Share selection, paging, keyboard navigation, and reorder behavior where the interaction is the same. Add virtualization and hierarchical grid behavior after the basic table ships. |
| Panel (10) | `Accordion`, `Card`, `Divider`, `Fieldset`, `Panel`, `ScrollArea`, `Splitter`, `Stepper`, `Tabs`, `Toolbar` | Use HTML sections, fieldsets, disclosure controls, and CSS layout. Add keyboard interaction for composite tabs, steppers, toolbars, and resizable panels. |
| Overlay (7) | `ConfirmDialog`, `ConfirmPopup`, `Dialog`, `Drawer`, `DynamicDialog`, `Popover`, `Tooltip` | Build on shared dialog and popup behavior with appropriate modality, cancel/confirm results, placement, dismissal, focus restoration, and stacking. |
| Menu (9) | `Breadcrumb`, `CommandMenu`, `ContextMenu`, `Dock`, `MegaMenu`, `Menu`, `Menubar`, `Sidebar`, `TieredMenu` | Use links and landmarks for navigation and give application menus their own keyboard model. Add a command palette, contextual actions, and nested or collapsible navigation. |
| Messages (2) | `Message`, `Toast` | Provide inline status and an announcement region with severity, optional actions, and dismissible messages. |
| Media (3) | `Carousel`, `Gallery`, `Compare` | Use images and native buttons or ranges with touch and keyboard support. Give users control over autoplay and respect reduced motion. |
| File (1) | `FileUpload` | Combine a native file input with an optional drop zone, file constraints, queue, progress, cancel/retry, and an application-supplied upload transport. |
| Miscellaneous (20) | `AnimateOnScroll`, `AutoFocus`, `Avatar`, `Badge`, `Bind`, `BlockUI`, `Chip`, `ClassNames`, `Fluid`, `FocusTrap`, `Inplace`, `MeterGroup`, `ProgressBar`, `ProgressSpinner`, `Ripple`, `ScrollTop`, `Skeleton`, `StyleClass`, `Tag`, `Terminal` | Use lightweight CSS and DOM patterns. Use native APIs and class manipulation for equivalents of framework-only utilities, and model the terminal as an application-supplied command interface. |

Each control specification will list supported states, keyboard and pointer behavior, form integration where applicable, API and theming hooks, examples, and verified coverage. Capture the meaningful variations from the public examples in independently written acceptance cases. Start with these reference workflows:

| Workflow | Coverage to verify |
| --- | --- |
| Select and autocomplete | Single and multiple selection, grouping, search, clear, disabled options, empty and loading states, async response ordering, and rendering selected values as tags. [PrimeNG Select](https://primeng.dev/select) |
| Date and time | Single dates, multiple dates, ranges, min/max, locale formatting, keyboard navigation, and a date-only value contract that avoids unintended time-zone shifts. [PrimeNG DatePicker](https://primeng.dev/datepicker) |
| Data table | Local and server-side sort/filter/page modes, selection, loading and empty states, column and cell interactions, and progressive additions for editing, grouping, sticky columns, CSV export, and virtualization. [PrimeNG Table](https://primeng.dev/table) |
| File upload | Browse and keyboard activation, drag and drop, multiple files, accepted types and size checks, progress, cancel, retry, and custom transports. [PrimeNG FileUpload](https://primeng.dev/fileupload) |

## Migration priorities

The order of work follows how SweetMeSoft applications use PrimeNG. A December 2026 scan of 14 Angular front ends counted the import statements for each module. Combined rows show the highest project count of their modules.

| PrimeNG module | Imports | Projects | SweetControls | Status |
| --- | --- | --- | --- | --- |
| Button | 328 | 10 | `sc-button`, `sc-button-group` | Ready |
| InputText, Textarea | 307 | 12 | `sc-input` | Ready |
| Select | 161 | 12 | `sc-select`, `enhanceCombobox` | Ready. Needs a form adapter for programmatic values |
| Dialog, ConfirmDialog | 201 | 10 | `sc-dialog`, `confirmDialog`, `confirmAction` | Ready |
| FloatLabel, IconField | 162 | 10 | `sc-float`, `sc-icon-field` | Ready |
| Table, Paginator | 137 | 11 | `enhanceTable` | Local and remote paging, sorting, filters, selection, numbered pages. Missing row expansion, column filter menus, grouping, editing, virtual scroll |
| Tooltip | 116 | 6 | `bindTooltip` | Ready. Needs a one-line form without extra markup |
| Toast, Message | 122 | 9 | `showToast`, `sc-message` | Ready |
| Tag, Badge, Chip, Avatar | 127 | 5 | `sc-badge`, `sc-count`, `sc-chip`, `sc-avatar` | Ready |
| Card, Divider, Toolbar, Skeleton, ProgressSpinner | 135 | 3 | `display.css` | Ready |
| DynamicDialog | 64 | 3 | Native dialog hosted by the framework adapter | Pending |
| DatePicker | 36 | 6 | `enhanceDatePicker` | Single dates. Missing ranges, multiple dates, month view, time |
| Checkbox, ToggleSwitch, RadioButton, SelectButton | 80 | 4 | `sc-choice`, `sc-switch`, `sc-segmented` | Ready |
| MultiSelect, AutoComplete | 32 | 5 | `enhanceCombobox` | Local options. Missing remote suggestions and select all |
| InputNumber | 28 | 8 | `bindNumberPreview` | Missing in-place currency and grouping |
| FileUpload | 23 | 3 | `bindFilePicker`, `uploadFiles` | Ready |
| Password | 17 | 5 | `bindPasswordToggle` | Missing strength meter |
| Tabs, Accordion, Steps, Stepper, Menu, Popover, Drawer | 49 | 4 | `enhanceTabs`, `sc-accordion`, `sc-steps`, `bindMenu`, `overlays.css` | Ready |
| Chart | 15 | 3 | Separate module | Pending decision |

Next, in order:

1. **Framework adapters.** Publish optional Angular and React entry points over the same modules, starting with a `ControlValueAccessor` for the combobox, a dialog service, and a toast service. Forms that write values from code do not update the combobox today without a `change` event or `refresh()`.
2. **Number input** with in-place currency and grouping while keeping a plain numeric form value.
3. **Table additions**: row expansion, column filter menus, and CSV export, then virtual scroll.
4. **Date ranges and time**, then remote combobox suggestions.
5. **Pilot migration** of one small application to validate the API before publishing 1.0.

## Delivery sequence

1. **Foundation.** Create the package boundaries, theme tokens, plain HTML examples, and browser test infrastructure. Ship the first vertical slice with a button, a field with label/help/error, a native select, and a confirmation dialog. Demonstrate submitting a native form and confirming a destructive action in light, dark, and system modes.
2. **Common application controls.** Add the remaining simple form controls, grouped inputs, formatted inputs, disclosure and tabs, basic navigation, message and toast, popover, drawer, tooltip, badges, and progress. Add file selection and upload transport hooks.
3. **Composite controls and data.** Add searchable and hierarchical selection, date/time pickers, menu families, keyboard-operable reorder and transfer, table and paginator, tree, tree table, and virtualization. Deliver a usable semantic table before adding grid editing and large-data behavior.
4. **Complete core coverage.** Fill gaps in specialized inputs, navigation, layout, media, and utility entries from the inventory. Record which catalog capabilities are covered by documented HTML, CSS, or DOM patterns. Publish a coverage matrix for supported behaviors and browser limitations.
5. **Advanced modules.** Assess Charts, DataGrid, Diagram, Gantt Chart, Scheduler, Task Board, Text Editor, PDF Viewer, and Spreadsheet as separate deliverables. These capabilities come from the [PrimeUI PRO listing](https://primeui.dev/pricing) and have larger rendering, data, or editing requirements. Define each project's MVP, accessibility model, and licensing for any optional engine before scheduling it. Track these independently from the core inventory.

## Release acceptance criteria

- A static HTML page can load the built CSS and ES modules without a bundler. A small framework consumer uses the same distribution, including in a form, and one server-rendered build verifies that module imports are safe.
- The first supported browser matrix includes current Chromium, Firefox, and Safari, plus touch checks on iOS Safari and Android Chrome. Record tested versions for each release. Use widely available web features for essential paths or document and test the fallback.
- Forms preserve labeling, submission values, validation, reset, disabled behavior, and autofill where applicable. Composite controls support keyboard navigation, visible focus, and documented dismissal and focus return behavior.
- Default themes are checked for applicable WCAG 2.2 AA criteria, including contrast, focus visibility, and reflow. Use automated accessibility checks plus manual keyboard and screen-reader checks for composite controls. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/patterns/)
- Each public control ships with a working example, states and keyboard documentation, stable public selectors and hooks, and tests for the interactions it owns. Include the MIT license in the npm package and release archives. Use semantic versioning for documented public interfaces.
