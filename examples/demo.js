import { confirmAction, confirmDialog, openDialog } from "../src/dialog.js";
import { makeDialogMovable } from "../src/dialog-move.js";
import { enhanceDatePicker, enhanceDateRange } from "../src/datepicker.js";
import { bindMenu } from "../src/menu.js";
import { enhanceCombobox } from "../src/combobox.js";
import { enhanceNumberInput } from "../src/number.js";
import { bindFilePicker, uploadFiles } from "../src/files.js";
import { bindNumberPreview, bindPasswordToggle } from "../src/forms.js";
import { enhanceTabs } from "../src/tabs.js";
import { showToast } from "../src/toast.js";
import { bindTooltip } from "../src/tooltip.js";
import { applyPalette, createPalette } from "../src/theme.js";
import { snippets } from "./snippets.js";
import "./records.js";

enhanceCombobox(document.querySelector("#storage-region"));
enhanceCombobox(document.querySelector("#project-labels"), { selectAll: true });

const given = ["Laura", "Mateo", "Valentina", "Samuel", "Isabella", "Tomás", "Camila", "Nicolás", "Mariana", "Andrés"];
const family = ["Peña", "Rojas", "Gómez", "Cárdenas", "Suárez", "Mejía", "Ortiz", "Vargas", "Quintero", "Salazar"];
const people = Array.from({ length: 5000 }, (_, index) => ({
  value: index + 1,
  label: `${given[index % 10]} ${family[Math.floor(index / 10) % 10]} ${String(index + 1).padStart(4, "0")}`,
}));
const plain = (text) => text.normalize("NFD").replace(/\p{Mark}/gu, "").toLowerCase();
async function searchPeople(text, { signal }) {
  await new Promise((resolve) => setTimeout(resolve, 350));
  signal.throwIfAborted();
  return people.filter(({ label }) => plain(label).includes(plain(text))).slice(0, 20);
}
enhanceCombobox(document.querySelector("#customer"), { load: searchPeople });
enhanceCombobox(document.querySelector("#recipients"), { load: searchPeople, minLength: 2, selectAll: true, maxChips: 3 });

const catalog = document.querySelector("#catalog-form");
const catalogResult = document.querySelector("#catalog-result");
catalog.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(catalog);
  const labels = data.getAll("labels");
  catalogResult.textContent = `Region: ${data.get("region")}. Labels: ${labels.join(", ") || "none"}.`;
});
catalog.addEventListener("reset", () => { catalogResult.textContent = ""; });

enhanceTabs(document.querySelector("#feedback-tabs"));
bindNumberPreview(document.querySelector("#sample-price"), document.querySelector("#price-preview"), {
  locale: "en-US",
  format: { style: "currency", currency: "USD" },
});
const invoice = document.querySelector("#invoice-total");
const invoiceValue = document.querySelector("#invoice-value");
const showInvoice = () => { invoiceValue.value = invoice.value || "nothing"; };
enhanceNumberInput(invoice, { locale: "es-CO", format: { style: "currency", currency: "COP" } });
enhanceNumberInput(document.querySelector("#exchange-rate"), { locale: "en-US", format: { style: "currency", currency: "USD" } });
enhanceNumberInput(document.querySelector("#float-amount"), { locale: "es-CO" });
invoice.addEventListener("input", showInvoice);
invoice.form.addEventListener("reset", () => setTimeout(showInvoice));
showInvoice();
bindPasswordToggle(document.querySelector("#sample-password"), document.querySelector("#show-password"));
document.querySelector("#form-examples").addEventListener("submit", (event) => event.preventDefault());

enhanceDatePicker(document.querySelector("#due-date"), {
  locale: "en-US",
  isDisabled: (date) => [0, 6].includes(new Date(date).getUTCDay()),
});
enhanceDatePicker(document.querySelector("#start-date"), {
  locale: "es-CO",
  messages: {
    open: "Elegir fecha", today: "Hoy", clear: "Borrar", previousMonth: "Mes anterior",
    nextMonth: "Mes siguiente", previousYear: "Año anterior", nextYear: "Año siguiente",
  },
});

const overlayResult = document.querySelector("#overlay-result");
const exportMenu = document.querySelector("#export-menu");
bindMenu(document.querySelector("#export-menu-button"), exportMenu);
exportMenu.addEventListener("click", (event) => {
  const item = event.target.closest("[role='menuitem']");
  if (item) overlayResult.textContent = `Selected: ${item.textContent}.`;
});
document.querySelector("#delete-workspace").addEventListener("click", async () => {
  const confirmed = await confirmAction({
    title: "Delete this workspace?",
    message: "Its projects and files are removed for every member.",
    confirmLabel: "Delete",
    tone: "danger",
  });
  overlayResult.textContent = confirmed ? "Workspace deleted (simulated)." : "Nothing was deleted.";
});

