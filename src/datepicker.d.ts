export interface DatePickerMessages {
  open?: string;
  previousYear?: string;
  previousMonth?: string;
  nextMonth?: string;
  nextYear?: string;
  today?: string;
  clear?: string;
}

export interface DatePickerOptions {
  locale?: string;
  /** 1 is Monday and 7 is Sunday. Defaults to the locale's convention. */
  firstDay?: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  /** Receives a YYYY-MM-DD date. */
  isDisabled?: (date: string) => boolean;
  messages?: DatePickerMessages;
  signal?: AbortSignal;
}

export function enhanceDatePicker(
  input: HTMLInputElement,
  options?: DatePickerOptions,
): { refresh(): void; destroy(): void };
