import tokens from "./tokens.scss?raw";
import { expect, test } from "vitest";

/** Follows a named colour to the raw scale it points at, and reads its hex value. */
function readHex(name: string): string {
  const value = new RegExp(`--${name}: ([^;]+);`).exec(tokens)?.[1];
  if (value === undefined) {
    throw new Error(`There is no colour named "${name}".`);
  }
  const reference = /^var\(--([a-z0-9-]+)\)$/.exec(value);
  return reference?.[1] === undefined ? value : readHex(reference[1]);
}

/** The relative luminance that WCAG uses. */
function getLuminance(hex: string): number {
  const channels = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/.exec(hex);
  if (channels === null) {
    throw new Error(`"${hex}" is not a six-digit hex colour.`);
  }
  const [red = 0, green = 0, blue = 0] = channels.slice(1).map((channel) => {
    const value = Number.parseInt(channel, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function getContrast(first: string, second: string): number {
  const [darker = 0, lighter = 0] = [first, second]
    .map((name) => getLuminance(readHex(`color-${name}`)))
    .toSorted((a, b) => a - b);
  return (lighter + 0.05) / (darker + 0.05);
}

test.each([
  ["text", "page"],
  ["text", "surface"],
  ["text", "raised"],
  ["text", "accent-surface"],
  ["muted", "page"],
  ["muted", "surface"],
  ["muted", "raised"],
  ["muted", "accent-surface"],
  ["link", "page"],
  ["link", "surface"],
  ["link", "raised"],
  ["on-accent", "accent"],
  ["on-accent", "accent-strong"],
  ["on-accent", "danger"],
  ["on-accent", "danger-strong"],
  ["road-text", "road"],
  ["road-text", "road-raised"],
  ["road-muted", "road"],
  ["road-muted", "road-raised"],
  ["accent-strong", "accent-surface"],
  ["accent-strong", "accent-fill"],
  ["live", "live-surface"],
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
