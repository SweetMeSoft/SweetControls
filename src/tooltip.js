export function bindTooltip(trigger, tooltip, { signal } = {}) {
  if (signal?.aborted) return;

  const anchor = trigger.parentElement;
  const document = trigger.ownerDocument;
  let hovered = false;
  let focused = trigger.matches(":focus");
  let dismissed = false;

  function update() {
    const engaged = hovered || focused;
    if (!engaged) dismissed = false;
    const open = engaged && !dismissed;
    tooltip.hidden = !open;
    if (open) {
      document.addEventListener("keydown", onEscape);
    } else {
      document.removeEventListener("keydown", onEscape);
    }
  }

  function onEscape(event) {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    event.preventDefault();
    dismissed = true;
    update();
  }

  anchor.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "touch") return;
    hovered = true;
    update();
  }, { signal });

  anchor.addEventListener("pointerleave", () => {
    hovered = false;
    update();
  }, { signal });

  trigger.addEventListener("focus", () => {
    focused = true;
    update();
  }, { signal });

  trigger.addEventListener("blur", () => {
    focused = false;
    update();
  }, { signal });

  signal?.addEventListener("abort", () => {
    tooltip.hidden = true;
    document.removeEventListener("keydown", onEscape);
  }, { once: true });

  update();
}
