const pendingDialogs = new WeakSet();
let confirmations = 0;

export async function confirmDialog(dialog, { signal } = {}) {
  if (signal?.aborted) return false;
  if (!dialog.isConnected || dialog.open || pendingDialogs.has(dialog)) {
    throw new DOMException("Expected an attached, closed dialog.", "InvalidStateError");
  }

  return new Promise((resolve, reject) => {
    function cleanup() {
      pendingDialogs.delete(dialog);
      dialog.removeEventListener("close", onClose);
      signal?.removeEventListener("abort", onAbort);
    }

    function onClose() {
      if (dialog.open) return;
      cleanup();
      resolve(dialog.returnValue === "confirm");
    }

    function onAbort() {
      cleanup();
      dialog.close();
      resolve(false);
    }

    pendingDialogs.add(dialog);
    dialog.addEventListener("close", onClose);
    signal?.addEventListener("abort", onAbort, { once: true });
    dialog.returnValue = "";

    try {
      dialog.showModal();
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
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
