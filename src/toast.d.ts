export function showToast(
  region: HTMLElement,
  message: string,
  options?: {
    tone?: "info" | "success" | "warning" | "danger";
    duration?: number;
    dismissLabel?: string;
  },
): () => void;
