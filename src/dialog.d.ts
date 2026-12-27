export function confirmDialog(
  dialog: HTMLDialogElement,
  options?: { signal?: AbortSignal },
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
