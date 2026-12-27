const instances = new WeakMap();
const DAY = 86_400_000;

const iso = (time) => new Date(time).toISOString().slice(0, 10);

function addMonths(time, months) {
  const date = new Date(time);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  return date.setUTCDate(Math.min(day, last));
}

export function enhanceDatePicker(input, {
  locale, firstDay, isDisabled, messages = {}, signal,
} = {}) {
  if (instances.has(input)) return instances.get(input);
  const root = input.parentElement;
  if (input.getAttribute("type") !== "date" || !root?.classList.contains("sc-date")) {
    throw new TypeError("The date picker needs an input with type=\"date\" directly inside an sc-date element.");
  }

  const document = input.ownerDocument;
  const window = document.defaultView;
  const lifetime = new AbortController();
  const options = { signal: lifetime.signal };
  const language = locale ?? (input.closest("[lang]")?.lang || undefined);
  const region = new Intl.Locale(new Intl.DateTimeFormat(language).resolvedOptions().locale);
  const weekStart = (firstDay ?? (region.getWeekInfo?.() ?? region.weekInfo)?.firstDay ?? 1) % 7;
  const formatter = (format) => new Intl.DateTimeFormat(language, { ...format, timeZone: "UTC" });
  const monthFormat = formatter({ month: "long", year: "numeric" });
  const dayFormat = formatter({ dateStyle: "full" });
  const digitFormat = formatter({ day: "numeric" });

  const create = (tag, className) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (tag === "button") element.type = "button";
    return element;
  };

  const button = create("button", "sc-date-button");
  button.setAttribute("aria-label", messages.open ?? "Choose date");
  button.setAttribute("aria-haspopup", "dialog");

  const panel = create("div", "sc-popover sc-calendar");
  panel.popover = "auto";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", messages.open ?? "Choose date");

  const header = create("div", "sc-calendar-header");
  const title = create("span", "sc-calendar-title");
  title.setAttribute("aria-live", "polite");
  const navigation = [
    [-12, messages.previousYear ?? "Previous year"],
    [-1, messages.previousMonth ?? "Previous month"],
    [1, messages.nextMonth ?? "Next month"],
    [12, messages.nextYear ?? "Next year"],
  ].map(([months, label]) => {
    const step = create("button", "sc-calendar-step");
    step.dataset.months = months;
    step.setAttribute("aria-label", label);
    return step;
  });
  header.append(navigation[0], navigation[1], title, navigation[2], navigation[3]);

  const grid = create("table", "sc-calendar-grid");
  grid.setAttribute("role", "grid");
  const head = grid.createTHead().insertRow();
  // 2023-01-01 was a Sunday, so its offset is the weekday number.
  for (let index = 0; index < 7; index++) {
    const day = new Date(Date.UTC(2023, 0, 1 + weekStart + index));
    const cell = create("th");
    cell.scope = "col";
    cell.abbr = formatter({ weekday: "long" }).format(day);
    cell.textContent = formatter({ weekday: "short" }).format(day);
    head.append(cell);
  }
  const body = grid.createTBody();

  const footer = create("div", "sc-calendar-footer");
  const today = create("button", "sc-calendar-action");
  today.textContent = messages.today ?? "Today";
  const clear = create("button", "sc-calendar-action");
  clear.textContent = messages.clear ?? "Clear";
  footer.append(today, clear);
  panel.append(header, grid, footer);

  let cursor = 0;

  const localToday = () => {
    const now = new Date();
    return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  };

  const bound = (value, fallback) => {
    // Read the string because engines without a native date type have no valueAsNumber.
    const time = /^\d{4,}-\d\d-\d\d$/.test(value) ? Date.parse(value) : NaN;
    return Number.isNaN(time) ? fallback : time;
  };

  const clamp = (time) =>
    Math.max(bound(input.min, -Infinity), Math.min(bound(input.max, Infinity), time));

  const blocked = (time) => clamp(time) !== time || Boolean(isDisabled?.(iso(time)));

  function render(focus) {
    const current = new Date(cursor);
    const month = current.getUTCMonth();
    const first = Date.UTC(current.getUTCFullYear(), month, 1);
    const offset = (new Date(first).getUTCDay() - weekStart + 7) % 7;
    const now = localToday();
    const selected = bound(input.value, null);
    const label = monthFormat.format(cursor);
    if (title.textContent !== label) title.textContent = label;
    grid.setAttribute("aria-label", label);

    const fragment = document.createDocumentFragment();
    let target;
    for (let index = 0; index < 42; index++) {
      if (index % 7 === 0) fragment.append(create("tr"));
      const time = first + (index - offset) * DAY;
      const cell = create("td");
      cell.setAttribute("role", "gridcell");
      cell.setAttribute("aria-selected", String(time === selected));
      const day = create("button", "sc-calendar-day");
      day.textContent = digitFormat.format(time);
      day.dataset.time = time;
      day.tabIndex = time === cursor ? 0 : -1;
      day.setAttribute("aria-label", dayFormat.format(time));
      if (new Date(time).getUTCMonth() !== month) day.dataset.outside = "";
      if (time === now) day.setAttribute("aria-current", "date");
      if (blocked(time)) day.setAttribute("aria-disabled", "true");
      if (time === cursor) target = day;
      cell.append(day);
      fragment.lastChild.append(cell);
    }
    body.replaceChildren(fragment);

    const active = document.activeElement;
    for (const step of navigation) {
      const months = Number(step.dataset.months);
      const shifted = new Date(addMonths(first, months));
      const last = Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, 0);
      step.disabled = months < 0
        ? last < bound(input.min, -Infinity)
        : shifted.getTime() > bound(input.max, Infinity);
    }
    today.disabled = blocked(now);
    clear.hidden = input.required || !input.value;
    if (focus || (active?.disabled && panel.contains(active))) target?.focus();
  }

  function move(time, focus = true) {
    cursor = clamp(time);
    render(focus);
  }

  function choose(value) {
    if (input.value !== value) {
      // React tracks the instance property, so write through the prototype to let it see a user change.
      Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
    panel.hidePopover();
  }

  function refresh() {
    button.disabled = input.disabled || input.readOnly;
    if (button.disabled && panel.matches(":popover-open")) panel.hidePopover();
  }

  panel.addEventListener("beforetoggle", (event) => {
    if (event.newState !== "open") return;
    move(bound(input.value, localToday()), false);
  }, options);
  panel.addEventListener("toggle", (event) => {
    if (event.newState === "open") body.querySelector("[tabindex='0']")?.focus();
  }, options);

  header.addEventListener("click", (event) => {
    const step = event.target.closest("[data-months]");
    if (step) move(addMonths(cursor, Number(step.dataset.months)), false);
  }, options);

  body.addEventListener("click", (event) => {
    const day = event.target.closest("[data-time]");
    if (day && !day.hasAttribute("aria-disabled")) choose(iso(Number(day.dataset.time)));
  }, options);

  body.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const weekday = (new Date(cursor).getUTCDay() - weekStart + 7) % 7;
    const forward = window.getComputedStyle(grid).direction === "rtl" ? -1 : 1;
    let time;
    switch (event.key) {
      case "ArrowLeft": time = cursor - forward * DAY; break;
      case "ArrowRight": time = cursor + forward * DAY; break;
      case "ArrowUp": time = cursor - 7 * DAY; break;
      case "ArrowDown": time = cursor + 7 * DAY; break;
      case "Home": time = cursor - weekday * DAY; break;
      case "End": time = cursor + (6 - weekday) * DAY; break;
      case "PageUp": time = addMonths(cursor, event.shiftKey ? -12 : -1); break;
      case "PageDown": time = addMonths(cursor, event.shiftKey ? 12 : 1); break;
      default: return;
    }
    event.preventDefault();
    move(time);
  }, options);

  today.addEventListener("click", () => choose(iso(localToday())), options);
  clear.addEventListener("click", () => choose(""), options);

  root.append(button, panel);
  button.popoverTargetElement = panel;

  const observer = new window.MutationObserver(refresh);
  observer.observe(input, { attributes: true, attributeFilter: ["disabled", "readonly"] });
  refresh();

  const instance = {
    refresh,
    destroy() {
      if (!instances.delete(input)) return;
      lifetime.abort();
      observer.disconnect();
      button.remove();
      panel.remove();
    },
  };
  instances.set(input, instance);
  signal?.addEventListener("abort", instance.destroy, { once: true, signal: lifetime.signal });
  return instance;
}
