export function bindFilePicker(
  input: HTMLInputElement,
  options?: {
    dropTarget?: HTMLElement;
    maxFiles?: number;
    maxFileBytes?: number;
    onSelection?: (selection: {
      files: File[];
      rejected: { file: File; reason: "type" | "size" | "count" }[];
    }) => void;
    signal?: AbortSignal;
  },
): void;

export interface UploadOptions {
  signal?: AbortSignal;
  onProgress?: (loaded: number, total: number) => void;
}

export function uploadFiles<T>(
  input: HTMLInputElement,
  transport: (files: File[], options: UploadOptions) => T | PromiseLike<T>,
  options?: UploadOptions,
): Promise<Awaited<T>>;
