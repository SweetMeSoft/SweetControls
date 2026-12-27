function searchKey(text, locale) {
  return text.normalize("NFD").replace(/\p{Mark}/gu, "").toLocaleLowerCase(locale);
}

export function createTableSource(rows, columns, { locale } = {}) {
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: "base" });
  const searchColumns = columns.filter((column) => column.searchable !== false);
  const index = rows.map((row) => ({
    row,
    text: searchKey(searchColumns.map(({ key }) => row[key] ?? "").join(" "), locale),
  }));
  let lastQuery;
  let matching;

  return ({ search = "", filters = {}, sort = null, page = 0, pageSize = 10 }) => {
    const words = searchKey(search.trim(), locale).split(/\s+/).filter(Boolean);
    const activeFilters = Object.entries(filters).filter(([, value]) => value !== "");
    const query = JSON.stringify([words, activeFilters, sort]);
    if (query !== lastQuery) {
      matching = index.filter(({ row, text }) =>
        words.every((word) => text.includes(word))
        && activeFilters.every(([key, value]) => String(row[key] ?? "") === value));
      const column = columns.find(({ key }) => key === sort?.key);
      if (column) {
        const direction = sort.direction === "descending" ? -1 : 1;
        matching.sort((left, right) => {
          if (column.compare) return direction * column.compare(left.row, right.row);
          const a = left.row[column.key];
          const b = right.row[column.key];
          if (a == null || b == null) return Number(a == null) - Number(b == null);
          const order = typeof a === "number" && typeof b === "number" ? a - b : collator.compare(a, b);
          return direction * order;
        });
      }
      lastQuery = query;
    }

    const first = page * pageSize;
    return { rows: matching.slice(first, first + pageSize).map(({ row }) => row), total: matching.length };
  };
}

const instances = new WeakMap();

