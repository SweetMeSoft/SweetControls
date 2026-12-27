export type PagerMessages = {
  first?: string;
  previous?: string;
  next?: string;
  last?: string;
  /** Receives a number that starts at 1. */
  page?: (page: number) => string;
};

export type PagerState = {
  /** Zero-based. */
  page?: number;
  pageSize?: number;
  /** Number of records in all pages. */
  total?: number;
};

/** Fills an empty element with page buttons for rows that the application renders. */
export function enhancePager(container: HTMLElement, options?: PagerState & {
  locale?: string | string[];
  messages?: PagerMessages;
  /** Runs when a button is used, and when an update leaves fewer pages than the current one. */
  onChange?: (page: number) => void;
}): {
  readonly page: number;
  update(changes: PagerState): void;
  destroy(): void;
};

/** Connects buttons that already exist. Returns a function that draws a state. */
export function bindPager(controls: {
  first?: HTMLButtonElement;
  previous?: HTMLButtonElement;
  /** Receives up to five numbered page buttons. */
  pages?: HTMLElement;
  next?: HTMLButtonElement;
  last?: HTMLButtonElement;
}, options: {
  locale?: string | string[];
  messages?: Pick<PagerMessages, "page">;
  signal?: AbortSignal;
  onChange: (page: number) => void;
}): (state: Required<PagerState> & { busy?: boolean }) => void;
