const instances = new WeakMap();

function parts(locale, format, value) {
  const all = new Intl.NumberFormat(locale, format).formatToParts(value);
  const isDigit = ({ type }) => ["integer", "group", "decimal", "fraction"].includes(type);
  const text = (list) => list.map((part) => part.value).join("");
  return {
    all,
    before: text(all.slice(0, all.findIndex(isDigit))),
    after: text(all.slice(all.findLastIndex(isDigit) + 1)),
  };
}

export function enhanceNumberInput(input, { locale, format = {}, signal } = {}) {
  if (instances.has(input)) return instances.get(input);
  if (input.getAttribute("type") !== "number" || !input.id || !input.parentNode) {
    throw new TypeError("The number input needs an attached input with type=\"number\" and an ID.");
  }
  if (format.style === "percent") {
    throw new TypeError("Use { style: \"unit\", unit: \"percent\" }, which keeps 25 as 25%.");
  }

  const document = input.ownerDocument;
  const window = document.defaultView;
  const lifetime = new AbortController();
  const options = { signal: lifetime.signal };
  const language = locale ?? (input.closest("[lang]")?.lang || undefined);
  const base = { ...format, numberingSystem: "latn" };
  const integerFormat = new Intl.NumberFormat(language, { numberingSystem: "latn", maximumFractionDigits: 0 });
  const sample = new Intl.NumberFormat(language, { numberingSystem: "latn", minimumFractionDigits: 1 }).formatToParts(1.1);
  const decimal = sample.find(({ type }) => type === "decimal").value;
  const positive = parts(language, base, 1);
  const negative = parts(language, base, -1);
  const symbols = positive.all.filter(({ type }) => type === "currency" || type === "unit").map(({ value }) => value);

  // The page may already track this property, as React does, so chain to it instead of replacing it.
  const own = Object.getOwnPropertyDescriptor(input, "value");
  const native = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value");
  const upstream = own ?? native;

  const display = document.createElement("input");
  display.type = "text";
  display.id = `${input.id}-display`;
  display.className = `${input.className} sc-number`;
  display.autocomplete = "off";
  display.setAttribute("role", "spinbutton");
  const labels = [...input.labels].map((label) => [label, label.getAttribute("for")]);
  const wasHidden = input.hidden;
  let committed = input.value;

  function digits() {
    const step = input.getAttribute("step");
    if (format.maximumFractionDigits != null) return format.maximumFractionDigits;
    if (step === "any") return new Intl.NumberFormat(language, base).resolvedOptions().maximumFractionDigits;
    return step?.split(".")[1]?.length ?? 0;
  }

  const strip = (text) => symbols.reduce((result, symbol) => result.replaceAll(symbol, ""), text);
  const significant = (character) => /[\d\u2212-]/.test(character) || character === decimal;

  function parse(text) {
    const clean = [...strip(text)].filter(significant).join("");
    const minus = /^[\u2212-]/.test(clean);
    const [whole, ...rest] = clean.replace(/[\u2212-]/g, "").split(decimal);
    return {
      minus,
      whole: whole.replace(/^0+(?=\d)/, ""),
      fraction: rest.length && digits() ? rest.join("").slice(0, digits()) : null,
    };
  }

  function compose({ minus, whole, fraction }) {
    if (!whole && fraction === null && !minus) return "";
    const { before, after } = minus ? negative : positive;
    const grouped = whole ? integerFormat.format(BigInt(whole)) : fraction === null ? "" : "0";
    return `${before}${grouped}${fraction === null ? "" : decimal + fraction}${after}`;
  }

  function canonical({ minus, whole, fraction }) {
    if (!whole && !fraction) return "";
    return `${minus ? "-" : ""}${whole || "0"}${fraction ? `.${fraction}` : ""}`;
  }

  function fromNative(value) {
    // Browsers accept exponents in number inputs, so expand them before splitting the digits.
    const plain = /e/i.test(value)
      ? Number(value).toLocaleString("en-US", { useGrouping: false, maximumFractionDigits: 20 })
      : value;
    const [whole, fraction = ""] = plain.replace("-", "").split(".");
    if (!plain) return { minus: false, whole: "", fraction: null };
    const minimum = Math.min(digits(), format.minimumFractionDigits ?? (format.style === "currency" ? digits() : 0));
    const padded = fraction.padEnd(minimum, "0");
    return { minus: plain.startsWith("-"), whole: whole || "0", fraction: padded || null };
  }

  function validate() {
    display.setCustomValidity(input.validationMessage);
    for (const [name, value] of [["now", input.value], ["min", input.min], ["max", input.max]]) {
      if (value) display.setAttribute(`aria-value${name}`, value);
      else display.removeAttribute(`aria-value${name}`);
    }
    if (display.value) display.setAttribute("aria-valuetext", display.value);
    else display.removeAttribute("aria-valuetext");
  }

  function sync() {
    display.value = compose(fromNative(input.value));
    validate();
  }

  function publish(value) {
    if (input.value === value) return validate();
    native.set.call(input, value);
    validate();
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
  }

  function commit() {
    if (input.value === committed) return;
    committed = input.value;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function reformat() {
    const text = display.value;
    const caret = display.selectionStart ?? text.length;
    let kept = [...strip(text.slice(0, caret))].filter(significant).length;
    const value = parse(text);
    // Leading zeros disappear, so they no longer count toward the caret position.
    const typed = [...strip(text)].filter(significant).join("").replace(/^[\u2212-]/, "");
    kept -= Math.max(0, Math.min(kept, typed.length - typed.replace(/^0+(?=\d)/, "").length));
    const next = compose(value);
    display.value = next;

    let position = (value.minus ? negative : positive).before.length;
    let remaining = kept - Number(value.minus && kept > 0);
    if (next && value.fraction !== null && !value.whole && kept) remaining++;
    while (remaining > 0 && position < next.length) {
      if (significant(next[position])) remaining--;
      position++;
    }
    display.setSelectionRange(position, position);
    publish(canonical(value));
  }

  function refresh() {
    observer.takeRecords();
    for (const name of ["aria-label", "aria-labelledby", "aria-describedby", "aria-invalid", "placeholder"]) {
      if (input.hasAttribute(name)) display.setAttribute(name, input.getAttribute(name));
      else display.removeAttribute(name);
    }
    display.disabled = input.disabled;
    display.readOnly = input.readOnly;
    display.setAttribute("aria-required", String(input.required));
    display.inputMode = Number(input.min) < 0 ? "text" : digits() ? "decimal" : "numeric";
    if (document.activeElement !== display) sync();
    else validate();
  }

  display.addEventListener("input", (event) => {
    event.stopPropagation();
    if (!event.isComposing) reformat();
  }, options);
  display.addEventListener("compositionend", reformat, options);
  display.addEventListener("change", (event) => event.stopPropagation(), options);

  display.addEventListener("beforeinput", (event) => {
    const { selectionStart: start, selectionEnd: end, value } = display;
    // A decimal mark in a whole-number field would turn the digits after it into a discarded fraction.
    if (event.inputType === "insertText" && event.data === decimal && !digits()) event.preventDefault();
    if (start !== end) return;

    // Delete the digit past a separator or symbol, which would otherwise be formatted straight back.
    let from = start;
    if (event.inputType === "deleteContentBackward") {
      while (from > 0 && !significant(value[from - 1])) from--;
      if (from === start) return;
      event.preventDefault();
      if (from) display.setRangeText("", from - 1, from, "end");
    } else if (event.inputType === "deleteContentForward") {
      while (from < value.length && !significant(value[from])) from++;
      if (from === start) return;
      event.preventDefault();
      if (from < value.length) display.setRangeText("", from, from + 1, "start");
    } else return;
    reformat();
  }, options);

  display.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || display.readOnly) return;
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const before = input.value;
      if (input.getAttribute("step") === "any") {
        const next = (Number(before) || 0) + (event.key === "ArrowUp" ? 1 : -1);
        const low = input.min === "" ? -Infinity : Number(input.min);
        const high = input.max === "" ? Infinity : Number(input.max);
        native.set.call(input, String(Math.max(low, Math.min(high, next))));
      } else if (event.key === "ArrowUp") input.stepUp();
      else input.stepDown();
      sync();
      if (input.value !== before) input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    } else if (event.key === "Enter") commit();
    else if (event.code === "NumpadDecimal" && event.key !== decimal) {
      event.preventDefault();
      display.setRangeText(decimal, display.selectionStart, display.selectionEnd, "end");
      reformat();
    }
  }, options);

  display.addEventListener("focus", () => { committed = input.value; }, options);
  display.addEventListener("blur", () => {
    sync();
    commit();
    input.dispatchEvent(new FocusEvent("blur"));
  }, options);

  input.addEventListener("invalid", (event) => event.preventDefault(), options);
  input.form?.addEventListener("reset", () => {
    setTimeout(() => { if (!lifetime.signal.aborted) sync(); });
  }, options);

  let scheduled = false;
  Object.defineProperty(input, "value", {
    configurable: true,
    enumerable: true,
    get() { return upstream.get.call(this); },
    set(value) {
      upstream.set.call(this, value);
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        // A framework may write back the value being typed. Keep that text as the person left it.
        if (!lifetime.signal.aborted && canonical(parse(display.value)) !== input.value) sync();
      });
    },
  });

  input.after(display);
  input.hidden = true;
  for (const [label] of labels) label.htmlFor = display.id;
  const observer = new window.MutationObserver(refresh);
  observer.observe(input, {
    attributes: true,
    attributeFilter: ["disabled", "readonly", "required", "min", "max", "step", "value", "placeholder",
      "aria-label", "aria-labelledby", "aria-describedby", "aria-invalid"],
  });
  refresh();

  const instance = {
    refresh,
    destroy() {
      if (!instances.delete(input)) return;
      lifetime.abort();
      observer.disconnect();
      if (own) Object.defineProperty(input, "value", own);
      else delete input.value;
      input.hidden = wasHidden;
      for (const [label, previous] of labels) {
        if (previous === null) label.removeAttribute("for");
        else label.htmlFor = previous;
      }
      display.remove();
    },
  };
  instances.set(input, instance);
  signal?.addEventListener("abort", instance.destroy, { once: true, signal: lifetime.signal });
  return instance;
}
