export interface DatePickerMessages {
  open?: string;
  time?: string;
  done?: string;
  /** Range instructions and the error for an end date before the start. */
  pickStart?: string;
  pickEnd?: string;
  order?: string;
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
  /** Receives a YYYY-MM-DD date, or YYYY-MM for a month input. */
  isDisabled?: (date: string) => boolean;
  /** The HH:MM used when a day is chosen before a time. */
  defaultTime?: string;
  messages?: DatePickerMessages;
  signal?: AbortSignal;
}

/** Accepts date, datetime-local, and month inputs. */
export function enhanceDatePicker(
  input: HTMLInputElement,
  options?: DatePickerOptions,
): { refresh(): void; destroy(): void };

export function enhanceDateRange(
  start: HTMLInputElement,
  end: HTMLInputElement,
  options?: DatePickerOptions,
): { refresh(): void; destroy(): void };
