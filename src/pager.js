const STEPS = ["first", "previous", "next", "last"];

export function bindPager(controls, { locale, messages = {}, signal, onChange }) {
  let page = 0;
  let count = 1;

  function go(target) {
    if (target !== page) onChange(target);
  }

  const targets = { first: () => 0, previous: () => page - 1, next: () => page + 1, last: () => count - 1 };
  for (const step of STEPS) controls[step]?.addEventListener("click", () => go(targets[step]()), { signal });
  controls.pages?.addEventListener("click", (event) => {
    go(Number(event.target.closest("[data-page]")?.dataset.page ?? page));
  }, { signal });

  function renderPages(container) {
    const length = Math.min(5, count);
    const first = Math.max(0, Math.min(page - 2, count - length));
    while (container.children.length > length) container.lastElementChild.remove();
    for (let index = 0; index < length; index++) {
      let button = container.children[index];
      if (!button) {
        button = container.ownerDocument.createElement("button");
        button.type = "button";
        button.className = "sc-button sc-table-page";
        button.dataset.variant = "ghost";
        button.dataset.size = "small";
        container.append(button);
      }
      const number = first + index + 1;
      button.dataset.page = number - 1;
      button.textContent = number.toLocaleString(locale);
      button.setAttribute("aria-label", messages.page?.(number) ?? `Page ${number}`);
      if (number - 1 === page) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    }
  }

  return ({ page: nextPage, total, pageSize, busy = false }) => {
    page = nextPage;
    count = Math.max(1, Math.ceil(total / pageSize));
    const { pages } = controls;
    const active = pages?.ownerDocument.activeElement;
    let focusPage = pages?.contains(active);
    for (const step of STEPS) {
      const button = controls[step];
      if (!button) continue;
      button.disabled = busy || (step === "first" || step === "previous" ? page === 0 : page + 1 >= count);
      // A disabled button drops the focus, so it moves to the current page.
      if (!busy && button.disabled && button === active) focusPage = true;
    }
    if (!pages) return;
    renderPages(pages);
    if (focusPage) pages.querySelector("[aria-current]")?.focus();
  };
}

export function enhancePager(container, { onChange, locale, messages = {}, ...initial } = {}) {
  const document = container.ownerDocument;
  const labels = { first: "First page", previous: "Previous page", next: "Next page", last: "Last page", ...messages };
  const controls = { pages: document.createElement("span") };
  controls.pages.className = "sc-table-pages";
  for (const step of STEPS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "sc-button sc-pager-step";
    button.dataset.variant = "ghost";
    button.dataset.size = "small";
    button.dataset.icon = step;
    button.setAttribute("aria-label", labels[step]);
    controls[step] = button;
  }

  const state = { page: 0, pageSize: 10, total: 0 };
  const show = bindPager(controls, { locale, messages, onChange: (page) => {
    state.page = page;
    show(state);
    onChange?.(page);
  } });

  function update(changes) {
    Object.assign(state, changes);
    if (!Number.isInteger(state.pageSize) || state.pageSize < 1) throw new TypeError("Provide a positive page size.");
    const requested = state.page;
    state.page = Math.max(0, Math.min(requested, Math.ceil(state.total / state.pageSize) - 1));
    show(state);
    if (state.page !== requested) onChange?.(state.page);
  }

  update(initial);
  container.replaceChildren(controls.first, controls.previous, controls.pages, controls.next, controls.last);
  return {
    get page() { return state.page; },
    update,
    destroy: () => container.replaceChildren(),
  };
}
