import type { TableFilter, TableFilterValue } from "./table-filter.js";

export type TableQuery = {
  search?: string;
  filters?: Record<string, TableFilterValue>;
  sort?: { key: string; direction: "ascending" | "descending" } | null;
  page?: number;
  pageSize?: number;
};

export type TablePage<Row> = { rows: Row[]; total: number };

export type TableColumn<Row> = {
  key: Extract<keyof Row, string>;
  compare?: (left: Row, right: Row) => number;
  render?: (value: Row[keyof Row], row: Row) => string | number | Node | null;
  searchable?: boolean;
  numeric?: boolean;
};

export function createTableSource<Row>(
  rows: Row[],
  columns: TableColumn<Row>[],
  options?: { locale?: string | string[] },
): (query: TableQuery) => TablePage<Row>;

export function enhanceTable<Row>(table: HTMLTableElement, options: {
  columns: TableColumn<Row>[];
  rows?: Row[];
  load?: (query: Required<TableQuery> & { signal: AbortSignal }) => TablePage<Row> | Promise<TablePage<Row>>;
  controls?: {
    search?: HTMLInputElement;
    filters?: Record<string, HTMLSelectElement | TableFilter>;
    pageSize?: HTMLSelectElement;
    first?: HTMLButtonElement;
    previous?: HTMLButtonElement;
    next?: HTMLButtonElement;
    last?: HTMLButtonElement;
    /** Receives up to five numbered page buttons. */
    pages?: HTMLElement;
    retry?: HTMLButtonElement;
    status?: HTMLElement;
    selectAll?: HTMLInputElement;
    clearSelection?: HTMLButtonElement;
    selectionStatus?: HTMLElement;
  };
  pageSize?: number;
  searchDelay?: number;
  locale?: string | string[];
  rowKey?: (row: Row) => string | number;
  rowLabel?: (row: Row) => string;
  /** Returns the content of a detail row. Add an empty td at the start of the header row. */
  expand?: (row: Row) => string | Node | null;
  expandLabel?: (row: Row) => string;
  /** Renders only the rows in view instead of pages. Needs local rows inside an sc-table-scroll element. */
  virtual?: boolean;
  messages?: {
    empty?: string;
    loading?: string;
    error?: string;
    range?: (first: number, last: number, total: number) => string;
    page?: (page: number) => string;
    selection?: (total: number) => string;
  };
}): {
  refresh(): Promise<void> | void;
  getSelectedKeys(): string[];
  /** Every local row that matches the current filters, in the current order. */
  getRows(): Row[];
  setRows(rows: Row[]): void;
  destroy(): void;
};
