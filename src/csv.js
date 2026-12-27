export function toCSV(rows, columns, { locale, separator } = {}) {
  const decimal = locale
    ? new Intl.NumberFormat(locale, { numberingSystem: "latn" }).formatToParts(1.1)
      .find(({ type }) => type === "decimal").value
    : ".";
  // Spreadsheets split on semicolons wherever the comma is the decimal mark.
  const split = separator ?? (decimal === "," ? ";" : ",");

  function cell(value) {
    if (value == null) return "";
    let text = typeof value === "number" ? String(value).replace(".", decimal)
      : value instanceof Date ? value.toISOString() : String(value);
    // Spreadsheets run text that starts like a formula, so mark it as plain text.
    if (typeof value !== "number" && /^[=+\-@\t\r]/.test(text) && !/^-\d+([.,]\d+)?$/.test(text)) text = `'${text}`;
    return /["\r\n]/.test(text) || text.includes(split) ? `"${text.replaceAll('"', '""')}"` : text;
  }

  return [
    columns.map((column) => cell(column.label ?? column.key)),
    ...rows.map((row) => columns.map((column) => {
      const value = row[column.key];
      return cell(column.csv ? column.csv(value, row) : value);
    })),
  ].map((line) => line.join(split)).join("\r\n");
}

export function downloadCSV(name, text) {
  // Excel reads the file as UTF-8 only when it starts with a byte order mark.
  const url = URL.createObjectURL(new Blob(["\ufeff", text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
