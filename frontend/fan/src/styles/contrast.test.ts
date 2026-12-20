import tokens from "./tokens.scss?raw";
import { expect, test } from "vitest";

type Color = { lightness: number; chroma: number; hue: number };

function readColor(name: string): Color {
  const values = new RegExp(
    `--color-${name}: oklch\\(([\\d.]+)% ([\\d.]+) ([\\d.]+)\\)`,
  ).exec(tokens);
  if (values === null) {
    throw new Error(`There is no colour named "${name}".`);
  }
  return {
    lightness: Number(values[1]) / 100,
    chroma: Number(values[2]),
    hue: (Number(values[3]) * Math.PI) / 180,
  };
}

/** Converts OKLCH to linear sRGB, then to the luminance that WCAG uses. */
function getLuminance({ lightness, chroma, hue }: Color): number {
  const a = chroma * Math.cos(hue);
  const b = chroma * Math.sin(hue);
  const long = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const limit = (value: number) => Math.min(1, Math.max(0, value));
  const red =
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short;
  const green =
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short;
  const blue =
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short;
  return 0.2126 * limit(red) + 0.7152 * limit(green) + 0.0722 * limit(blue);
}

function getContrast(first: string, second: string): number {
  const [darker = 0, lighter = 0] = [first, second]
    .map((name) => getLuminance(readColor(name)))
    .toSorted((a, b) => a - b);
  return (lighter + 0.05) / (darker + 0.05);
}

test.each([
  ["text", "page"],
  ["text", "surface"],
  ["text", "raised"],
  ["muted", "page"],
  ["muted", "surface"],
  ["muted", "raised"],
  ["link", "page"],
  ["link", "surface"],
  ["link", "raised"],
  ["gained", "surface"],
  ["lost", "surface"],
  ["road-text", "road"],
  ["road-text", "road-raised"],
  ["road-muted", "road"],
  ["road-muted", "road-raised"],
  ["on-live", "live"],
  ["provisional", "provisional-surface"],
  ["official", "official-surface"],
  ["corrected", "corrected-surface"],
  ["error", "error-surface"],
])("%s is readable on %s (ACC-4)", (text, background) => {
  expect(getContrast(text, background)).toBeGreaterThanOrEqual(4.5);
});

test.each([
  ["outline", "surface"],
  ["focus", "page"],
  ["focus", "surface"],
  ["road-focus", "road"],
])("%s stands out from %s", (shape, background) => {
  expect(getContrast(shape, background)).toBeGreaterThanOrEqual(3);
});
