function matchesAccept(file, rules) {
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return rules.some((rule) => {
    if (rule.startsWith(".")) return name.endsWith(rule);
    if (rule.endsWith("/*")) return type.startsWith(rule.slice(0, -1));
    return type === rule;
  });
}

export function bindFilePicker(input, {
  dropTarget,
  maxFiles = Infinity,
  maxFileBytes = Infinity,
  onSelection,
  signal,
} = {}) {
  let dropChange;

  function apply(source, dropped = false) {
    const rules = input.accept.toLowerCase().split(",").map((rule) => rule.trim()).filter(Boolean);
    const limit = input.multiple ? maxFiles : Math.min(1, maxFiles);
    const files = [];
    const rejected = [];

    for (const file of source) {
      if (rules.length && !matchesAccept(file, rules)) {
        rejected.push({ file, reason: "type" });
      } else if (file.size > maxFileBytes) {
        rejected.push({ file, reason: "size" });
      } else if (files.length >= limit) {
        rejected.push({ file, reason: "count" });
      } else {
        files.push(file);
      }
    }

    if (dropped || rejected.length) {
      const transfer = new DataTransfer();
      for (const file of files) transfer.items.add(file);
      input.files = transfer.files;
    }

    if (dropped) {
      dropChange = new Event("change", { bubbles: true });
      input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
      input.dispatchEvent(dropChange);
      dropChange = undefined;
    }

    onSelection?.({ files, rejected });
  }

  function isFileDrag(event) {
    return !input.matches(":disabled") && event.dataTransfer?.types.includes("Files");
  }

  input.addEventListener("change", (event) => {
    if (event !== dropChange) apply(input.files);
  }, { signal });

  if (onSelection) {
    input.form?.addEventListener("reset", () => {
      setTimeout(() => {
        if (!signal?.aborted) onSelection({ files: [...input.files], rejected: [] });
      });
    }, { signal });
  }

  dropTarget?.addEventListener("dragover", (event) => {
    if (isFileDrag(event)) event.preventDefault();
  }, { signal });

  dropTarget?.addEventListener("drop", (event) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    apply(event.dataTransfer.files, true);
  }, { signal });
}

export async function uploadFiles(input, transport, { signal, onProgress } = {}) {
  signal?.throwIfAborted();
  const files = [...input.files];
  if (!files.length) {
    throw new DOMException("Select at least one file before uploading.", "InvalidStateError");
  }
  return transport(files, { signal, onProgress });
}
