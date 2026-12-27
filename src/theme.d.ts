export type PaletteColors = {
  accent?: string;
  success?: string;
  warning?: string;
  danger?: string;
  info?: string;
};

/** Accepts one accent color or several tones as #rgb or #rrggbb. Returns --sc-* declarations for both schemes. */
export function createPalette(colors: string | PaletteColors): Record<string, string>;

/** Sets the generated declarations inline and returns a function that restores the earlier values. */
export function applyPalette(element: HTMLElement, colors: string | PaletteColors): () => void;