bindTooltip(document.querySelector("#tooltip-trigger"), document.querySelector("#sample-tooltip"));
const addressDialog = document.querySelector("#address-dialog");
const addressWindow = makeDialogMovable(addressDialog, { resizable: true });
document.querySelector("#open-dialog").addEventListener("click", async () => {
  addressWindow.reset();
  const result = await openDialog(addressDialog, { dismissible: true });
  overlayResult.textContent = result === "save" ? "Address saved (simulated)." : "Address unchanged.";
});
document.querySelector("#open-drawer").addEventListener("click", () => {
  document.querySelector("#sample-drawer").showModal();
});
document.querySelector("#send-toast").addEventListener("click", () => {
  showToast(document.querySelector("#notifications"), "Notification settings saved.", { tone: "success" });
});

const store = {
  get(key) { try { return localStorage.getItem(`sweetcontrols:${key}`); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(`sweetcontrols:${key}`, value); } catch { /* The choice still applies to this page. */ } },
};

const page = document.documentElement;
const palettePicker = document.querySelector("#palette");
const paletteForm = document.querySelector("#palette-form");
const colorInputs = [...paletteForm.querySelectorAll("[data-color]")];
let removePalette = () => {};

function showPalette() {
  const colors = Object.fromEntries(colorInputs.map((input) => [input.dataset.color, input.value]));
  removePalette();
  removePalette = palettePicker.value === "custom" ? applyPalette(page, colors) : () => {};
  page.dataset.scPalette = palettePicker.value;
  const lines = Object.entries(createPalette(colors)).map(([name, value]) => `  ${name}: ${value};`);
  document.querySelector("#palette-css").firstChild.textContent = `:root {\n${lines.join("\n")}\n}`;
}

function useCustomPalette() {
  palettePicker.value = "custom";
  store.set("palette", "custom");
  store.set("colors", JSON.stringify(Object.fromEntries(colorInputs.map((input) => [input.dataset.color, input.value]))));
  showPalette();
}

for (const block of document.querySelectorAll("pre")) {
  const code = document.createElement("code");
  code.textContent = snippets[block.dataset.code] ?? "";
  block.replaceChildren(code);
  const copy = document.createElement("button");
  copy.type = "button";
  copy.className = "sc-button code-copy";
  copy.dataset.variant = "secondary";
  copy.dataset.size = "small";
  copy.textContent = "Copy";
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      copy.textContent = "Copied";
    } catch {
      getSelection().selectAllChildren(code);
      copy.textContent = "Selected";
    }
    setTimeout(() => { copy.textContent = "Copy"; }, 1600);
  });
  const frame = document.createElement("div");
  frame.className = "code-frame";
  block.replaceWith(frame);
  frame.append(block, copy);
}

