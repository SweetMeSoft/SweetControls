const pendingDialogs = new WeakSet();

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
