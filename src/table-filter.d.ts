/** A list matches any of its values, contains matches part of the text, and min and max are inclusive. */
export type TableFilterValue =
  | ""
  | string
  | string[]
  | { contains: string }
  | { min?: number; max?: number }
  | { min?: string; max?: string };

export interface TableFilter extends EventTarget {
  /** Setting a value updates the button without a change event. */
  value: TableFilterValue;
  destroy(): void;
}

export function enhanceTableFilter(button: HTMLButtonElement, options?: {
  type?: "text" | "number" | "date" | "set";
  /** Choices for a set filter. */
  options?: (string | { value: string; label?: string })[];
  messages?: {
    active?: string;
    apply?: string;
    clear?: string;
    contains?: string;
    min?: string;
    max?: string;
  };
  signal?: AbortSignal;
}): TableFilter;
