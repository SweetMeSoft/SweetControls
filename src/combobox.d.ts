export function enhanceCombobox(select: HTMLSelectElement, options?: {
  locale?: string | string[];
  limit?: number;
  messages?: {
    placeholder?: string;
    clear?: string;
    suggestions?: string;
    empty?: string;
    limited?: (displayed: number, total: number) => string;
    results?: (total: number) => string;
    remove?: (label: string) => string;
  };
}): {
  refresh(): void;
  destroy(): void;
};
