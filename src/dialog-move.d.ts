/**
 * Lets people drag an sc-dialog by its sc-dialog-header, and optionally resize it from the corner.
 * The dialog keeps its place and size until `reset` or `destroy` runs.
 */
export function makeDialogMovable(dialog: HTMLDialogElement, options?: {
  /** Default: true. */
  movable?: boolean;
  /** Default: false. */
  resizable?: boolean;
  signal?: AbortSignal;
}): {
  /** Centers the dialog again with its original size. */
  reset(): void;
  destroy(): void;
};
