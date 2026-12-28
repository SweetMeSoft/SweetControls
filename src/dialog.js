const FOCUSABLE = "a[href], button, input, select, textarea, summary, [tabindex='0']";
const pendingDialogs = new WeakMap();
let confirmations = 0;

function closeOnBackdrop(dialog, options) {
  const outside = ({ target, clientX: x, clientY: y }) => {
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    return target === dialog && (x < left || x > right || y < top || y > bottom);
  };
  // Selecting text can end outside the dialog, so the press must also start there.
  let pressed = false;
  dialog.addEventListener("pointerdown", (event) => { pressed = outside(event); }, options);
  dialog.addEventListener("click", (event) => { if (pressed && outside(event)) dialog.close(); }, options);
}

export async function openDialog(dialog, { dismissible = false, signal } = {}) {
  if (signal?.aborted) return "";
  if (!dialog.isConnected || dialog.open) {
    throw new DOMException("Expected an attached, closed dialog.", "InvalidStateError");
  }

  // The close event arrives later, so a dialog that opens again right away settles its previous result first.
  pendingDialogs.get(dialog)?.(dialog.returnValue);

  return new Promise((resolve, reject) => {
    const lifetime = new AbortController();
    const options = { signal: lifetime.signal };

    function finish(value) {
      pendingDialogs.delete(dialog);
      lifetime.abort();
      resolve(value);
    }

    pendingDialogs.set(dialog, finish);
    dialog.addEventListener("close", () => { if (!dialog.open) finish(dialog.returnValue); }, options);
    signal?.addEventListener("abort", () => {
      dialog.close();
      finish("");
    }, options);
    if (dismissible) {
      if ("closedBy" in dialog) dialog.closedBy = "any";
      else closeOnBackdrop(dialog, options);
    }
    dialog.returnValue = "";

    try {
      dialog.showModal();
      if (!dialog.querySelector("[autofocus]")) {
        // Skips the close button in the header.
        const fields = dialog.querySelector(".sc-dialog-body")?.querySelectorAll(FOCUSABLE) ?? [];
        [...fields].find((field) => !field.matches(":disabled") && field.getClientRects().length)?.focus();
      }
    } catch (error) {
      reject(error);
      finish("");
    }
  });
}

export async function confirmDialog(dialog, options) {
  return await openDialog(dialog, options) === "confirm";
}

export async function confirmAction({
  title, message, confirmLabel = "Confirm", cancelLabel = "Cancel", tone, parent = document.body, signal,
}) {
  const view = parent.ownerDocument;
  const dialog = view.createElement("dialog");
  dialog.className = "sc-dialog";
  dialog.setAttribute("role", "alertdialog");
  dialog.setAttribute("aria-label", title);

  const heading = view.createElement("h2");
  heading.textContent = title;
  dialog.append(heading);
  if (message) {
    const text = view.createElement("p");
    text.id = `sc-confirm-${++confirmations}`;
    text.textContent = message;
    dialog.setAttribute("aria-describedby", text.id);
    dialog.append(text);
  }

  const form = view.createElement("form");
  form.method = "dialog";
  form.className = "sc-dialog-actions";
  for (const [value, label] of [["cancel", cancelLabel], ["confirm", confirmLabel]]) {
    const button = view.createElement("button");
    button.className = "sc-button";
    button.value = value;
    button.textContent = label;
    if (value === "cancel") button.dataset.variant = "secondary";
    else if (tone) button.dataset.tone = tone;
    button.autofocus = value === (tone === "danger" ? "cancel" : "confirm");
    form.append(button);
  }
  dialog.append(form);
  parent.append(dialog);

  try {
    return await confirmDialog(dialog, { signal });
  } finally {
    dialog.remove();
  }
}
