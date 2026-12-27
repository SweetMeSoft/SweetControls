function searchKey(text, locale) {
  return text.normalize("NFD").replace(/\p{Mark}/gu, "").toLocaleLowerCase(locale);
}

function matches(cell, filter, locale) {
  if (typeof filter === "string") return String(cell ?? "") === filter;
  if (Array.isArray(filter)) return filter.includes(String(cell ?? ""));
  if (cell == null) return false;
  if (filter.contains != null) return searchKey(String(cell), locale).includes(searchKey(filter.contains, locale));
  if (typeof cell === "number") return cell >= (filter.min ?? -Infinity) && cell <= (filter.max ?? Infinity);
  // ISO dates sort as text. Comparing only the length of the bound keeps the whole last day.
  const text = cell instanceof Date ? cell.toISOString() : String(cell);
  const within = (bound) => text.slice(0, String(bound).length);
  return (filter.min == null || within(filter.min) >= String(filter.min))
    && (filter.max == null || within(filter.max) <= String(filter.max));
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
        && activeFilters.every(([key, value]) => matches(row[key], value, locale)));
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
  expand, expandLabel = (row) => `Details for ${rowKey(row)}`, virtual = false,
}) {
  if (instances.has(table)) return instances.get(table);
  if (!columns.length || !Number.isInteger(pageSize) || pageSize < 1) {
    throw new TypeError("Provide columns and a positive page size.");
  }

  const scroller = virtual ? table.closest(".sc-table-scroll") : null;
  if (virtual && (load || expand || !scroller)) {
    throw new TypeError("Virtual scrolling needs local rows without expansion inside an sc-table-scroll element.");
  }

  const document = table.ownerDocument;
  const lifetime = new AbortController();
  const options = { signal: lifetime.signal };
  const body = table.tBodies[0] ?? table.createTBody();
  const sortedHeaders = [...(table.tHead?.querySelectorAll("[data-sc-sort]") ?? [])];
  const filters = Object.entries(controls.filters ?? {});
  const selected = new Set();
  const expanded = new Set();
  const span = columns.length + Number(Boolean(controls.selectAll)) + Number(Boolean(expand));
  let source = load ?? createTableSource(rows, columns, { locale });
  let page = 0;
  let sort = null;
  let total = 0;
  let visible = [];
  let pageKeys = [];
  let records = [];
  let rowHeight = 41;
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
    for (const { key, checkbox, row } of visible) {
      if (!checkbox) break;
      checkbox.checked = selected.has(key);
      row.toggleAttribute("data-selected", checkbox.checked);
    }

    if (controls.selectAll) {
      const count = pageKeys.reduce((sum, key) => sum + Number(selected.has(key)), 0);
      controls.selectAll.checked = pageKeys.length > 0 && count === pageKeys.length;
      controls.selectAll.indeterminate = count > 0 && count < pageKeys.length;
      controls.selectAll.disabled = !pageKeys.length;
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
    pageKeys = [];
    records = [];
    const row = document.createElement("tr");
    const cell = row.insertCell();
    cell.className = "sc-table-message";
    cell.colSpan = span;
    cell.textContent = text;
    body.replaceChildren(row);
    if (controls.retry) controls.retry.hidden = !failed;
    navigation(busy);
    applySelection();
    setText(controls.status, text);
  }

  function createDetail(record) {
    const row = document.createElement("tr");
    row.className = "sc-table-detail";
    const cell = row.insertCell();
    cell.colSpan = span;
    cell.append(expand(record) ?? "");
    return row;
  }

  function createRow(record) {
    const row = document.createElement("tr");
    const entry = { key: String(rowKey(record)), record, row };
    if (expand) {
      const cell = row.insertCell();
      cell.className = "sc-table-choice";
      entry.toggle = document.createElement("button");
      entry.toggle.type = "button";
      entry.toggle.className = "sc-table-expand";
      entry.toggle.setAttribute("aria-label", expandLabel(record));
      entry.toggle.setAttribute("aria-expanded", String(expanded.has(entry.key)));
      cell.append(entry.toggle);
    }
    if (controls.selectAll) {
      entry.checkbox = document.createElement("input");
      entry.checkbox.type = "checkbox";
      entry.checkbox.className = "sc-choice";
      entry.checkbox.setAttribute("aria-label", rowLabel(record));
      entry.checkbox.checked = selected.has(entry.key);
      row.toggleAttribute("data-selected", entry.checkbox.checked);
      const cell = row.insertCell();
      cell.className = "sc-table-choice";
      cell.append(entry.checkbox);
    }
    for (const column of columns) {
      const cell = row.insertCell();
      const value = record[column.key];
      const content = column.render ? column.render(value, record) : value;
      if (content != null) cell.append(content);
      if (column.numeric) cell.className = "sc-table-number";
    }
    return entry;
  }

  function createSpacer() {
    const row = document.createElement("tr");
    row.className = "sc-table-spacer";
    row.setAttribute("aria-hidden", "true");
    row.insertCell().colSpan = span;
    return row;
  }

  // Rows that stay in view keep their elements, so scrolling preserves focus and unfinished clicks.
  function renderWindow() {
    if (!records.length) return;
    const first = Math.min(records.length - 1, Math.max(0, Math.floor(scroller.scrollTop / rowHeight) - 8));
    const last = Math.min(records.length, Math.ceil((scroller.scrollTop + scroller.clientHeight) / rowHeight) + 8);
    const kept = new Map();
    for (const entry of visible) {
      if (entry.index >= first && entry.index < last) kept.set(entry.index, entry);
      else {
        if (entry.row.contains(document.activeElement)) scroller.focus({ preventScroll: true });
        entry.row.remove();
      }
    }
    visible = [];
    let next = body.lastElementChild;
    for (let index = last - 1; index >= first; index--) {
      let entry = kept.get(index);
      if (!entry) {
        entry = createRow(records[index]);
        entry.index = index;
        entry.row.setAttribute("aria-rowindex", index + 2);
        next.before(entry.row);
      }
      next = entry.row;
      visible.push(entry);
    }
    body.firstElementChild.cells[0].style.blockSize = `${first * rowHeight}px`;
    body.lastElementChild.cells[0].style.blockSize = `${(records.length - last) * rowHeight}px`;

    const measured = next.getBoundingClientRect().height;
    if (measured && Math.abs(measured - rowHeight) > 0.1) {
      rowHeight = measured;
      renderWindow();
    }
  }

  function render(result) {
    total = result.total;
    if (scroller) table.setAttribute("aria-rowcount", total + 1);
    if (!result.rows.length) {
      message(messages.empty ?? "No matching records.");
      return;
    }

    visible = [];
    records = result.rows;
    pageKeys = controls.selectAll ? records.map((record) => String(rowKey(record))) : [];
    if (scroller) {
      body.replaceChildren(createSpacer(), createSpacer());
      renderWindow();
    } else {
      const fragment = document.createDocumentFragment();
      for (const record of records) {
        const entry = createRow(record);
        visible.push(entry);
        fragment.append(entry.row);
        if (expanded.has(entry.key)) fragment.append(createDetail(record));
      }
      body.replaceChildren(fragment);
    }

    if (controls.retry) controls.retry.hidden = true;
    navigation();
    applySelection();
    const first = scroller ? 1 : page * size() + 1;
    const last = first + records.length - 1;
    setText(controls.status, messages.range?.(first, last, total)
      ?? (scroller ? `${total.toLocaleString(locale)} records` : `${first}–${last} of ${total} records`));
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

  function currentQuery(all = Boolean(scroller)) {
    return {
      search: controls.search?.value ?? "",
      filters: Object.fromEntries(filters.map(([key, input]) => [key, input.value])),
      sort: sort ? { ...sort } : null,
      page: all ? 0 : page,
      pageSize: all ? Number.MAX_SAFE_INTEGER : size(),
    };
  }

  function refresh() {
    if (lifetime.signal.aborted) return;
    cancel();
    const query = currentQuery();
    lastSearch = query.search;
    if (load) return request(query);
    render(source(query));
  }

  function restart() {
    page = 0;
    if (scroller) scroller.scrollTop = 0;
    refresh();
  }

  function searchChanged(event) {
    if (event.isComposing || controls.search.value === lastSearch) return;
    lastSearch = controls.search.value;
    if (!load || !searchDelay) {
      restart();
      return;
    }
    page = 0;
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
    const entry = visible.find(({ checkbox }) => checkbox && checkbox === event.target);
    if (!entry) return;
    if (entry.checkbox.checked) selected.add(entry.key);
    else selected.delete(entry.key);
    applySelection();
  }, options);

  if (expand) body.addEventListener("click", (event) => {
    const entry = visible.find(({ toggle }) => toggle.contains(event.target));
    if (!entry) return;
    const open = !expanded.delete(entry.key);
    if (open) {
      expanded.add(entry.key);
      entry.row.after(createDetail(entry.record));
    } else entry.row.nextElementSibling.remove();
    entry.toggle.setAttribute("aria-expanded", String(open));
  }, options);

  controls.selectAll?.addEventListener("change", () => {
    for (const key of pageKeys) {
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

  let resizing;
  if (scroller) {
    table.setAttribute("data-virtual", "");
    scroller.addEventListener("scroll", renderWindow, options);
    resizing = new document.defaultView.ResizeObserver(renderWindow);
    resizing.observe(scroller);
  }

  const instance = {
    refresh,
    getSelectedKeys: () => [...selected],
    getRows() {
      if (load) throw new TypeError("Remote rows are only available in the data source.");
      return source(currentQuery(true)).rows;
    },
    setRows(nextRows) {
      if (load) throw new TypeError("Update the remote data source and call refresh.");
      source = createTableSource(nextRows, columns, { locale });
      if (selected.size || expanded.size) {
        const keys = new Set(nextRows.map((row) => String(rowKey(row))));
        for (const kept of [selected, expanded]) for (const key of kept) if (!keys.has(key)) kept.delete(key);
      }
      restart();
    },
    destroy() {
      lifetime.abort();
      cancel();
      resizing?.disconnect();
      for (const name of ["aria-busy", "aria-rowcount", "data-virtual"]) table.removeAttribute(name);
      for (const button of sortedHeaders) button.closest("th")?.removeAttribute("aria-sort");
      instances.delete(table);
    },
  };
  instances.set(table, instance);
  refresh();
  return instance;
}
