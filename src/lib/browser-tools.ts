/**
 * The free tools that run entirely in the visitor's browser and never upload a picture (`kind: "browser"` in
 * `src/data/tools/<slug>.json`). Each one is an `engine`: the component that `components/browser-tool.tsx` loads for it.
 * One engine can serve several pages: the page's `config` says what it is set up for (convert: from and to which format).
 * This file has no server-only imports so the client component can share the type with `lib/tools.ts`.
 */
export const BROWSER_ENGINES = [
  "combine",
  "splitter",
  // Calculators: no picture is needed.
  "pixels",
  "ratio",
  "kdp",
  // One picture in, one picture out.
  "crop",
  "resize",
  "flip",
  "convert",
  "colors",
  "pixelate",
  "filter",
] as const;

export type BrowserEngine = (typeof BROWSER_ENGINES)[number];

export function isBrowserEngine(value: string): value is BrowserEngine {
  return (BROWSER_ENGINES as readonly string[]).includes(value);
}

/** What a page tells its engine (`config` in the tool's data file): plain values only. */
export type BrowserConfig = Record<string, string | number | boolean | string[]>;
