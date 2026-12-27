export function bindMenu(button, menu, { signal } = {}) {
  if (signal?.aborted) return;

  const document = menu.ownerDocument;
  const options = { signal };
  let entry = 0;
  let typed = "";
  let typedAt = 0;

  const items = () => [...menu.querySelectorAll("[role^='menuitem']:not(:disabled, [aria-disabled='true'], [hidden])")];

  button.popoverTargetElement = menu;
  button.setAttribute("aria-haspopup", "menu");
  menu.setAttribute("role", "menu");
  if (!menu.hasAttribute("aria-label") && !menu.hasAttribute("aria-labelledby")) {
    menu.setAttribute("aria-label", button.getAttribute("aria-label") ?? button.textContent.trim());
  }
  for (const item of menu.querySelectorAll("[role^='menuitem']")) item.tabIndex = -1;

  menu.addEventListener("toggle", (event) => {
    if (event.target !== menu || event.newState !== "open") return;
    items().at(entry)?.focus();
    entry = 0;
  }, options);

  button.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    entry = event.key === "ArrowUp" ? -1 : 0;
    if (!menu.matches(":popover-open")) menu.showPopover({ source: button });
  }, options);

  menu.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Tab") {
      menu.hidePopover();
      return;
    }

    const choices = items();
    const current = choices.indexOf(document.activeElement);
    let next;
    if (event.key === "ArrowDown") next = (current + 1) % choices.length;
    else if (event.key === "ArrowUp") next = current <= 0 ? choices.length - 1 : current - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = choices.length - 1;
    else if (event.key.length === 1 && event.key !== " ") {
      typed = event.timeStamp - typedAt > 500 ? event.key : typed + event.key;
      typedAt = event.timeStamp;
      const needle = typed.toLocaleLowerCase();
      const start = typed.length > 1 ? Math.max(0, current) : current + 1;
      const order = [...choices.slice(start), ...choices.slice(0, start)];
      next = choices.indexOf(order.find((item) => item.textContent.trim().toLocaleLowerCase().startsWith(needle)));
    } else return;

    event.preventDefault();
    choices[next]?.focus();
  }, options);

  menu.addEventListener("click", (event) => {
    const item = event.target.closest("[role^='menuitem']");
    if (item && !item.matches(":disabled, [aria-disabled='true']")) menu.hidePopover();
  }, options);

  signal?.addEventListener("abort", () => {
    if (menu.matches(":popover-open")) menu.hidePopover();
    button.popoverTargetElement = null;
  }, { once: true });
}
