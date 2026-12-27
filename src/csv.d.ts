export function toCSV<Row>(
  rows: Row[],
  columns: {
    key: Extract<keyof Row, string>;
    label?: string;
    csv?: (value: Row[keyof Row], row: Row) => unknown;
  }[],
  options?: {
    /** Chooses the decimal mark and the matching separator. Without it, numbers use a point and cells a comma. */
    locale?: string;
    separator?: string;
  },
): string;

export function downloadCSV(name: string, text: string): void;
