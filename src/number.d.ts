export interface NumberInputOptions {
  locale?: string;
  /**
   * Intl.NumberFormat options such as { style: "currency", currency: "COP" }.
   * Decimals follow the input's step unless maximumFractionDigits is set.
   */
  format?: Intl.NumberFormatOptions;
  signal?: AbortSignal;
}

export function enhanceNumberInput(
  input: HTMLInputElement,
  options?: NumberInputOptions,
): { refresh(): void; destroy(): void };
