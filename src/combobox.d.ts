export interface ComboboxResult {
  value: string | number;
  label?: string;
  disabled?: boolean;
}

export function enhanceCombobox(select: HTMLSelectElement, options?: {
  locale?: string | string[];
  limit?: number;
  /** Fetches the options for the typed text. Results replace the unselected options it added before. */
  load?: (query: string, context: { signal: AbortSignal }) => ComboboxResult[] | Promise<ComboboxResult[]>;
  /** Milliseconds to wait after typing before loading. */
  delay?: number;
  /** Characters needed before loading. */
  minLength?: number;
  /** Adds a button that selects or clears every matching option of a multiple select. */
  selectAll?: boolean;
  /** Selections shown as chips before the rest become a count. */
  maxChips?: number;
  messages?: {
    placeholder?: string;
    clear?: string;
    suggestions?: string;
    empty?: string;
    limited?: (displayed: number, total: number) => string;
    results?: (total: number) => string;
    loading?: string;
    error?: string;
    short?: (minLength: number) => string;
    selectAll?: string;
    deselectAll?: string;
    more?: (hidden: number) => string;
    remove?: (label: string) => string;
  };
}): {
  refresh(): void;
  destroy(): void;
};
