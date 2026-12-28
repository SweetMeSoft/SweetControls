const bound = new WeakMap();
const CONTROLS = "a, button, input, select, textarea, label, summary, [contenteditable]";
const GRIP = 20;

export function makeDialogMovable(dialog, { movable = true, resizable = false, signal } = {}) {
  if (bound.has(dialog)) return bound.get(dialog);
  const root = dialog.ownerDocument.documentElement;
  const { style } = dialog;
  const lifetime = new AbortController();
  const options = { signal: lifetime.signal };
  let drag;

  // Percentages follow the window, so a dialog placed near an edge comes back into view when it shrinks.
  function place(start, top, { width, height }) {
    style.margin = "0";
    style.insetInline = `max(0px, min(${start}px, 100% - ${width}px)) auto`;
    style.insetBlock = `max(0px, min(${top}px, 100% - ${height}px)) auto`;
  }

  function reset() {
    for (const name of ["margin", "inset-inline", "inset-block", "inline-size", "block-size"]) style.removeProperty(name);
  }

  dialog.addEventListener("pointerdown", (event) => {
    if (event.button || !event.isPrimary) return;
    const { target, clientX: x, clientY: y, pointerId: id } = event;
    const box = dialog.getBoundingClientRect();
    const side = root.ownerDocument.defaultView.getComputedStyle(dialog).direction === "rtl" ? -1 : 1;
    const toEnd = side > 0 ? box.right - x : x - box.left;
    const toBottom = box.bottom - y;
    // The grip is a pseudo-element, so its target is the dialog. So is the target of the backdrop.
    const resize = resizable && target === dialog && Math.min(toEnd, toBottom) >= 0 && Math.max(toEnd, toBottom) <= GRIP;
    const header = target.closest(".sc-dialog-header");
    if (!resize && !(movable && header?.parentElement === dialog && !target.closest(CONTROLS))) return;

    event.preventDefault();
    drag = { id, x, y, side, box, resize, start: side > 0 ? box.left : root.clientWidth - box.right };
    (resize ? dialog : header).setPointerCapture(id);
  }, options);

  dialog.addEventListener("pointermove", ({ pointerId, clientX, clientY }) => {
    if (drag?.id !== pointerId) return;
    const { box, start, side } = drag;
    const across = side * (clientX - drag.x);
    const down = clientY - drag.y;
    if (drag.resize) {
      const width = Math.min(box.width + across, root.clientWidth - start);
      const height = Math.min(box.height + down, root.clientHeight - box.top);
      style.inlineSize = `${width}px`;
      style.blockSize = `${height}px`;
      place(start, box.top, { width, height });
    } else place(start + across, box.top + down, box);
  }, options);

  dialog.addEventListener("lostpointercapture", () => { drag = undefined; }, options);

  const instance = {
    reset,
    destroy() {
      lifetime.abort();
      reset();
      dialog.removeAttribute("data-movable");
      dialog.removeAttribute("data-resizable");
      bound.delete(dialog);
    },
  };
  dialog.toggleAttribute("data-movable", movable);
  dialog.toggleAttribute("data-resizable", resizable);
  bound.set(dialog, instance);
  signal?.addEventListener("abort", instance.destroy, { once: true, signal: lifetime.signal });
  if (signal?.aborted) instance.destroy();
  return instance;
}
