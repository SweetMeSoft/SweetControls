import { confirmDialog } from "../src/dialog.js";
import { bindNumberPreview, bindPasswordToggle } from "../src/forms.js";
import { enhanceTabs } from "../src/tabs.js";
import { showToast } from "../src/toast.js";
import { bindTooltip } from "../src/tooltip.js";

enhanceTabs(document.querySelector("#feedback-tabs"));
bindNumberPreview(document.querySelector("#sample-price"), document.querySelector("#price-preview"), {
  locale: "en-US",
  format: { style: "currency", currency: "USD" },
});
bindPasswordToggle(document.querySelector("#sample-password"), document.querySelector("#show-password"));
document.querySelector("#form-examples").addEventListener("submit", (event) => event.preventDefault());

bindTooltip(document.querySelector("#tooltip-trigger"), document.querySelector("#sample-tooltip"));
document.querySelector("#open-drawer").addEventListener("click", () => {
  document.querySelector("#sample-drawer").showModal();
});
document.querySelector("#send-toast").addEventListener("click", () => {
  showToast(document.querySelector("#notifications"), "Notification settings saved.", { tone: "success" });
});

const theme = document.querySelector("#theme");
theme.addEventListener("change", () => {
  document.documentElement.dataset.scTheme = theme.value;
});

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
