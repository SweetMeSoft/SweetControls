const TONES = ["accent", "success", "warning", "danger", "info"];
const LIGHT_SURFACE = 1;
const DARK_SURFACE = 0.0102;

function parse(color) {
  const match = /^#(?:([\da-f]{3})|([\da-f]{6}))$/i.exec(String(color).trim());
  if (!match) throw new TypeError(`Expected a hex color such as #0f766e, received ${color}.`);
  const digits = match[2] ?? [...match[1]].map((digit) => digit + digit).join("");
  return [0, 2, 4].map((index) => parseInt(digits.slice(index, index + 2), 16));
}

const hex = (channels) => `#${channels.map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`;

function luminance(channels) {
  const [red, green, blue] = channels.map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

const contrast = (left, right) => (Math.max(left, right) + 0.05) / (Math.min(left, right) + 0.05);

/** Returns the same hue and saturation at another lightness from 0 to 1. */
function relight(channels, change) {
  const [red, green, blue] = channels.map((value) => value / 255);
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const range = max - min;
  const from = (max + min) / 2;
  const saturation = range && range / (1 - Math.abs(2 * from - 1));
  let hue = 0;
  if (range) {
    if (max === red) hue = (green - blue) / range + 6;
    else if (max === green) hue = (blue - red) / range + 2;
    else hue = (red - green) / range + 4;
  }
  const lightness = change(from);
  const reach = saturation * Math.min(lightness, 1 - lightness);
  return [0, 8, 4].map((offset) => {
    const position = (offset + hue * 2) % 12;
    return 255 * (lightness - reach * Math.max(-1, Math.min(position - 3, 9 - position, 1)));
  });
}

/** Darkens or lightens a color only as far as the contrast ratio needs. */
function readable(channels, surface, ratio) {
  const target = surface > 0.5 ? 0 : 1;
  for (let step = 0; step < 50; step++) {
    const candidate = step
      ? relight(channels, (lightness) => lightness + (target - lightness) * step / 50)
      : channels;
    if (contrast(luminance(candidate), surface) >= ratio) return candidate;
  }
  return [target, target, target].map((value) => value * 255);
}

export function createPalette(colors) {
  const palette = {};
  for (const [name, color] of Object.entries(typeof colors === "string" ? { accent: colors } : colors)) {
    if (!TONES.includes(name)) throw new TypeError(`Unknown palette color: ${name}.`);
    if (!color) continue;
    const base = parse(color);
    const light = readable(base, LIGHT_SURFACE, 5.4);
    const dark = readable(base, DARK_SURFACE, 7.5);
    const pair = `light-dark(${hex(light)}, ${hex(dark)})`;
    palette[`--sc-${name}`] = pair;
    if (name === "accent" || name === "danger") {
      palette[`--sc-on-${name}`] = `light-dark(#ffffff, ${hex(relight(dark, () => 0.1))})`;
    }
    if (name === "accent") palette["--sc-focus"] = pair;
  }
  return palette;
}

export function applyPalette(element, colors) {
  const entries = Object.entries(createPalette(colors));
  const previous = entries.map(([name]) => [name, element.style.getPropertyValue(name)]);
  for (const [name, value] of entries) element.style.setProperty(name, value);
  return () => {
    for (const [name, value] of previous) {
      if (value) element.style.setProperty(name, value);
      else element.style.removeProperty(name);
    }
  };
}
