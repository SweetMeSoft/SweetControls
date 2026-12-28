/**
 * Opens a modal dialog and resolves to its return value when it closes. Escape and an abort give "".
 * Focus goes to the element with `autofocus`, or to the first field of sc-dialog-body.
 */
export function openDialog(
  dialog: HTMLDialogElement,
  options?: {
    /** Also closes on a click outside. */
    dismissible?: boolean;
    signal?: AbortSignal;
  },
): Promise<string>;

export function confirmDialog(
  dialog: HTMLDialogElement,
  options?: { dismissible?: boolean; signal?: AbortSignal },
): Promise<boolean>;

export function confirmAction(options: {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** "danger" also moves the initial focus to the cancel button. */
  tone?: "success" | "warning" | "info" | "danger";
  parent?: HTMLElement;
  signal?: AbortSignal;
}): Promise<boolean>;