export function enhanceTable(table, {
  columns, rows = [], load, controls = {}, pageSize = 10, searchDelay = 150, locale,
  rowKey = (row) => row.id, rowLabel = (row) => `Select row ${rowKey(row)}`, messages = {},
}) {
  if (instances.has(table)) return instances.get(table);
  if (!columns.length || !Number.isInteger(pageSize) || pageSize < 1) {
    throw new TypeError("Provide columns and a positive page size.");
  }

  const document = table.ownerDocument;
  const lifetime = new AbortController();
  const options = { signal: lifetime.signal };
  const body = table.tBodies[0] ?? table.createTBody();
  const sortedHeaders = [...(table.tHead?.querySelectorAll("[data-sc-sort]") ?? [])];
  const filters = Object.entries(controls.filters ?? {});
  const selected = new Set();
  let source = load ?? createTableSource(rows, columns, { locale });
  let page = 0;
  let sort = null;
  let total = 0;
  let visible = [];
  let lastSearch = controls.search?.value ?? "";
  let pending;
  let timer;

  function size() {
    const value = Number(controls.pageSize?.value);
    return Number.isInteger(value) && value > 0 ? value : pageSize;
  }

  function setText(element, text) {
    if (element && element.textContent !== text) element.textContent = text;
  }

  function applySelection() {
    let count = 0;
    for (const { key, checkbox, row } of visible) {
      checkbox.checked = selected.has(key);
      row.toggleAttribute("data-selected", checkbox.checked);
      if (checkbox.checked) count++;
    }

    if (controls.selectAll) {
      controls.selectAll.checked = visible.length > 0 && count === visible.length;
      controls.selectAll.indeterminate = count > 0 && count < visible.length;
      controls.selectAll.disabled = !visible.length;
    }
    if (controls.clearSelection) controls.clearSelection.disabled = !selected.size;
    setText(controls.selectionStatus, messages.selection?.(selected.size) ?? `${selected.size} selected`);
  }

  function renderPages(container) {
    const count = Math.max(1, Math.ceil(total / size()));
    const length = Math.min(5, count);
    const first = Math.max(0, Math.min(page - 2, count - length));
    const focused = container.contains(document.activeElement);
    while (container.children.length > length) container.lastElementChild.remove();
    for (let index = 0; index < length; index++) {
      let button = container.children[index];
      if (!button) {
        button = document.createElement("button");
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
      if (number - 1 === page) {
        button.setAttribute("aria-current", "page");
        if (focused) button.focus();
      } else button.removeAttribute("aria-current");
    }
  }

  function navigation(busy = false) {
    if (controls.previous) controls.previous.disabled = busy || page === 0;
    if (controls.next) controls.next.disabled = busy || (page + 1) * size() >= total;
    if (controls.pages) renderPages(controls.pages);
  }

  function message(text, busy = false, failed = false) {
    visible = [];
    const row = document.createElement("tr");
    const cell = row.insertCell();
    cell.className = "sc-table-message";
    cell.colSpan = columns.length + Number(Boolean(controls.selectAll));
    cell.textContent = text;
    body.replaceChildren(row);
    if (controls.retry) controls.retry.hidden = !failed;
    navigation(busy);
    applySelection();
    setText(controls.status, text);
  }

  function render(result) {
    total = result.total;
    if (!result.rows.length) {
      message(messages.empty ?? "No matching records.");
      return;
    }

    const fragment = document.createDocumentFragment();
    visible = [];
    for (const record of result.rows) {
      const row = document.createElement("tr");
      if (controls.selectAll) {
        const key = String(rowKey(record));
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.className = "sc-choice";
        checkbox.dataset.scRow = visible.length;
        checkbox.setAttribute("aria-label", rowLabel(record));
        const cell = row.insertCell();
        cell.className = "sc-table-choice";
        cell.append(checkbox);
        visible.push({ key, checkbox, row });
      }
      for (const column of columns) {
        const cell = row.insertCell();
        const value = record[column.key];
        const content = column.render ? column.render(value, record) : value;
        if (content != null) cell.append(content);
        if (column.numeric) cell.className = "sc-table-number";
      }
      fragment.append(row);
    }

    body.replaceChildren(fragment);
    if (controls.retry) controls.retry.hidden = true;
    navigation();
    applySelection();
    const first = page * size() + 1;
    const last = first + result.rows.length - 1;
    setText(controls.status, messages.range?.(first, last, total) ?? `${first}–${last} of ${total} records`);
  }

  function cancel() {
    clearTimeout(timer);
    pending?.abort();
    pending = undefined;
  }

  async function request(query) {
    const controller = new AbortController();
    pending = controller;
    table.setAttribute("aria-busy", "true");
    message(messages.loading ?? "Loading records…", true);

    try {
      const result = await source({ ...query, signal: controller.signal });
      if (pending !== controller) return;
      if (!Number.isInteger(result?.total) || result.total < 0
        || !Array.isArray(result.rows) || result.rows.length > Math.min(result.total, query.pageSize)) {
        throw new TypeError("Return rows for the requested page and the total matching row count.");
      }
      const lastPage = Math.max(0, Math.ceil(result.total / query.pageSize) - 1);
      if (query.page > lastPage) {
        page = lastPage;
        return refresh();
      }
      render(result);
    } catch {
      if (pending !== controller) return;
      total = 0;
      message(messages.error ?? "Records could not be loaded.", false, true);
    } finally {
      if (pending === controller) {
        pending = undefined;
        table.removeAttribute("aria-busy");
      }
    }
  }

  function refresh() {
    if (lifetime.signal.aborted) return;
    cancel();
    const query = {
      search: controls.search?.value ?? "",
      filters: Object.fromEntries(filters.map(([key, input]) => [key, input.value])),
      sort: sort ? { ...sort } : null,
      page,
      pageSize: size(),
    };
    lastSearch = query.search;
    if (load) return request(query);
    render(source(query));
  }

  function restart() {
    page = 0;
    refresh();
  }

  function searchChanged(event) {
    if (event.isComposing || controls.search.value === lastSearch) return;
    lastSearch = controls.search.value;
    page = 0;
    if (!load || !searchDelay) {
      refresh();
      return;
    }
    cancel();
    table.setAttribute("aria-busy", "true");
    message(messages.loading ?? "Loading records…", true);
    timer = setTimeout(refresh, searchDelay);
  }

  controls.search?.addEventListener("input", searchChanged, options);
  controls.search?.addEventListener("compositionend", searchChanged, options);

  for (const [, input] of filters) input.addEventListener("change", restart, options);
  controls.pageSize?.addEventListener("change", restart, options);
  controls.previous?.addEventListener("click", () => {
    if (page > 0) {
      page--;
      refresh();
    }
  }, options);
  controls.next?.addEventListener("click", () => {
    if ((page + 1) * size() < total) {
      page++;
      refresh();
    }
  }, options);
  controls.pages?.addEventListener("click", (event) => {
    const target = Number(event.target.closest("[data-page]")?.dataset.page ?? page);
    if (target === page) return;
    page = target;
    refresh();
  }, options);
  controls.retry?.addEventListener("click", refresh, options);

  for (const button of sortedHeaders) {
    button.addEventListener("click", () => {
      const key = button.dataset.scSort;
      if (!columns.some((column) => column.key === key)) return;
      const descending = sort?.key === key && sort.direction === "ascending";
      sort = { key, direction: descending ? "descending" : "ascending" };
      for (const header of sortedHeaders) header.closest("th")?.removeAttribute("aria-sort");
      button.closest("th")?.setAttribute("aria-sort", sort.direction);
      restart();
    }, options);
  }

  body.addEventListener("change", (event) => {
    const entry = visible[Number(event.target.dataset.scRow)];
    if (entry?.checkbox !== event.target) return;
    if (entry.checkbox.checked) selected.add(entry.key);
    else selected.delete(entry.key);
    applySelection();
  }, options);

  controls.selectAll?.addEventListener("change", () => {
    for (const { key } of visible) {
      if (controls.selectAll.checked) selected.add(key);
      else selected.delete(key);
    }
    applySelection();
  }, options);
  controls.clearSelection?.addEventListener("click", () => {
    selected.clear();
    applySelection();
    controls.search?.focus();
  }, options);

  const instance = {
    refresh,
    getSelectedKeys: () => [...selected],
    setRows(nextRows) {
      if (load) throw new TypeError("Update the remote data source and call refresh.");
      source = createTableSource(nextRows, columns, { locale });
      if (selected.size) {
        const keys = new Set(nextRows.map((row) => String(rowKey(row))));
        for (const key of selected) if (!keys.has(key)) selected.delete(key);
      }
      restart();
    },
    destroy() {
      lifetime.abort();
      cancel();
      table.removeAttribute("aria-busy");
      for (const button of sortedHeaders) button.closest("th")?.removeAttribute("aria-sort");
      instances.delete(table);
    },
  };
  instances.set(table, instance);
  refresh();
  return instance;
}
