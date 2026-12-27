let sequence = 0;

/** Adds a filter panel to a header button. Pass the result to enhanceTable as a filter control. */
export function enhanceTableFilter(button, { type = "text", options: choices = [], messages = {}, signal } = {}) {
  if (!["text", "number", "date", "set"].includes(type)) {
    throw new TypeError("Use a text, number, date, or set filter.");
  }

  const document = button.ownerDocument;
  const lifetime = new AbortController();
  const options = { signal: lifetime.signal };
  const filter = new EventTarget();
  const id = `sc-table-filter-${++sequence}`;
  let value = "";

  const create = (tag, className, text) => {
    const element = document.createElement(tag);
    element.className = className;
    if (tag === "button") element.type = "button";
    if (text) element.textContent = text;
    return element;
  };

  const panel = create("div", "sc-popover sc-table-filter-panel");
  panel.id = id;
  panel.popover = "auto";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", button.getAttribute("aria-label") ?? button.textContent.trim());

  function field(name, text) {
    const wrapper = create("div", "sc-field");
    const label = create("label", "sc-label", text);
    const input = create("input", "sc-input");
    input.type = type;
    input.id = label.htmlFor = `${id}-${name}`;
    if (type === "number") input.step = "any";
    wrapper.append(label, input);
    panel.append(wrapper);
    return input;
  }

  let inputs;
  if (type === "set") {
    const list = create("div", "sc-table-filter-set");
    inputs = choices.map((choice) => {
      const label = create("label", "sc-check");
      const input = create("input", "sc-choice");
      input.type = "checkbox";
      input.value = choice.value ?? choice;
      label.append(input, choice.label ?? choice.value ?? choice);
      list.append(label);
      return input;
    });
    panel.append(list);
  } else if (type === "text") inputs = [field("contains", messages.contains ?? "Contains")];
  else {
    const date = type === "date";
    inputs = [
      field("min", messages.min ?? (date ? "From" : "At least")),
      field("max", messages.max ?? (date ? "To" : "At most")),
    ];
  }

  const footer = create("div", "sc-table-filter-actions");
  const clear = create("button", "sc-button", messages.clear ?? "Clear");
  clear.dataset.variant = "ghost";
  const apply = create("button", "sc-button", messages.apply ?? "Apply");
  clear.dataset.size = apply.dataset.size = "small";
  footer.append(clear, apply);
  panel.append(footer);

  function read() {
    if (type === "set") {
      const picked = inputs.filter((input) => input.checked).map((input) => input.value);
      return picked.length ? picked : "";
    }
    if (type === "text") return inputs[0].value.trim() ? { contains: inputs[0].value.trim() } : "";
    const bounds = {};
    for (const [index, name] of ["min", "max"].entries()) {
      const text = inputs[index].value;
      if (text) bounds[name] = type === "number" ? Number(text) : text;
    }
    return Object.keys(bounds).length ? bounds : "";
  }

  function show() {
    if (type === "set") for (const input of inputs) input.checked = value !== "" && value.includes(input.value);
    else if (type === "text") inputs[0].value = value.contains ?? "";
    else {
      inputs[0].value = value.min ?? "";
      inputs[1].value = value.max ?? "";
    }
  }

  function set(next) {
    value = next || "";
    button.toggleAttribute("data-active", value !== "");
    if (value === "") button.removeAttribute("aria-description");
    else button.setAttribute("aria-description", messages.active ?? "Filter active");
  }

  function commit(next) {
    const changed = JSON.stringify(next) !== JSON.stringify(value);
    set(next);
    panel.hidePopover();
    if (changed) filter.dispatchEvent(new Event("change"));
  }

  panel.addEventListener("beforetoggle", (event) => { if (event.newState === "open") show(); }, options);
  panel.addEventListener("toggle", (event) => {
    // The browser already keeps the panel in view, so focus must not scroll the page.
    if (event.newState === "open") inputs[0]?.focus({ preventScroll: true });
  }, options);
  panel.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || !inputs.includes(event.target)) return;
    // Enter would otherwise submit a form that surrounds the table.
    event.preventDefault();
    commit(read());
  }, options);
  apply.addEventListener("click", () => commit(read()), options);
  clear.addEventListener("click", () => commit(""), options);

  button.after(panel);
  button.popoverTargetElement = panel;
  button.setAttribute("aria-haspopup", "dialog");

  Object.defineProperty(filter, "value", { get: () => value, set });
  filter.destroy = () => {
    lifetime.abort();
    set("");
    button.popoverTargetElement = null;
    button.removeAttribute("aria-haspopup");
    panel.remove();
  };
  signal?.addEventListener("abort", filter.destroy, { once: true, signal: lifetime.signal });
  return filter;
}
