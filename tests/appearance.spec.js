import { expect, test } from "@playwright/test";

const palettes = {
  teal: ["rgb(15, 118, 110)", "rgb(94, 234, 212)"],
  cobalt: ["rgb(36, 75, 206)", "rgb(168, 190, 255)"],
  plum: ["rgb(117, 60, 134)", "rgb(237, 177, 247)"],
  copper: ["rgb(153, 81, 30)", "rgb(255, 189, 135)"],
};

function luminance(rgb) {
  const weights = [0.2126, 0.7152, 0.0722];
  return rgb.match(/\d+/g).map(Number).slice(0, 3).reduce((sum, value, index) => {
    const channel = value / 255;
    return sum + weights[index] * (
      channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    );
  }, 0);
}

test("palettes work in both schemes, retain text contrast, and persist independently", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const theme = page.getByRole("combobox", { name: "Theme", exact: true });
  const palette = page.getByRole("combobox", { name: "Palette", exact: true });
  const primary = page.getByRole("button", { name: "Save settings" });

  for (const [index, mode] of ["light", "dark"].entries()) {
    await theme.selectOption(mode);
    for (const [name, colors] of Object.entries(palettes)) {
      await palette.selectOption(name);
      await expect(primary).toHaveCSS("background-color", colors[index]);
      const [text, background] = await primary.evaluate((button) => {
        const css = getComputedStyle(button);
        return [css.color, css.backgroundColor];
      });
      const pair = [luminance(text), luminance(background)].sort((a, b) => b - a);
      expect((pair[0] + 0.05) / (pair[1] + 0.05)).toBeGreaterThanOrEqual(4.5);
    }
  }

  await page.reload();
  await expect(theme).toHaveValue("dark");
  await expect(palette).toHaveValue("copper");
  await expect(primary).toHaveCSS("background-color", palettes.copper[1]);

  await page.locator("#settings").evaluate((form) => {
    form.dataset.scPalette = "cobalt";
    form.dataset.scTheme = "light";
  });
  await expect(primary).toHaveCSS("background-color", palettes.cobalt[0]);
  await expect(page.locator("html")).toHaveAttribute("data-sc-palette", "copper");
});
