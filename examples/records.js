import { downloadCSV, toCSV } from "../src/csv.js";
import { enhancePager } from "../src/pager.js";
import { enhanceTableFilter } from "../src/table-filter.js";
import { createTableSource, enhanceTable } from "../src/table.js";

const table = document.querySelector("#work-orders");
const query = (id) => document.getElementById(id);
const templates = [
  ["Audit dashboard permissions", "Platform"],
  ["Reconcile vendor invoices", "Finance"],
  ["Review carrier exceptions", "Operations"],
  ["Rotate staging credentials", "Platform"],
  ["Validate expense imports", "Finance"],
  ["Prepare customs packet", "Operations"],
  ["Tune notification rules", "Platform"],
  ["Close quarterly adjustment", "Finance"],
  ["Check delivery evidence", "Operations"],
  ["Archive expired backups", "Platform"],
  ["Match remittance advice", "Finance"],
  ["Schedule dock inspection", "Operations"],
];
const sites = ["Ashburn", "Montréal", "São Paulo", "Frankfurt", "Madrid", "Singapore", "Tokyo", "Sydney"];
const states = ["Open", "In progress", "Resolved", "Blocked"];
const tones = { Open: "info", "In progress": "warning", Resolved: "success", Blocked: "danger" };
const dateFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
const records = Array.from({ length: 192 }, (_, index) => {
  const [task, team] = templates[index % templates.length];
  const site = sites[Math.floor(index / 3) % sites.length];
  return {
    id: `WO-${1042 + index}`,
    task: `${task} · ${site}`,
    site,
    team,
    status: states[(index + Math.floor(index / 7)) % states.length],
    hours: 2 + (index * 11) % 79,
    updated: new Date(Date.UTC(2026, 11, 24 - index)).toISOString().slice(0, 10),
  };
});

const columns = [
  { key: "id", label: "Order" },
  { key: "task", label: "Task" },
  { key: "team", label: "Team" },
  {
    key: "status",
    label: "Status",
    render(value) {
      const badge = document.createElement("span");
      badge.className = "sc-badge";
      badge.dataset.tone = tones[value];
      badge.textContent = value;
      return badge;
    },
  },
  { key: "hours", label: "Hours", numeric: true, searchable: false },
  { key: "updated", label: "Updated", render: (value) => dateFormat.format(new Date(value)) },
];

const controls = {
  search: query("records-search"),
  filters: {
    team: query("records-team"),
    task: enhanceTableFilter(query("records-filter-task")),
    status: enhanceTableFilter(query("records-filter-status"), { type: "set", options: states }),
    hours: enhanceTableFilter(query("records-filter-hours"), { type: "number" }),
    updated: enhanceTableFilter(query("records-filter-updated"), { type: "date" }),
  },
  pageSize: query("records-size"),
  selectAll: query("records-select-page"),
  clearSelection: query("records-clear"),
  selectionStatus: query("records-selected"),
  status: query("records-summary"),
  pages: query("records-pages"),
  previous: query("records-previous"),
  next: query("records-next"),
  retry: query("records-retry"),
};
const exporter = query("records-export");

function details({ site, team, hours, updated }) {
  const list = document.createElement("dl");
  list.className = "record-details";
  for (const [term, text] of [
    ["Site", site], ["Assigned to", `${team} team`], ["Estimated", `${hours} hours`], ["Last update", updated],
  ]) {
    const item = document.createElement("div");
    item.append(document.createElement("dt"), document.createElement("dd"));
    item.firstChild.textContent = term;
    item.lastChild.textContent = text;
    list.append(item);
  }
  return list;
}

const mode = query("records-server");
let instance;

function mount() {
  instance?.destroy();
  const source = mode.checked ? createTableSource(records, columns) : null;
  instance = enhanceTable(table, {
    rows: records,
    columns,
    controls,
    ...(source && { load: async ({ signal, ...request }) => {
      await new Promise((resolve, reject) => {
        function abort() {
          clearTimeout(timer);
          reject(signal.reason);
        }
        const timer = setTimeout(() => {
          signal.removeEventListener("abort", abort);
          resolve();
        }, 420);
        signal.addEventListener("abort", abort, { once: true });
      });
      signal.throwIfAborted();
      return source(request);
    } }),
    rowLabel: ({ id }) => `Select ${id}`,
    expand: details,
  });
  exporter.disabled = mode.checked;
}

mode.addEventListener("change", mount);
mount();
exporter.addEventListener("click", () => downloadCSV("work-orders.csv", toCSV(instance.getRows(), columns)));

const movements = Array.from({ length: 10_000 }, (_, index) => ({
  id: index,
  reference: `MV-${String(index + 1).padStart(5, "0")}`,
  site: sites[(index * 7) % sites.length],
  units: 1 + (index * 37) % 480,
}));
enhanceTable(query("movements"), {
  rows: movements,
  columns: [{ key: "reference" }, { key: "site" }, { key: "units", numeric: true, searchable: false }],
  controls: { search: query("movements-search"), status: query("movements-summary") },
  virtual: true,
});

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const payments = Array.from({ length: 48 }, (_, index) => ({
  number: index + 1,
  due: new Date(Date.UTC(2026, index, 15)).toISOString().slice(0, 10),
  balance: 24_000 - 500 * (index + 1),
}));
const year = query("payments-year");
let plan = payments;

function showPayments(page) {
  query("payments").replaceChildren(...plan.slice(page * 6, page * 6 + 6).map(({ number, due, balance }) => {
    const row = document.createElement("tr");
    for (const text of [number, due, money.format(balance)]) row.insertCell().textContent = text;
    row.lastElementChild.className = "sc-table-number";
    return row;
  }));
}

const pager = enhancePager(query("payments-pager"), { total: plan.length, pageSize: 6, onChange: showPayments });
year.addEventListener("change", () => {
  plan = payments.filter(({ due }) => due.startsWith(year.value));
  pager.update({ total: plan.length });
  showPayments(pager.page);
});
showPayments(pager.page);
