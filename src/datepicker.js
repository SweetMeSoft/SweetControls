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

export function enhanceDatePicker(input, options) {
  return createPicker([input], ["date", "datetime-local", "month"], options);
}

/** Connects two date inputs to one calendar. */
export function enhanceDateRange(start, end, options) {
  return createPicker([start, end], ["date"], options);
}

function createPicker(inputs, types, {
  locale, firstDay, isDisabled, defaultTime = "00:00", messages = {}, signal,
} = {}) {
  const [input, end] = inputs;
  if (instances.has(input)) return instances.get(input);
  const type = input.getAttribute("type");
  if (inputs.some((item) => !types.includes(item.getAttribute("type")) || !item.parentElement?.classList.contains("sc-date"))) {
    throw new TypeError(`Use inputs of type ${types.join(", ")}, each directly inside an sc-date element.`);
  }
  const monthly = type === "month";
  const timed = type === "datetime-local";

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
  const monthName = formatter({ month: "long" });
  const yearFormat = formatter({ year: "numeric" });
  const digitFormat = formatter({ day: "numeric" });

  const create = (tag, className) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (tag === "button") element.type = "button";
    return element;
  };

  const openLabel = messages.open ?? (end ? "Choose dates" : monthly ? "Choose month" : "Choose date");
  const buttons = inputs.map(() => {
    const button = create("button", "sc-date-button");
    button.setAttribute("aria-label", openLabel);
    button.setAttribute("aria-haspopup", "dialog");
    return button;
  });

  const panel = create("div", "sc-popover sc-calendar");
  panel.popover = "auto";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", openLabel);

  const header = create("div", "sc-calendar-header");
  const title = create("span", "sc-calendar-title");
  title.setAttribute("aria-live", "polite");
  const navigation = [
    [-12, messages.previousYear ?? "Previous year"],
    [-1, messages.previousMonth ?? "Previous month"],
    [1, messages.nextMonth ?? "Next month"],
    [12, messages.nextYear ?? "Next year"],
  ].filter(([months]) => !monthly || Math.abs(months) === 12).map(([months, label]) => {
    const step = create("button", "sc-calendar-step");
    step.dataset.months = months;
    step.setAttribute("aria-label", label);
    return step;
  });
  header.append(...navigation.slice(0, navigation.length / 2), title, ...navigation.slice(navigation.length / 2));

  const grid = create("table", "sc-calendar-grid");
  grid.setAttribute("role", "grid");
  const head = monthly ? null : grid.createTHead().insertRow();
  // 2023-01-01 was a Sunday, so its offset is the weekday number.
  for (let index = 0; head && index < 7; index++) {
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
  today.textContent = messages.today ?? (monthly ? "This month" : timed ? "Now" : "Today");
  const hint = create("span", "sc-calendar-hint");
  hint.setAttribute("role", "status");
  const clear = create("button", "sc-calendar-action");
  clear.textContent = messages.clear ?? "Clear";
  footer.append(end ? hint : today, clear);
  panel.append(header, grid);
  let time;
  if (timed) {
    const label = create("label", "sc-calendar-time");
    time = create("input", "sc-input");
    time.type = "time";
    if (input.step) time.step = input.step;
    label.append(messages.time ?? "Time", time);
    const done = create("button", "sc-calendar-action");
    done.textContent = messages.done ?? "Done";
    done.addEventListener("click", () => panel.hidePopover(), options);
    footer.append(done);
    panel.append(label);
  }
  panel.append(footer);

  let cursor = 0;
  let anchor = null;
  let opener = 0;

  const localToday = () => {
    const now = new Date();
    return Date.UTC(now.getFullYear(), now.getMonth(), monthly ? 1 : now.getDate());
  };

  const bound = (value, fallback) => {
    // Read the string because engines without a native date type have no valueAsNumber.
    const [, month, day = "-01"] = /^(\d{4,}-\d\d)(-\d\d)?(?:T.*)?$/.exec(value) ?? [];
    const date = month ? Date.parse(month + day) : NaN;
    return Number.isNaN(date) ? fallback : date;
  };

  const name = (time) => iso(time).slice(0, monthly ? 7 : 10);

  const clamp = (time) =>
    Math.max(bound(input.min, -Infinity), Math.min(bound((end ?? input).max, Infinity), time));

  const blocked = (time) => clamp(time) !== time || Boolean(isDisabled?.(name(time)));

  // Shades the days between the chosen start and the day that would end the range.
  function preview(to) {
    if (anchor === null) return;
    for (const day of body.querySelectorAll("[data-time]")) {
      const time = Number(day.dataset.time);
      day.parentElement.toggleAttribute("data-preview",
        time !== anchor && time >= Math.min(anchor, to) && time <= Math.max(anchor, to));
    }
  }

  function render(focus) {
    const current = new Date(cursor);
    const year = current.getUTCFullYear();
    const month = current.getUTCMonth();
    const first = Date.UTC(year, monthly ? 0 : month, 1);
    const offset = (new Date(first).getUTCDay() - weekStart + 7) % 7;
    const now = localToday();
    const from = anchor ?? bound(input.value, null);
    const to = end && anchor === null ? bound(end.value, from) : from;
    const label = (monthly ? yearFormat : monthFormat).format(cursor);
    if (title.textContent !== label) title.textContent = label;
    grid.setAttribute("aria-label", label);

    const fragment = document.createDocumentFragment();
    let target;
    for (let index = 0; index < (monthly ? 12 : 42); index++) {
      if (index % (monthly ? 3 : 7) === 0) fragment.append(create("tr"));
      const time = monthly ? addMonths(first, index) : first + (index - offset) * DAY;
      const cell = create("td");
      cell.setAttribute("role", "gridcell");
      cell.setAttribute("aria-selected", String(from !== null && time >= from && time <= to));
      if (from !== null && time > from && time < to) cell.dataset.between = "";
      const day = create("button", "sc-calendar-day");
      day.textContent = (monthly ? monthName : digitFormat).format(time);
      day.dataset.time = time;
      day.tabIndex = time === cursor ? 0 : -1;
      day.setAttribute("aria-label", (monthly ? monthFormat : dayFormat).format(time));
      if (!monthly && new Date(time).getUTCMonth() !== month) day.dataset.outside = "";
      if (time === now) day.setAttribute("aria-current", "date");
      if (blocked(time)) day.setAttribute("aria-disabled", "true");
      if (time === cursor) target = day;
      cell.append(day);
      fragment.lastChild.append(cell);
    }
    body.replaceChildren(fragment);
    preview(cursor);

    const active = document.activeElement;
    for (const step of navigation) {
      const months = Number(step.dataset.months);
      const shifted = addMonths(first, months);
      step.disabled = months < 0
        ? addMonths(shifted, monthly ? 12 : 1) - DAY < bound(input.min, -Infinity)
        : shifted > bound((end ?? input).max, Infinity);
    }
    today.disabled = blocked(now);
    clear.hidden = inputs.some((item) => item.required) || inputs.every((item) => !item.value);
    const text = anchor === null
      ? messages.pickStart ?? "Choose the start date"
      : messages.pickEnd ?? "Choose the end date";
    if (end && hint.textContent !== text) hint.textContent = text;
    if (focus || (active?.disabled && panel.contains(active))) target?.focus();
  }

  function move(time, focus = true) {
    cursor = clamp(time);
    render(focus);
  }

  function write(item, value) {
    if (item.value === value) return;
    // React tracks the instance property, so write through the prototype to let it see a user change.
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(item, value);
    item.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    item.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function pick(date) {
    if (end && anchor === null) {
      anchor = date;
      move(date);
    } else if (end) {
      const chosen = [anchor, date].sort((a, b) => a - b);
      // The end goes first so listeners never see a start without the matching end.
      write(end, iso(chosen[1]));
      write(input, iso(chosen[0]));
      panel.hidePopover();
    } else if (timed) {
      write(input, `${iso(date)}T${time.value || defaultTime}`);
      move(date);
    } else {
      write(input, name(date));
      panel.hidePopover();
    }
  }

  function checkOrder() {
    const wrong = bound(input.value, -Infinity) > bound(end.value, Infinity);
    end.setCustomValidity(wrong ? messages.order ?? "Choose an end date on or after the start date." : "");
  }

  function refresh() {
    for (const [index, button] of buttons.entries()) button.disabled = inputs[index].disabled || inputs[index].readOnly;
    if (buttons[opener].disabled && panel.matches(":popover-open")) panel.hidePopover();
  }

  for (const [index, button] of buttons.entries()) {
    button.addEventListener("click", () => { opener = index; }, options);
  }

  panel.addEventListener("beforetoggle", (event) => {
    if (event.newState !== "open") return;
    if (timed) time.value = input.value.split("T")[1] || defaultTime;
    anchor = opener ? bound(input.value, null) : null;
    move(bound(inputs[opener].value, anchor ?? localToday()), false);
  }, options);
  panel.addEventListener("toggle", (event) => {
    // The browser already keeps the panel in view, so focus must not scroll the page.
    if (event.newState === "open") body.querySelector("[tabindex='0']")?.focus({ preventScroll: true });
  }, options);

  if (end) {
    // Rendering under a resting pointer fires pointerover, which would undo a keyboard preview.
    body.addEventListener("pointermove", (event) => {
      const day = event.target.closest("[data-time]");
      if (day) preview(Number(day.dataset.time));
    }, options);
    for (const item of inputs) item.addEventListener("input", checkOrder, options);
    input.form?.addEventListener("reset", () => setTimeout(checkOrder), options);
    checkOrder();
  }
  time?.addEventListener("change", () => {
    const date = input.value.split("T")[0];
    if (date && /^\d\d:\d\d/.test(time.value)) write(input, `${date}T${time.value}`);
  }, options);

  header.addEventListener("click", (event) => {
    const step = event.target.closest("[data-months]");
    if (step) move(addMonths(cursor, Number(step.dataset.months)), false);
  }, options);

  body.addEventListener("click", (event) => {
    const day = event.target.closest("[data-time]");
    if (day && !day.hasAttribute("aria-disabled")) pick(Number(day.dataset.time));
  }, options);

  body.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const weekday = (new Date(cursor).getUTCDay() - weekStart + 7) % 7;
    const forward = window.getComputedStyle(grid).direction === "rtl" ? -1 : 1;
    const month = new Date(cursor).getUTCMonth();
    const shift = (count) => (monthly ? addMonths(cursor, count) : cursor + count * DAY);
    const page = monthly || event.shiftKey ? 12 : 1;
    let target;
    switch (event.key) {
      case "ArrowLeft": target = shift(-forward); break;
      case "ArrowRight": target = shift(forward); break;
      case "ArrowUp": target = shift(monthly ? -3 : -7); break;
      case "ArrowDown": target = shift(monthly ? 3 : 7); break;
      case "Home": target = shift(monthly ? -month : -weekday); break;
      case "End": target = shift(monthly ? 11 - month : 6 - weekday); break;
      case "PageUp": target = addMonths(cursor, -page); break;
      case "PageDown": target = addMonths(cursor, page); break;
      default: return;
    }
    event.preventDefault();
    move(target);
  }, options);

  today.addEventListener("click", () => {
    if (timed) {
      const now = new Date();
      time.value = [now.getHours(), now.getMinutes()].map((part) => String(part).padStart(2, "0")).join(":");
    }
    pick(localToday());
  }, options);
  clear.addEventListener("click", () => {
    for (const item of inputs) write(item, "");
    panel.hidePopover();
  }, options);

  for (const [index, button] of buttons.entries()) {
    inputs[index].after(button);
    button.popoverTargetElement = panel;
  }
  buttons[0].after(panel);

  const observer = new window.MutationObserver(refresh);
  for (const item of inputs) observer.observe(item, { attributes: true, attributeFilter: ["disabled", "readonly"] });
  refresh();

  const instance = {
    refresh,
    destroy() {
      if (!instances.delete(input)) return;
      lifetime.abort();
      observer.disconnect();
      for (const button of buttons) button.remove();
      end?.setCustomValidity("");
      panel.remove();
    },
  };
  instances.set(input, instance);
  signal?.addEventListener("abort", instance.destroy, { once: true, signal: lifetime.signal });
  return instance;
}
