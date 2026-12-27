export function bindNumberPreview(
  input: HTMLInputElement,
  output: HTMLOutputElement,
  options?: {
    locale?: string | string[];
    format?: Intl.NumberFormatOptions;
    signal?: AbortSignal;
  },
): void;

export function bindPasswordToggle(
  input: HTMLInputElement,
  button: HTMLButtonElement,
  options?: { signal?: AbortSignal },
): void;
