import { msg } from "./i18n";

/**
 * The arithmetic behind the pixels-to-inches, aspect-ratio and KDP cover calculators (components/calculator-tools.tsx).
 * No server-only imports: the browser runs it. An inch is exactly 25.4 mm, and a picture of `px` pixels printed at `ppi`
 * pixels per inch is `px / ppi` inches long.
 */

export const MM_PER_INCH = 25.4;

export type Unit = "px" | "in" | "cm" | "mm";

export const UNITS: Unit[] = ["px", "in", "cm", "mm"];

/** A length in inches. `px` needs the pixels per inch. */
export function toInches(value: number, unit: Unit, ppi: number): number {
  switch (unit) {
    case "px":
      return value / ppi;
    case "in":
      return value;
    case "cm":
      return value / (MM_PER_INCH / 10);
    case "mm":
      return value / MM_PER_INCH;
  }
}

export function fromInches(inches: number, unit: Unit, ppi: number): number {
  switch (unit) {
    case "px":
      return inches * ppi;
    case "in":
      return inches;
    case "cm":
      return inches * (MM_PER_INCH / 10);
    case "mm":
      return inches * MM_PER_INCH;
  }
}

export function convert(value: number, from: Unit, to: Unit, ppi: number): number {
  return fromInches(toInches(value, from, ppi), to, ppi);
}

/** How numbers are written on a page in this language: a decimal comma in German and French, a point elsewhere. */
export function numberLocale(locale: string): string {
  return locale === "de" ? "de-DE" : locale === "fr" ? "fr-FR" : "en-US";
}

/** A number to `digits` places, without trailing zeros. */
export function formatNumber(value: number, digits: number, locale = "en"): string {
  return Number(value.toFixed(digits)).toLocaleString(numberLocale(locale), { maximumFractionDigits: digits });
}

/** Pixels rounded to a whole number; the other units to as many places as they are worth. */
export function formatLength(value: number, unit: Unit, locale = "en"): string {
  if (unit === "px") return Math.round(value).toLocaleString(numberLocale(locale));
  return formatNumber(value, unit === "in" ? 3 : unit === "cm" ? 2 : 1, locale);
}

/** Parses what a visitor typed ("8.5", "8,5", " 300 "); undefined when it is not a number above zero. */
export function parseNumber(text: string): number | undefined {
  const value = Number(text.trim().replace(",", "."));
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

export interface PrintSize {
  id: string;
  label: string;
  /** Width and height in `unit`, as the paper is sold. */
  width: number;
  height: number;
  unit: "in" | "mm";
}

/** Sizes people ask for: the photo and paper sizes, in the unit they are named in (A sizes follow ISO 216). */
export const PRINT_SIZES: PrintSize[] = [
  { id: "4x6", label: msg("Photo 4×6 in"), width: 4, height: 6, unit: "in" },
  { id: "5x7", label: msg("5×7 in (photo, invitation)"), width: 5, height: 7, unit: "in" },
  { id: "8x10", label: msg("Photo 8×10 in"), width: 8, height: 10, unit: "in" },
  { id: "letter", label: msg("US Letter"), width: 8.5, height: 11, unit: "in" },
  { id: "a4", label: msg("A4"), width: 210, height: 297, unit: "mm" },
  { id: "a5", label: msg("A5"), width: 148, height: 210, unit: "mm" },
  { id: "card-us", label: msg("Business card, US"), width: 3.5, height: 2, unit: "in" },
  { id: "card-eu", label: msg("Business card, EU"), width: 85, height: 55, unit: "mm" },
  { id: "poster-18x24", label: msg("Poster 18×24 in"), width: 18, height: 24, unit: "in" },
  { id: "poster-24x36", label: msg("Poster 24×36 in"), width: 24, height: 36, unit: "in" },
];

/** The pixels per inch people print at, from a draft to a sharp print. */
export const PRINT_PPI = [300, 200, 150, 100] as const;

export function megapixels(width: number, height: number): number {
  return (width * height) / 1_000_000;
}

// ---- Aspect ratio ----

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) [x, y] = [y, x % y];
  return x || 1;
}

/** The shapes of screens and pictures that have a name, as width : height. */
export const COMMON_RATIOS: [number, number][] = [
  [1, 1],
  [5, 4],
  [4, 5],
  [4, 3],
  [3, 4],
  [3, 2],
  [2, 3],
  [16, 9],
  [9, 16],
  [21, 9],
  [191, 100],
];

export function ratioLabel([w, h]: [number, number]): string {
  return w === 191 && h === 100 ? "1.91:1" : `${w}:${h}`;
}

/** `width:height` in lowest terms. */
export function simplifyRatio(width: number, height: number): [number, number] {
  const divisor = gcd(width, height);
  return [Math.round(width) / divisor, Math.round(height) / divisor];
}

/** The common ratio a shape is within 1% of, if there is one (a 1366×768 screen is 683:384, and near 16:9). */
export function nearestCommonRatio(width: number, height: number): [number, number] | undefined {
  const shape = width / height;
  return COMMON_RATIOS.find(([w, h]) => Math.abs(shape / (w / h) - 1) <= 0.01);
}

// ---- KDP paperback cover ----

/** Pages times this is the spine, in inches, by ink and paper (Amazon KDP, "Create a paperback cover"). */
export const KDP_PAPER: { id: string; label: string; perPage: number }[] = [
  { id: "bw-white", label: msg("Black ink, white paper"), perPage: 0.002252 },
  { id: "bw-cream", label: msg("Black ink, cream paper"), perPage: 0.0025 },
  { id: "color-premium", label: msg("Premium color, white paper"), perPage: 0.002347 },
  { id: "color-standard", label: msg("Standard color, white paper"), perPage: 0.002252 },
];

/** Bleed on the top, bottom and outside edges of a paperback cover, in inches. */
export const KDP_BLEED = 0.125;

export const KDP_TRIMS: { id: string; width: number; height: number }[] = [
  { id: "5x8", width: 5, height: 8 },
  { id: "5.25x8", width: 5.25, height: 8 },
  { id: "5.5x8.5", width: 5.5, height: 8.5 },
  { id: "6x9", width: 6, height: 9 },
  { id: "6.14x9.21", width: 6.14, height: 9.21 },
  { id: "7x10", width: 7, height: 10 },
  { id: "8x10", width: 8, height: 10 },
  { id: "8.5x11", width: 8.5, height: 11 },
];

/** The range KDP allows for a custom paperback trim size, in inches (KDP print options). */
export const KDP_CUSTOM_TRIM = { minWidth: 4, maxWidth: 8.5, minHeight: 6, maxHeight: 11.69 };

export interface KdpCover {
  /** All in inches. */
  spine: number;
  width: number;
  height: number;
  /** Where the spine's two fold lines are, from the left edge of the file. */
  spineStart: number;
  spineEnd: number;
}

export function kdpCover(trimWidth: number, trimHeight: number, pages: number, perPage: number): KdpCover {
  const spine = pages * perPage;
  const spineStart = KDP_BLEED + trimWidth;
  return {
    spine,
    width: KDP_BLEED + trimWidth + spine + trimWidth + KDP_BLEED,
    height: KDP_BLEED + trimHeight + KDP_BLEED,
    spineStart,
    spineEnd: spineStart + spine,
  };
}