try {
  const saved = JSON.parse(store.get("colors") ?? "{}");
  for (const input of colorInputs) {
    if (/^#[\da-f]{6}$/i.test(saved[input.dataset.color])) input.value = saved[input.dataset.color];
  }
} catch { /* Ignore colors saved in an unreadable format. */ }

const themePicker = document.querySelector("#theme");
for (const picker of [themePicker, palettePicker]) {
  const saved = store.get(picker.id);
  if ([...picker.options].some((option) => option.value === saved)) picker.value = saved;
}
page.dataset.scTheme = themePicker.value;
showPalette();

themePicker.addEventListener("change", () => {
  page.dataset.scTheme = themePicker.value;
  store.set("theme", themePicker.value);
});
palettePicker.addEventListener("change", () => {
  store.set("palette", palettePicker.value);
  showPalette();
  if (palettePicker.value === "custom") location.hash = "theming";
});
paletteForm.addEventListener("input", useCustomPalette);
paletteForm.addEventListener("submit", (event) => event.preventDefault());
paletteForm.addEventListener("reset", () => setTimeout(useCustomPalette));

const views = [...document.querySelectorAll("[data-view]")];
const viewLinks = [...document.querySelectorAll(".side-nav a")];

function showView() {
  const id = location.hash.slice(1);
  const target = id && id !== "all" ? document.getElementById(id) : null;
  const current = target?.closest("[data-view]") ?? views[0];
  for (const view of views) view.hidden = id !== "all" && view !== current;
  const active = id === "all" ? id : current.id;
  for (const link of viewLinks) {
    if (link.hash === `#${active}`) {
      link.setAttribute("aria-current", "page");
      document.title = `${link.textContent} · SweetControls`;
    } else link.removeAttribute("aria-current");
  }
  if (target && target !== current) target.scrollIntoView();
  else scrollTo(0, 0);
}

addEventListener("hashchange", showView);
showView();

for (const selector of ["#float-warehouse", "#float-cities"]) enhanceCombobox(document.querySelector(selector));
enhanceDatePicker(document.querySelector("#float-date"));
enhanceDateRange(document.querySelector("#stay-start"), document.querySelector("#stay-end"));
enhanceDatePicker(document.querySelector("#pickup-time"));
enhanceDatePicker(document.querySelector("#billing-month"));
document.querySelector("#float-demo").addEventListener("submit", (event) => event.preventDefault());
document.querySelector("#float-variant").addEventListener("change", (event) => {
  for (const field of document.querySelectorAll("#float-demo .sc-float")) field.dataset.variant = event.target.value;
});
enhanceTabs(document.querySelector("#start-tabs"));

const form = document.querySelector("#settings");
const status = document.querySelector("#form-status");
const displayName = document.querySelector("#display-name");
const nameError = document.querySelector("#name-error");
const restoreDialog = document.querySelector("#restore-dialog");

function showNameError(invalid) {
  nameError.hidden = !invalid;
  if (invalid) {
    displayName.setAttribute("aria-invalid", "true");
  } else {
    displayName.removeAttribute("aria-invalid");
  }
  displayName.setAttribute("aria-describedby", invalid ? "name-hint name-error" : "name-hint");
}

displayName.addEventListener("invalid", () => showNameError(true));
displayName.addEventListener("input", () => {
  if (displayName.validity.valid) showNameError(false);
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const { displayName: name, frequency } = Object.fromEntries(new FormData(form));
  status.textContent = `Settings saved for ${name}. Frequency set to ${frequency.toLowerCase()}.`;
});

document.querySelector("#restore-button").addEventListener("click", async () => {
  if (await confirmDialog(restoreDialog)) {
    form.reset();
    showNameError(false);
    status.textContent = "Default settings restored.";
  }
});

const fileForm = document.querySelector("#file-demo");
const fileInput = document.querySelector("#sample-files");
const fileSelection = document.querySelector("#file-selection");
const uploadStatus = document.querySelector("#file-status");
const progress = document.querySelector("#file-progress");
const uploadButton = document.querySelector("#start-upload");
const cancelButton = document.querySelector("#cancel-upload");
let upload;

bindFilePicker(fileInput, {
  dropTarget: document.querySelector("#file-dropzone"),
  maxFiles: 3,
  maxFileBytes: 2 * 1024 ** 2,
  onSelection({ files, rejected }) {
    const reasonText = { type: "unsupported type", size: "too large", count: "file limit reached" };
    const failures = rejected.map(({ file, reason }) => `Skipped ${file.name} (${reasonText[reason]}).`);
    fileSelection.textContent = [`${files.length} selected.`, ...failures].join(" ");
    uploadButton.disabled = !files.length || Boolean(upload);
  },
});

async function simulateTransport(files, { signal, onProgress }) {
  const total = files.reduce((sum, file) => sum + file.size, 0);
  let loaded = 0;

  for (const file of files) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    signal.throwIfAborted();
    loaded += file.size;
    onProgress(loaded, total);
  }
}

fileForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (upload) return;

  upload = new AbortController();
  fileInput.disabled = true;
  uploadButton.disabled = true;
  cancelButton.disabled = false;
  progress.value = 0;
  uploadStatus.textContent = "Simulating upload…";

  try {
    await uploadFiles(fileInput, simulateTransport, {
      signal: upload.signal,
      onProgress(loaded, total) { progress.value = total ? 100 * loaded / total : 100; },
    });
    uploadStatus.textContent = "Simulation complete.";
  } catch (error) {
    uploadStatus.textContent = error.name === "AbortError" ? "Upload canceled." : "Simulation failed.";
  } finally {
    upload = undefined;
    fileInput.disabled = false;
    uploadButton.disabled = !fileInput.files.length;
    cancelButton.disabled = true;
  }
});

cancelButton.addEventListener("click", () => upload?.abort());
