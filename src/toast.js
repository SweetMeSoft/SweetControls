export function showToast(region, message, { tone = "info", duration = 0, dismissLabel = "Dismiss" } = {}) {
  const document = region.ownerDocument;
  const previousFocus = document.activeElement;
  const toast = document.createElement("div");
  toast.className = "sc-message sc-toast";
  toast.dataset.tone = tone;

  const text = document.createElement("p");
  text.textContent = message;

  const close = document.createElement("button");
  close.type = "button";
  close.className = "sc-button";
  close.dataset.variant = "ghost";
  close.textContent = dismissLabel;
  close.addEventListener("click", dismiss);

  toast.append(text, close);
  region.append(toast);
  let timer;

  function dismiss() {
    const restoreFocus = toast.contains(document.activeElement);
    toast.remove();
    clearTimeout(timer);
    if (restoreFocus) previousFocus?.focus();
  }

  if (Number.isFinite(duration) && duration > 0) {
    let hovered = false;
    let focused = false;

    function schedule() {
      clearTimeout(timer);
      if (!hovered && !focused) timer = setTimeout(dismiss, duration);
    }

    toast.addEventListener("pointerenter", () => {
      hovered = true;
      schedule();
    });
    toast.addEventListener("pointerleave", () => {
      hovered = false;
      schedule();
    });
    toast.addEventListener("focusin", () => {
      focused = true;
      schedule();
    });
    toast.addEventListener("focusout", (event) => {
      focused = toast.contains(event.relatedTarget);
      schedule();
    });
    schedule();
  }

  return dismiss;
}
