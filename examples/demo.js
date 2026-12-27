import { confirmAction, confirmDialog } from "../src/dialog.js";
import { enhanceDatePicker } from "../src/datepicker.js";
import { bindMenu } from "../src/menu.js";
import { enhanceCombobox } from "../src/combobox.js";
import { bindFilePicker, uploadFiles } from "../src/files.js";
import { bindNumberPreview, bindPasswordToggle } from "../src/forms.js";
import { enhanceTabs } from "../src/tabs.js";
import { showToast } from "../src/toast.js";
import { bindTooltip } from "../src/tooltip.js";
import "./records.js";

enhanceCombobox(document.querySelector("#storage-region"));
enhanceCombobox(document.querySelector("#project-labels"));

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
document.querySelector("#open-drawer").addEventListener("click", () => {
  document.querySelector("#sample-drawer").showModal();
});
document.querySelector("#send-toast").addEventListener("click", () => {
  showToast(document.querySelector("#notifications"), "Notification settings saved.", { tone: "success" });
});

for (const [id, attribute] of [["theme", "scTheme"], ["palette", "scPalette"]]) {
  const picker = document.getElementById(id);
  const key = `sweetcontrols:${id}`;
  try {
    const saved = localStorage.getItem(key);
    if ([...picker.options].some((option) => option.value === saved)) picker.value = saved;
  } catch {
    // Appearance controls also work when browser storage is unavailable.
  }
  document.documentElement.dataset[attribute] = picker.value;
  picker.addEventListener("change", () => {
    document.documentElement.dataset[attribute] = picker.value;
    try { localStorage.setItem(key, picker.value); } catch { /* The choice still applies to this page. */ }
  });
}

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
