const initialized = new WeakSet();

export function enhanceTabs(root) {
  if (initialized.has(root)) return;

  const list = root.querySelector(":scope > .sc-tab-list");
  const tabs = [...(list?.querySelectorAll(":scope > a[href^='#']") ?? [])];
  const panelsById = new Map(
    [...root.querySelectorAll(":scope > .sc-tab-panel")].map((panel) => [panel.id, panel]),
  );
  const panels = tabs.map((tab) => panelsById.get(tab.getAttribute("href").slice(1)));

  if (!tabs.length || new Set(panels).size !== tabs.length
    || tabs.some((tab, index) => !tab.id || !panels[index]?.id)) {
    throw new TypeError("Each SweetControls tab needs an ID and a distinct local panel.");
  }

  const fragment = root.ownerDocument.location?.hash;
  let active = Math.max(0, tabs.findIndex((tab) => tab.hash === fragment));

  function select(index, selected) {
    tabs[index].setAttribute("aria-selected", String(selected));
    tabs[index].tabIndex = selected ? 0 : -1;
    panels[index].hidden = !selected;
  }

  function activate(index) {
    if (active !== index) {
      select(active, false);
      active = index;
      select(active, true);
    }
    tabs[index].focus();
  }

  list.setAttribute("role", "tablist");
  tabs.forEach((tab, index) => {
    const panel = panels[index];
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panel.id);
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    select(index, index === active);
  });

  list.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey
      || event.metaKey || event.shiftKey) return;

    const index = tabs.indexOf(event.target.closest?.("[role='tab']"));
    if (index < 0) return;
    event.preventDefault();
    activate(index);
  });

  list.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    let index = tabs.indexOf(event.target);
    if (index < 0) return;

    switch (event.key) {
      case "Home":
        index = 0;
        break;
      case "End":
        index = tabs.length - 1;
        break;
      case "ArrowLeft":
      case "ArrowRight": {
        const rtl = root.ownerDocument.defaultView.getComputedStyle(list).direction === "rtl";
        const forward = (event.key === "ArrowRight") !== rtl;
        index = (index + (forward ? 1 : -1) + tabs.length) % tabs.length;
        break;
      }
      case "Enter":
      case " ":
        break;
      default:
        return;
    }

    event.preventDefault();
    activate(index);
  });

  initialized.add(root);
}
