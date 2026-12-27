export function bindNumberPreview(input, output, { locale, format, signal } = {}) {
  const formatter = new Intl.NumberFormat(locale, format);

  function update() {
    if (signal?.aborted) return;
    const value = input.valueAsNumber;
    output.value = Number.isFinite(value) ? formatter.format(value) : "";
  }

  update();
  input.addEventListener("input", update, { signal });
  input.form?.addEventListener("reset", () => setTimeout(update), { signal });
}

export function bindPasswordToggle(input, button, { signal } = {}) {
  button.setAttribute("aria-pressed", String(input.type === "text"));
  button.addEventListener("click", () => {
    const visible = input.type === "password";
    input.type = visible ? "text" : "password";
    button.setAttribute("aria-pressed", String(visible));
  }, { signal });
}
