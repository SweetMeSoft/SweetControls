const instances = new WeakMap();

function searchKey(text, locale) {
  return text.normalize("NFD").replace(/\p{Mark}/gu, "").toLocaleLowerCase(locale);
}

export function enhanceCombobox(select, {
  locale, limit = 60, load, delay = 250, minLength = 0, selectAll = false, maxChips = 20, messages = {},
} = {}) {
  if (instances.has(select)) return instances.get(select);
  if (!select.id || !select.parentNode || !Number.isInteger(limit) || limit < 1) {
    throw new TypeError("The combobox needs an attached select with a unique ID and a positive limit.");
  }

  const document = select.ownerDocument;
  const lifetime = new AbortController();
  const options = { signal: lifetime.signal };
  const multiple = select.multiple;
  const labels = [...select.labels].map((label) => [label, label.getAttribute("for")]);
  const wasHidden = select.hidden;
  const root = document.createElement("div");
  root.className = "sc-combobox";

  const control = document.createElement("div");
  control.className = "sc-combobox-control";
  const tags = document.createElement("div");
  tags.className = "sc-combobox-tags";
  tags.hidden = true;

  const input = document.createElement("input");
  input.type = "text";
  input.id = `${select.id}-search`;
  input.className = "sc-input sc-combobox-input";
  input.autocomplete = "off";
  input.placeholder = messages.placeholder ?? "Search options";
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-expanded", "false");

  for (const attribute of ["aria-label", "aria-labelledby", "aria-describedby"]) {
    if (select.hasAttribute(attribute)) input.setAttribute(attribute, select.getAttribute(attribute));
  }

  const clear = document.createElement("button");
  clear.type = "button";
  clear.className = "sc-combobox-clear";
  clear.textContent = "×";
  clear.setAttribute("aria-label", messages.clear ?? "Clear selection");
  clear.hidden = true;
  control.append(tags, input, clear);

  const popup = document.createElement("div");
  popup.className = "sc-combobox-popup";
  popup.hidden = true;
  const layered = document.defaultView.CSS.supports("position-area: block-end");
  if (layered) popup.popover = "manual";
  const list = document.createElement("div");
  list.id = `${select.id}-options`;
  list.className = "sc-combobox-list";
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", messages.suggestions ?? "Suggestions");
  if (multiple) list.setAttribute("aria-multiselectable", "true");
  input.setAttribute("aria-controls", list.id);

  const feedback = document.createElement("p");
  feedback.className = "sc-combobox-feedback";
  feedback.setAttribute("role", "status");
  const toggleAll = document.createElement("button");
  toggleAll.type = "button";
  toggleAll.className = "sc-combobox-all";
  toggleAll.hidden = true;
  popup.append(toggleAll, list, feedback);

  const error = document.createElement("p");
  error.id = `${select.id}-error`;
  error.className = "sc-error sc-combobox-error";
  error.hidden = true;
  if (select.hasAttribute("aria-invalid")) {
    input.setAttribute("aria-invalid", select.getAttribute("aria-invalid"));
  }
  const description = input.getAttribute("aria-describedby");
  root.append(control, popup, error);

  let items = [];
  let visible = [];
  let active = -1;
  let query = "";
  let edited = false;
  let matching = [];

  // With a loader, the select holds the selected options plus the latest results.
  const added = new Set();
  let found = [];
  let loadedQuery = null;
  let state = "";
  let pending;
  let timer;

  function cancel() {
    clearTimeout(timer);
    pending?.abort();
    pending = undefined;
    state = "";
  }

  function adopt(results) {
    const existing = new Map([...select.options].map((option) => [option.value, option]));
    found = results.map(({ value, label = value, disabled = false }) => {
      let option = existing.get(String(value));
      if (!option) {
        option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        option.disabled = disabled;
        existing.set(option.value, option);
        added.add(option);
        select.append(option);
      }
      return option;
    });
    const keep = new Set(found);
    for (const option of added) {
      if (option.selected || keep.has(option)) continue;
      option.remove();
      added.delete(option);
    }
  }

  function request() {
    cancel();
    const text = query.trim();
    if (text.length < minLength) {
      state = "short";
      found = [];
      loadedQuery = null;
    } else if (text !== loadedQuery) {
      state = "loading";
      timer = setTimeout(async () => {
        const controller = pending = new AbortController();
        try {
          const results = await load(text, { signal: controller.signal });
          if (pending !== controller) return;
          adopt(results);
          loadedQuery = text;
          state = "";
        } catch {
          if (pending !== controller) return;
          found = [];
          loadedQuery = null;
          state = "error";
        }
        pending = undefined;
        refresh();
      }, edited ? delay : 0);
    }
  }

  function clearActive() {
    visible[active]?.element.removeAttribute("data-active");
    input.removeAttribute("aria-activedescendant");
    active = -1;
  }

  function render() {
    clearActive();
    const needle = load ? "" : searchKey(query.trim(), locale);
    const fragment = document.createDocumentFragment();
    const groups = new Map();
    let matches = 0;
    visible = [];
    matching = items.filter((item) => item.search.includes(needle));

    for (const item of matching) {
      if (++matches > limit) continue;

      let parent = fragment;
      if (item.group) {
        if (!groups.has(item.group)) {
          const group = document.createElement("div");
          group.setAttribute("role", "group");
          group.setAttribute("aria-label", item.group.label);
          const heading = document.createElement("div");
          heading.className = "sc-combobox-group";
          heading.setAttribute("aria-hidden", "true");
          heading.textContent = item.group.label;
          group.append(heading);
          fragment.append(group);
          groups.set(item.group, group);
        }
        parent = groups.get(item.group);
      }

      const element = document.createElement("div");
      element.id = `${list.id}-${item.index}`;
      element.className = "sc-combobox-option";
      element.dataset.index = visible.length;
      element.setAttribute("role", "option");
      element.setAttribute("aria-selected", String(item.option.selected));
      if (item.disabled) element.setAttribute("aria-disabled", "true");
      element.textContent = item.option.label;
      parent.append(element);
      visible.push({ ...item, element });
    }

    list.replaceChildren(fragment);
    list.hidden = !visible.length;
    list.scrollTop = 0;
    popup.toggleAttribute("data-quiet", !state && matches > 0 && matches <= limit);
    popup.toggleAttribute("data-loading", state === "loading");
    updateToggle();
    const waiting = {
      loading: messages.loading ?? "Loading options…",
      error: messages.error ?? "Options could not be loaded.",
      short: messages.short?.(minLength) ?? `Type at least ${minLength} ${minLength === 1 ? "character" : "characters"}.`,
    }[state];
    feedback.textContent = waiting ?? (!matches
      ? (messages.empty ?? "No matching options.")
      : matches > limit
        ? (messages.limited?.(limit, matches) ?? `Showing ${limit} of ${matches}. Refine your search for more.`)
        : (messages.results?.(matches) ?? `${matches} ${matches === 1 ? "option" : "options"}`));
  }

  function updateToggle() {
    const enabled = matching.filter((item) => !item.disabled);
    toggleAll.hidden = !multiple || !selectAll || enabled.length < 2;
    toggleAll.textContent = enabled.every(({ option }) => option.selected)
      ? messages.deselectAll ?? "Clear all"
      : messages.selectAll ?? "Select all";
  }

  function showError(invalid = !select.validity.valid) {
    error.hidden = !invalid;
    error.textContent = invalid ? select.validationMessage : "";
    if (invalid) {
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-describedby", [description, error.id].filter(Boolean).join(" "));
    } else {
      input.removeAttribute("aria-invalid");
      if (description) input.setAttribute("aria-describedby", description);
      else input.removeAttribute("aria-describedby");
    }
  }

  function sync() {
    const selected = [...select.selectedOptions].filter((option) => option.value !== "");
    clear.hidden = !selected.length;
    clear.disabled = input.disabled;
    if (!multiple && !edited) input.value = selected[0]?.label ?? "";
    if (multiple) {
      const fragment = document.createDocumentFragment();
      for (const option of selected.slice(0, maxChips)) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "sc-combobox-chip";
        chip.disabled = input.disabled || option.disabled || Boolean(option.closest("optgroup")?.disabled);
        chip.dataset.remove = option.index;
        chip.textContent = `${option.label} ×`;
        chip.setAttribute("aria-label", messages.remove?.(option.label) ?? `Remove ${option.label}`);
        fragment.append(chip);
      }
      if (selected.length > maxChips) {
        const rest = document.createElement("span");
        rest.className = "sc-combobox-more";
        rest.textContent = messages.more?.(selected.length - maxChips) ?? `+${selected.length - maxChips} more`;
        fragment.append(rest);
      }
      tags.replaceChildren(fragment);
      tags.hidden = !selected.length;
    }
    if (!error.hidden) showError();
    for (const { element, option } of visible) {
      element.setAttribute("aria-selected", String(option.selected));
    }
    updateToggle();
  }

  function close() {
    cancel();
    if (layered && !popup.hidden && popup.isConnected) popup.hidePopover();
    popup.hidden = true;
    input.setAttribute("aria-expanded", "false");
    clearActive();
    query = "";
    edited = false;
    if (multiple) input.value = "";
    else input.value = select.value ? select.selectedOptions[0]?.label ?? "" : "";
  }

  function open() {
    const opening = popup.hidden;
    popup.hidden = false;
    if (layered && opening) popup.showPopover({ source: control });
    input.setAttribute("aria-expanded", "true");
    if (load) request();
    render();
  }

  function move(direction) {
    if (popup.hidden) open();
    const start = active < 0 ? (direction > 0 ? 0 : visible.length - 1) : active + direction;
    for (let index = start; index >= 0 && index < visible.length; index += direction) {
      if (visible[index].disabled) continue;
      clearActive();
      active = index;
      const element = visible[index].element;
      element.dataset.active = "";
      input.setAttribute("aria-activedescendant", element.id);
      const bounds = list.getBoundingClientRect();
      const itemBounds = element.getBoundingClientRect();
      if (itemBounds.top < bounds.top) list.scrollTop += itemBounds.top - bounds.top;
      else if (itemBounds.bottom > bounds.bottom) list.scrollTop += itemBounds.bottom - bounds.bottom;
      break;
    }
  }

  function publish() {
    select.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    select.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function choose(item) {
    if (!item || item.disabled || state === "loading") return;
    if (multiple) item.option.selected = !item.option.selected;
    else {
      select.selectedIndex = item.index;
      close();
    }
    publish();
    if (multiple) input.focus({ preventScroll: true });
  }

  let syncing = false;
  function scheduleSync() {
    if (syncing) return;
    syncing = true;
    queueMicrotask(() => {
      syncing = false;
      if (!lifetime.signal.aborted) sync();
    });
  }

  // Assigning a property fires no event, so watch the ones that scripts and frameworks use to set a value.
  function watch(element, name) {
    const native = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), name);
    Object.defineProperty(element, name, {
      configurable: true,
      enumerable: true,
      get() { return native.get.call(this); },
      set(value) {
        native.set.call(this, value);
        scheduleSync();
      },
    });
  }

  function refresh() {
    observer.takeRecords();
    for (const option of select.options) if (!Object.hasOwn(option, "selected")) watch(option, "selected");
    items = (load ? found : [...select.options]).flatMap((option) => {
      const group = option.closest("optgroup");
      if (option.value === "" || option.hidden || group?.hidden) return [];
      return [{
        option, group, index: option.index,
        disabled: option.disabled || Boolean(group?.disabled),
        search: searchKey(`${option.label} ${group?.label ?? ""} ${option.dataset.search ?? ""}`, locale),
      }];
    });
    input.disabled = select.disabled;
    input.setAttribute("aria-required", String(select.required));
    if (input.matches(":disabled")) close();
    sync();
    if (!popup.hidden) render();
  }

  input.addEventListener("focus", () => {
    if (!multiple && !edited) input.select();
  }, options);

  input.addEventListener("click", () => {
    if (popup.hidden) {
      if (!multiple) input.select();
      open();
    }
  }, options);

  function search() {
    query = input.value;
    edited = true;
    open();
  }

  input.addEventListener("input", (event) => {
    if (!event.isComposing) search();
  }, options);
  input.addEventListener("compositionend", search, options);

  input.addEventListener("keydown", (event) => {
    if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      move(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Enter" && !popup.hidden) {
      event.preventDefault();
      choose(visible[active]);
    } else if (event.key === "Escape" && !popup.hidden) {
      event.preventDefault();
      close();
    }
  }, options);

  root.addEventListener("focusout", (event) => {
    if (root.contains(event.relatedTarget)) return;
    close();
    select.dispatchEvent(new FocusEvent("blur"));
  }, options);

  list.addEventListener("mousedown", (event) => event.preventDefault(), options);
  list.addEventListener("click", (event) => {
    const item = event.target.closest(".sc-combobox-option");
    if (item) choose(visible[Number(item.dataset.index)]);
  }, options);

  toggleAll.addEventListener("mousedown", (event) => event.preventDefault(), options);
  toggleAll.addEventListener("click", () => {
    if (state === "loading") return;
    const enabled = matching.filter((item) => !item.disabled);
    const next = !enabled.every(({ option }) => option.selected);
    for (const { option } of enabled) option.selected = next;
    sync();
    publish();
  }, options);

  clear.addEventListener("click", () => {
    if (multiple) select.selectedIndex = -1;
    else select.value = "";
    close();
    publish();
    input.focus();
  }, options);

  tags.addEventListener("click", (event) => {
    const chip = event.target.closest("[data-remove]");
    if (!chip) return;
    select.options[chip.dataset.remove].selected = false;
    input.focus({ preventScroll: true });
    publish();
  }, options);

  select.addEventListener("change", sync, options);
  select.addEventListener("invalid", (event) => {
    event.preventDefault();
    showError();
    const firstInvalid = select.form?.querySelector("input:invalid, select:invalid, textarea:invalid");
    if (!firstInvalid || firstInvalid === select) input.focus();
  }, options);
  select.form?.addEventListener("reset", () => {
    setTimeout(() => {
      if (lifetime.signal.aborted) return;
      close();
      if (!error.hidden) showError(false);
      sync();
    });
  }, options);

  // Without an empty option, the browser would select the first result on its own.
  if (load && !multiple && ![...select.options].some((option) => option.value === "")) {
    select.prepend(document.createElement("option"));
    select.options[0].value = "";
  }

  select.after(root);
  select.hidden = true;
  for (const [label] of labels) label.htmlFor = input.id;
  watch(select, "value");
  watch(select, "selectedIndex");
  const observer = new document.defaultView.MutationObserver(refresh);
  observer.observe(select, {
    attributes: true,
    attributeFilter: ["disabled", "hidden", "label", "required", "selected", "value"],
    characterData: true,
    childList: true,
    subtree: true,
  });
  refresh();

  const instance = {
    refresh,
    destroy() {
      lifetime.abort();
      cancel();
      for (const option of added) if (!option.selected) option.remove();
      observer.disconnect();
      delete select.value;
      delete select.selectedIndex;
      for (const option of select.options) delete option.selected;
      instances.delete(select);
      select.hidden = wasHidden;
      for (const [label, previous] of labels) {
        if (previous === null) label.removeAttribute("for");
        else label.htmlFor = previous;
      }
      root.remove();
    },
  };
  instances.set(select, instance);
  return instance;
}
